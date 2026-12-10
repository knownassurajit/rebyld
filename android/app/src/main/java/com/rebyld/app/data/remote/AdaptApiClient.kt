package com.rebyld.app.data.remote

import com.rebyld.app.data.model.AdaptationMetrics
import com.rebyld.app.data.model.AdaptationRequest
import com.rebyld.app.data.model.AdaptationResult
import com.rebyld.app.data.model.DietAdjustment
import com.rebyld.app.data.model.EquipmentMode
import com.rebyld.app.data.model.UserProfile
import com.rebyld.app.data.model.WorkoutAdjustment
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import kotlin.math.roundToInt

/**
 * HTTP client for communicating with the Rebyld AI adaptation backend endpoint (`POST /api/adapt`).
 * Supports configurable base URLs, timeouts, network error handling, and robust offline fallback heuristics.
 */
class AdaptApiClient(
    val baseUrl: String = DEFAULT_BASE_URL,
    private val connectTimeoutMs: Int = 5000,
    private val readTimeoutMs: Int = 10000,
    private val ioDispatcher: CoroutineDispatcher = Dispatchers.IO
) {

    companion object {
        const val DEFAULT_BASE_URL = "http://10.0.2.2:3001"
        const val LOCALHOST_BASE_URL = "http://localhost:3001"
    }

    @Volatile
    private var lastAdaptPlanRequest: AdaptationRequest? = null
    @Volatile
    private var lastAdaptPlanResult: AdaptationResult? = null
    @Volatile
    private var lastAdaptPlanTime: Long = 0L

    @Volatile
    private var lastFallbackRequest: AdaptationRequest? = null
    @Volatile
    private var lastFallbackResult: AdaptationResult? = null
    @Volatile
    private var lastFallbackTime: Long = 0L

    /**
     * Sends an adaptation request to POST /api/adapt.
     * When the server is reachable and responds successfully, returns the parsed AdaptationResult.
     * When the server is offline or unreachable, seamlessly computes and returns an intelligent offline heuristic AdaptationResult.
     * Incorporates debouncing for rapid successive calls within 500ms with identical payloads.
     */
    suspend fun adaptPlan(request: AdaptationRequest): Result<AdaptationResult> = withContext(ioDispatcher) {
        val now = System.currentTimeMillis()
        if (now - lastAdaptPlanTime < 500L && request == lastAdaptPlanRequest && lastAdaptPlanResult != null) {
            return@withContext Result.success(lastAdaptPlanResult!!)
        }

        var connection: HttpURLConnection? = null
        try {
            val url = URL("${baseUrl.trimEnd('/')}/api/adapt")
            connection = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = connectTimeoutMs
                readTimeout = readTimeoutMs
                doOutput = true
                doInput = true
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Accept", "application/json")
            }

            val requestJson = serializeRequest(request)
            OutputStreamWriter(connection.outputStream, Charsets.UTF_8).use { writer ->
                writer.write(requestJson.toString())
                writer.flush()
            }

            val responseCode = connection.responseCode
            val result = if (responseCode in 200..299) {
                val responseText = connection.inputStream.bufferedReader(Charsets.UTF_8).use(BufferedReader::readText)
                parseResponseJson(responseText)
            } else {
                // Server returned error (e.g. 503 LLM service unavailable) - compute intelligent fallback
                computeOfflineFallback(request)
            }
            lastAdaptPlanRequest = request
            lastAdaptPlanResult = result
            lastAdaptPlanTime = System.currentTimeMillis()
            Result.success(result)
        } catch (e: Exception) {
            // Network failure, connection refused, or timeout - use intelligent offline heuristic
            val fallback = computeOfflineFallback(request)
            lastAdaptPlanRequest = request
            lastAdaptPlanResult = fallback
            lastAdaptPlanTime = System.currentTimeMillis()
            Result.success(fallback)
        } finally {
            connection?.disconnect()
        }
    }

    /**
     * Serializes AdaptationRequest into JSONObject matching server schema.
     */
    fun serializeRequest(request: AdaptationRequest): JSONObject {
        val root = JSONObject()

        val profileObj = JSONObject().apply {
            put("name", request.profile.name)
            put("age", request.profile.age)
            put("sex", request.profile.sex)
            put("heightCm", request.profile.heightCm)
            put("weightKg", request.profile.weightKg)
            put("targetWeightKg", request.profile.targetWeightKg)
            put("fitnessGoal", request.profile.fitnessGoal)
            put("primaryObjective", request.profile.primaryObjective)
            put("experienceLevel", request.profile.experienceLevel)
            put("daysPerWeek", request.profile.daysPerWeek)
            put("dietPreference", request.profile.dietPreference)

            val equipArray = JSONArray()
            request.profile.equipment.forEach { equipArray.put(it.name) }
            put("equipment", equipArray)

            val intolerancesArray = JSONArray()
            request.profile.constraints.intolerances.forEach { intolerancesArray.put(it) }
            put("intolerances", intolerancesArray)
        }

        val metricsObj = JSONObject().apply {
            put("weight", request.metrics.weight)
            put("targetKcal", request.metrics.targetKcal)
            put("targetProtein", request.metrics.targetProtein)
            put("targetWater", request.metrics.targetWater)
        }

        root.put("profile", profileObj)
        root.put("metrics", metricsObj)
        root.put("changedField", request.changedField)

        return root
    }

    /**
     * Parses the server JSON response.
     */
    fun parseResponseJson(jsonString: String): AdaptationResult {
        val root = JSONObject(jsonString)
        val adaptation = if (root.has("adaptation")) {
            root.getJSONObject("adaptation")
        } else {
            root
        }

        val workoutObj = adaptation.optJSONObject("workoutAdjustment")
        val workoutAdj = if (workoutObj != null) {
            WorkoutAdjustment(
                intensityChange = workoutObj.optString("intensityChange", "maintain"),
                recommendation = workoutObj.optString("recommendation", "Continue current program progression."),
                daysPerWeekSuggested = workoutObj.optInt("daysPerWeekSuggested", 5)
            )
        } else {
            WorkoutAdjustment()
        }

        val dietObj = adaptation.optJSONObject("dietAdjustment")
        val dietAdj = if (dietObj != null) {
            DietAdjustment(
                targetKcal = dietObj.optInt("targetKcal", 2200),
                targetProteinG = dietObj.optInt("targetProteinG", 175),
                targetWaterL = dietObj.optDouble("targetWaterL", 3.0),
                mealTimingNote = dietObj.optString("mealTimingNote", "Distribute meals evenly."),
                foodFocus = dietObj.optString("foodFocus", "Lean proteins, nutrient-dense whole foods.")
            )
        } else {
            DietAdjustment()
        }

        return AdaptationResult(
            workoutAdjustment = workoutAdj,
            dietAdjustment = dietAdj,
            scheduleNote = adaptation.optString("scheduleNote", "Follow planned recovery days."),
            rationale = adaptation.optString("rationale", "Live adaptation from Rebyld AI service."),
            urgency = adaptation.optString("urgency", "low"),
            isOfflineFallback = false
        )
    }

    /**
     * Intelligent deterministic offline fallback adaptation engine with debouncing.
     * Computes evidence-based adjustments using Mifflin-St Jeor metabolic equations,
     * macronutrient ratios, and training volume progression heuristics when offline.
     */
    fun computeOfflineFallback(request: AdaptationRequest): AdaptationResult {
        val now = System.currentTimeMillis()
        if (now - lastFallbackTime < 500L && request == lastFallbackRequest && lastFallbackResult != null) {
            return lastFallbackResult!!
        }
        val computed = doComputeOfflineFallback(request)
        lastFallbackRequest = request
        lastFallbackResult = computed
        lastFallbackTime = now
        return computed
    }

    private fun doComputeOfflineFallback(request: AdaptationRequest): AdaptationResult {
        val p = request.profile
        val m = request.metrics
        val field = request.changedField.lowercase().trim()

        // Mifflin-St Jeor BMR calculation
        val bmr = if (p.sex.equals("female", ignoreCase = true)) {
            (10.0 * m.weight) + (6.25 * p.heightCm) - (5.0 * p.age) - 161.0
        } else {
            (10.0 * m.weight) + (6.25 * p.heightCm) - (5.0 * p.age) + 5.0
        }

        // TDEE based on training days per week (approx 1.35 to 1.6)
        val activityMultiplier = when {
            p.daysPerWeek >= 6 -> 1.65
            p.daysPerWeek >= 5 -> 1.55
            p.daysPerWeek >= 3 -> 1.45
            else -> 1.35
        }
        val tdee = bmr * activityMultiplier

        val weightDelta = m.weight - p.targetWeightKg

        return when {
            field.contains("weight") -> {
                if (weightDelta > 1.0) {
                    // Cutting / fat loss
                    val targetKcal = (tdee - 400.0).roundToInt().coerceAtLeast(if (p.sex == "female") 1300 else 1600)
                    val proteinG = (m.weight * 2.1).roundToInt()
                    val waterL = ((m.weight * 38) / 1000.0).coerceIn(2.5, 4.5)

                    AdaptationResult(
                        workoutAdjustment = WorkoutAdjustment(
                            intensityChange = "maintain",
                            recommendation = "Preserve lifting intensity on compound lifts while in a 400 kcal deficit; add 10-15 min low-impact cardio.",
                            daysPerWeekSuggested = p.daysPerWeek.coerceIn(4, 5)
                        ),
                        dietAdjustment = DietAdjustment(
                            targetKcal = targetKcal,
                            targetProteinG = proteinG,
                            targetWaterL = Math.round(waterL * 10.0) / 10.0,
                            mealTimingNote = "Consume 35-40g protein within 2 hours post-workout to minimize catabolism.",
                            foodFocus = "High-satiety fibrous vegetables, white fish, chicken breast, and complex carbs around training."
                        ),
                        scheduleNote = "Keep 2 full recovery days per week to support hormone balance during caloric deficit.",
                        rationale = "Weight is ${String.format(Locale.US, "%.1f", weightDelta)} kg above target. Implemented a sustainable 400 kcal deficit with high protein (${proteinG}g) to spare lean mass.",
                        urgency = "medium",
                        isOfflineFallback = true
                    )
                } else if (weightDelta < -1.0) {
                    // Lean bulk / mass gain
                    val targetKcal = (tdee + 300.0).roundToInt()
                    val proteinG = (m.weight * 2.0).roundToInt()
                    val waterL = ((m.weight * 36) / 1000.0).coerceIn(2.5, 4.0)

                    AdaptationResult(
                        workoutAdjustment = WorkoutAdjustment(
                            intensityChange = "increase",
                            recommendation = "Gradually increase weekly sets on lagging muscle groups by 1-2 sets (progressive overload).",
                            daysPerWeekSuggested = p.daysPerWeek.coerceIn(4, 6)
                        ),
                        dietAdjustment = DietAdjustment(
                            targetKcal = targetKcal,
                            targetProteinG = proteinG,
                            targetWaterL = Math.round(waterL * 10.0) / 10.0,
                            mealTimingNote = "Introduce a carbohydrate-dense intra-workout or post-workout meal.",
                            foodFocus = "Whole grains, sweet potatoes, lean red meat, and healthy unsaturated fats."
                        ),
                        scheduleNote = "Prioritize 8+ hours of uninterrupted sleep for optimal growth hormone secretion.",
                        rationale = "Weight is below target by ${String.format(Locale.US, "%.1f", -weightDelta)} kg. Prescribed a mild 300 kcal surplus to stimulate hypertrophy without unnecessary adiposity.",
                        urgency = "low",
                        isOfflineFallback = true
                    )
                } else {
                    // Maintenance / recomp
                    val targetKcal = tdee.roundToInt()
                    val proteinG = (m.weight * 2.0).roundToInt()
                    val waterL = ((m.weight * 36) / 1000.0).coerceIn(2.5, 4.0)

                    AdaptationResult(
                        workoutAdjustment = WorkoutAdjustment(
                            intensityChange = "maintain",
                            recommendation = "Focus on movement quality, tempo control (2-1-2-0), and progressive micro-loading.",
                            daysPerWeekSuggested = p.daysPerWeek
                        ),
                        dietAdjustment = DietAdjustment(
                            targetKcal = targetKcal,
                            targetProteinG = proteinG,
                            targetWaterL = Math.round(waterL * 10.0) / 10.0,
                            mealTimingNote = "Evenly space 4 protein feedings every 3.5 to 4 hours.",
                            foodFocus = "Balanced macronutrient distribution with colorful polyphenols."
                        ),
                        scheduleNote = "Maintain current split structure.",
                        rationale = "Weight is within target zone (±1.0 kg). Caloric intake tuned to exact calculated maintenance (${targetKcal} kcal).",
                        urgency = "low",
                        isOfflineFallback = true
                    )
                }
            }

            field.contains("water") -> {
                val adjustedWaterL = (m.targetWater / 1000.0).coerceIn(2.0, 5.0)
                AdaptationResult(
                    workoutAdjustment = WorkoutAdjustment(
                        intensityChange = "maintain",
                        recommendation = "Adequate cellular hydration ensures full muscular contraction and joint lubrication.",
                        daysPerWeekSuggested = p.daysPerWeek
                    ),
                    dietAdjustment = DietAdjustment(
                        targetKcal = m.targetKcal,
                        targetProteinG = m.targetProtein,
                        targetWaterL = Math.round(adjustedWaterL * 10.0) / 10.0,
                        mealTimingNote = "Front-load 50% of fluid intake before 1:00 PM; taper off 2 hours prior to bed.",
                        foodFocus = "Electrolytes (sodium, potassium, magnesium) to support fluid retention."
                    ),
                    scheduleNote = "Drink 350-500ml upon waking to offset nocturnal respiration fluid loss.",
                    rationale = "Hydration target set to ${adjustedWaterL}L. Optimizes kidney clearance and exercise blood volume.",
                    urgency = "low",
                    isOfflineFallback = true
                )
            }

            field.contains("equipment") || p.equipment.contains(EquipmentMode.BODYWEIGHT) && !p.equipment.contains(EquipmentMode.FULL_GYM) -> {
                AdaptationResult(
                    workoutAdjustment = WorkoutAdjustment(
                        intensityChange = "maintain",
                        recommendation = "Focus on calisthenics leverage manipulation, pause reps, deficit push-ups, and single-leg tempo work.",
                        daysPerWeekSuggested = p.daysPerWeek
                    ),
                    dietAdjustment = DietAdjustment(
                        targetKcal = m.targetKcal,
                        targetProteinG = m.targetProtein,
                        targetWaterL = (m.targetWater / 1000.0).coerceIn(2.5, 4.0),
                        mealTimingNote = "Standard meal timing.",
                        foodFocus = "Lean protein and whole foods."
                    ),
                    scheduleNote = "Maintain frequent training frequency with bodyweight recovery advantages.",
                    rationale = "Equipment availability adapted for bodyweight and portable resistance movements.",
                    urgency = "medium",
                    isOfflineFallback = true
                )
            }

            else -> {
                // General parameter adaptation
                AdaptationResult(
                    workoutAdjustment = WorkoutAdjustment(
                        intensityChange = "maintain",
                        recommendation = "Continue planned 7-day routine progression with current split.",
                        daysPerWeekSuggested = p.daysPerWeek
                    ),
                    dietAdjustment = DietAdjustment(
                        targetKcal = m.targetKcal,
                        targetProteinG = m.targetProtein,
                        targetWaterL = (m.targetWater / 1000.0).coerceIn(2.0, 4.5),
                        mealTimingNote = "Distribute meals across day.",
                        foodFocus = "Balanced nutrient-dense meals."
                    ),
                    scheduleNote = "Consistency is the primary driver of body composition adaptation.",
                    rationale = "Offline heuristics engine validated metrics against physiological baseline.",
                    urgency = "low",
                    isOfflineFallback = true
                )
            }
        }
    }
}
