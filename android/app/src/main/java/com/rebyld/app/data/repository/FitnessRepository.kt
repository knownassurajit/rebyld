package com.rebyld.app.data.repository

import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import com.rebyld.app.data.model.AdaptationMetrics
import com.rebyld.app.data.model.AdaptationRequest
import com.rebyld.app.data.model.AdaptationResult
import com.rebyld.app.data.model.EquipmentMode
import com.rebyld.app.data.model.Exercise
import com.rebyld.app.data.model.HydrationLogEntry
import com.rebyld.app.data.model.HydrationState
import com.rebyld.app.data.model.WaterSlot
import com.rebyld.app.data.model.IntensityMode
import com.rebyld.app.data.model.MacroTargets
import com.rebyld.app.data.model.MealItem
import com.rebyld.app.data.model.NutritionDefaults
import com.rebyld.app.data.model.NutritionPlanType
import com.rebyld.app.data.model.NutritionState
import com.rebyld.app.data.model.UserProfile
import com.rebyld.app.data.model.WorkoutDayPlan
import com.rebyld.app.data.model.WorkoutDefaults
import com.rebyld.app.data.model.WorkoutRoutine
import com.rebyld.app.data.model.WorkoutSet
import com.rebyld.app.data.remote.AdaptApiClient
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

/**
 * DataStore preference keys shared across app screens and Glance home screen widgets.
 */
object RebyldWidgetPreferences {
    val WATER_LOGGED_ML = intPreferencesKey("water_logged_ml")
    val WATER_GOAL_ML = intPreferencesKey("water_goal_ml")
    val WORKOUT_SETS_COMPLETED = intPreferencesKey("workout_sets_completed")
    val WORKOUT_SETS_TOTAL = intPreferencesKey("workout_sets_total")
    val NUTRITION_KCAL_LOGGED = intPreferencesKey("nutrition_kcal_logged")
    val NUTRITION_KCAL_GOAL = intPreferencesKey("nutrition_kcal_goal")
}

/**
 * Central repository managing local fitness state, reactive StateFlows,
 * DataStore synchronization for widgets, and AI plan adaptation.
 */
class FitnessRepository(
    private val dataStore: DataStore<Preferences>? = null,
    private val apiClient: AdaptApiClient = AdaptApiClient(),
    private val scope: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
) {

    // --- StateFlow Holders ---

    private val _routineState = MutableStateFlow(WorkoutDefaults.createDefaultRoutine())
    val routineState: StateFlow<WorkoutRoutine> = _routineState.asStateFlow()

    private val _workoutDayState = MutableStateFlow(_routineState.value.activeDayPlan ?: _routineState.value.days.first())
    val workoutDayState: StateFlow<WorkoutDayPlan> = _workoutDayState.asStateFlow()

    private val _nutritionState = MutableStateFlow(NutritionDefaults.createInitialState(NutritionPlanType.PLAN_B_BALANCED))
    @get:JvmName("nutritionStateFlow")
    val nutritionState: StateFlow<NutritionState> = _nutritionState.asStateFlow()

    private val _hydrationState = MutableStateFlow(HydrationState())
    @get:JvmName("hydrationStateFlow")
    val hydrationState: StateFlow<HydrationState> = _hydrationState.asStateFlow()

    private val _profileState = MutableStateFlow(UserProfile())
    @get:JvmName("profileStateFlow")
    val profileState: StateFlow<UserProfile> = _profileState.asStateFlow()

    private val _adaptationState = MutableStateFlow<AdaptationResult?>(null)
    @get:JvmName("adaptationStateFlow")
    val adaptationState: StateFlow<AdaptationResult?> = _adaptationState.asStateFlow()

    @Volatile
    private var lastAdaptationTimestamp: Long = 0L
    @Volatile
    private var lastAdaptationField: String? = null
    @Volatile
    private var lastAdaptationResult: AdaptationResult? = null
    private val adaptationMutex = Mutex()

    init {
        // Initial widget preference sync
        syncWidgetPreferences()
    }

    // --- Interface Contract Methods (UI Layer ↔ Data Layer) ---

    fun getWorkoutState(): StateFlow<WorkoutDayPlan> = workoutDayState

    fun getWorkoutRoutineState(): StateFlow<WorkoutRoutine> = routineState

    fun getNutritionState(): StateFlow<NutritionState> = nutritionState

    fun getHydrationState(): StateFlow<HydrationState> = hydrationState

    fun getProfileState(): StateFlow<UserProfile> = profileState

    fun getAdaptationState(): StateFlow<AdaptationResult?> = adaptationState

    // --- Workout Mutations ---

    /**
     * Toggles the completion state of a specific set within an exercise for a given day.
     * Atomic across coroutines and threads via StateFlow.update.
     */
    fun toggleExerciseSet(dayId: String, exerciseId: String, setIndex: Int) {
        _routineState.update { currentRoutine ->
            val updatedDays = currentRoutine.days.map { day ->
                if (day.dayId.equals(dayId, ignoreCase = true)) {
                    val updatedExercises = day.exercises.map { exercise ->
                        if (exercise.id == exerciseId) {
                            val updatedSets = exercise.sets.mapIndexed { idx, set ->
                                if (idx == setIndex) {
                                    val nextCompleted = !set.isCompleted
                                    set.copy(
                                        isCompleted = nextCompleted,
                                        actualReps = if (nextCompleted && set.actualReps == null) set.targetReps else set.actualReps
                                    )
                                } else {
                                    set
                                }
                            }
                            exercise.copy(sets = updatedSets)
                        } else {
                            exercise
                        }
                    }
                    day.copy(exercises = updatedExercises)
                } else {
                    day
                }
            }
            currentRoutine.copy(days = updatedDays)
        }

        val active = _routineState.value.activeDayPlan
        if (active != null) {
            _workoutDayState.update { currentDay ->
                if (currentDay.dayId.equals(active.dayId, ignoreCase = true)) active else currentDay
            }
        }

        syncWidgetPreferences()
    }

    /**
     * Selects active day in 7-day routine.
     */
    fun setActiveDay(dayId: String) {
        var targetPlan: WorkoutDayPlan? = null
        _routineState.update { currentRoutine ->
            val targetDay = currentRoutine.days.find { it.dayId.equals(dayId, ignoreCase = true) }
            if (targetDay != null) {
                targetPlan = targetDay
                currentRoutine.copy(activeDayId = dayId)
            } else {
                currentRoutine
            }
        }
        targetPlan?.let { day ->
            _workoutDayState.update { day }
            syncWidgetPreferences()
        }
    }

    /**
     * Filters exercise visibility according to available equipment.
     */
    fun setEquipmentFilter(mode: EquipmentMode) {
        _routineState.update { currentRoutine ->
            val updatedDays = currentRoutine.days.map { it.copy(equipmentFilter = mode) }
            currentRoutine.copy(days = updatedDays)
        }

        val active = _routineState.value.activeDayPlan
        if (active != null) {
            _workoutDayState.update { active }
        }
        syncWidgetPreferences()
    }

    /**
     * Toggles intensity mode between Standard, Overload (+weight/volume), and Deload (-intensity).
     */
    fun setIntensityMode(mode: IntensityMode) {
        _routineState.update { currentRoutine ->
            val updatedDays = currentRoutine.days.map { day ->
                val adjustedExercises = day.exercises.map { ex ->
                    val adjustedSets = ex.sets.map { set ->
                        when (mode) {
                            IntensityMode.OVERLOAD -> set.copy(
                                weightKg = if (set.baseWeightKg > 0) Math.round((set.baseWeightKg * 1.05) * 2.0) / 2.0 else 0.0,
                                targetReps = if (set.baseWeightKg == 0.0) set.baseTargetReps + 2 else set.baseTargetReps
                            )
                            IntensityMode.DELOAD -> set.copy(
                                weightKg = if (set.baseWeightKg > 0) Math.round((set.baseWeightKg * 0.85) * 2.0) / 2.0 else 0.0,
                                targetReps = (set.baseTargetReps - 2).coerceAtLeast(6)
                            )
                            IntensityMode.STANDARD -> set.copy(
                                weightKg = set.baseWeightKg,
                                targetReps = set.baseTargetReps
                            )
                        }
                    }
                    ex.copy(sets = adjustedSets)
                }
                day.copy(intensityMode = mode, exercises = adjustedExercises)
            }
            currentRoutine.copy(days = updatedDays)
        }

        val active = _routineState.value.activeDayPlan
        if (active != null) {
            _workoutDayState.update { active }
        }
        syncWidgetPreferences()
    }

    // --- Hydration Mutations ---

    /**
     * Logs fluid intake in milliliters (e.g., +250ml, +500ml, or custom).
     * Atomic across concurrent coroutines and threads via StateFlow.update.
     */
    fun logWater(amountMl: Int) {
        _hydrationState.update { current ->
            val newLogged = (current.loggedMl + amountMl).coerceAtLeast(0)

            // Automatically update the 8 interactive slots
            val volumePerSlot = current.targetMl / current.slots.size.coerceAtLeast(1)
            val updatedSlots = current.slots.mapIndexed { idx, slot ->
                val slotThreshold = (idx + 1) * volumePerSlot
                val isFilled = slot.isFilled || (newLogged >= slotThreshold)
                slot.copy(
                    isFilled = isFilled,
                    loggedTimestamp = if (isFilled && !slot.isFilled) System.currentTimeMillis() else slot.loggedTimestamp
                )
            }

            val updatedHistory = if (amountMl != 0) {
                current.history + HydrationLogEntry(amountMl = amountMl)
            } else {
                current.history
            }

            current.copy(
                loggedMl = newLogged,
                slots = updatedSlots,
                history = updatedHistory
            )
        }

        syncWidgetPreferences()
    }

    /**
     * Toggles filling an individual water slot (1 of 8).
     * Atomic across concurrent coroutines and threads via StateFlow.update.
     */
    fun toggleWaterSlot(slotIndex: Int) {
        _hydrationState.update { current ->
            if (slotIndex !in current.slots.indices) return@update current

            val slot = current.slots[slotIndex]
            val willFill = !slot.isFilled

            val deltaMl = if (willFill) slot.volumeMl else -slot.volumeMl
            val newLogged = (current.loggedMl + deltaMl).coerceAtLeast(0)

            val updatedSlots = current.slots.toMutableList()
            updatedSlots[slotIndex] = slot.copy(
                isFilled = willFill,
                loggedTimestamp = if (willFill) System.currentTimeMillis() else null
            )

            current.copy(
                loggedMl = newLogged,
                slots = updatedSlots,
                history = current.history + HydrationLogEntry(amountMl = deltaMl)
            )
        }

        syncWidgetPreferences()
    }

    /**
     * Sets daily water target goal in ml.
     * Preserves existing filled slots when recomputing slots: isFilled = current.loggedMl >= (index + 1) * slotVolume.
     */
    fun setWaterGoal(goalMl: Int) {
        _hydrationState.update { current ->
            val validGoal = goalMl.coerceAtLeast(500)
            val slotCount = current.slots.size.coerceAtLeast(1)
            val slotVolume = validGoal / slotCount
            val updatedSlots = List<WaterSlot>(slotCount) { index ->
                val isFilled = current.loggedMl >= (index + 1) * slotVolume
                WaterSlot(
                    index = index,
                    volumeMl = slotVolume,
                    isFilled = isFilled,
                    loggedTimestamp = if (isFilled) System.currentTimeMillis() else null
                )
            }
            current.copy(
                targetMl = validGoal,
                slots = updatedSlots
            )
        }
        syncWidgetPreferences()
    }

    // --- Nutrition Mutations ---

    /**
     * Switches between Plan A (High Carb) and Plan B (Balanced Recomp).
     * Atomic across threads via StateFlow.update.
     */
    fun setNutritionPlan(plan: NutritionPlanType) {
        val targets = if (plan == NutritionPlanType.PLAN_A_HIGH_CARB) {
            NutritionDefaults.PLAN_A_TARGETS
        } else {
            NutritionDefaults.PLAN_B_TARGETS
        }

        val defaultMeals = NutritionDefaults.createDefaultMeals(plan)

        _nutritionState.update {
            NutritionState(
                selectedPlan = plan,
                targetMacros = targets,
                loggedMacros = MacroTargets(0, 0, 0, 0),
                meals = defaultMeals
            )
        }

        syncWidgetPreferences()
    }

    /**
     * Toggles a meal item as eaten/completed and recalculates logged macronutrients.
     * Atomic across threads via StateFlow.update.
     */
    fun toggleMealCompleted(mealId: String) {
        _nutritionState.update { current ->
            val updatedMeals = current.meals.map { meal ->
                if (meal.id == mealId) {
                    meal.copy(isCompleted = !meal.isCompleted)
                } else {
                    meal
                }
            }

            // Recalculate logged macros
            val totalLogged = updatedMeals.filter { it.isCompleted }.fold(MacroTargets(0, 0, 0, 0)) { acc, meal ->
                acc + MacroTargets(
                    caloriesKcal = meal.caloriesKcal,
                    proteinGrams = meal.proteinGrams,
                    carbsGrams = meal.carbsGrams,
                    fatGrams = meal.fatGrams
                )
            }

            current.copy(
                loggedMacros = totalLogged,
                meals = updatedMeals
            )
        }

        syncWidgetPreferences()
    }

    // --- Profile & Adaptation Mutations ---

    /**
     * Updates user profile attributes (weight, target weight, equipment, constraints).
     * Atomic across threads via StateFlow.update.
     */
    fun updateUserProfile(profile: UserProfile) {
        _profileState.update { profile }
        _routineState.update { currentRoutine ->
            val updatedDays = currentRoutine.days.map { day ->
                day.copy(injuryFilter = profile.constraints.injuries)
            }
            currentRoutine.copy(days = updatedDays)
        }
        val active = _routineState.value.activeDayPlan
        if (active != null) {
            _workoutDayState.update { active }
        }
    }

    /**
     * Requests plan adaptation from the backend AI engine (or triggers offline fallback heuristic).
     * Incorporates debouncing for rapid successive calls within 500ms.
     */
    suspend fun requestAdaptation(changedField: String): Result<AdaptationResult> = adaptationMutex.withLock {
        val now = System.currentTimeMillis()
        if (now - lastAdaptationTimestamp < 500L && changedField == lastAdaptationField && lastAdaptationResult != null) {
            return Result.success(lastAdaptationResult!!)
        }

        val currentProfile = _profileState.value
        val currentNutrition = _nutritionState.value
        val currentHydration = _hydrationState.value

        val request = AdaptationRequest(
            profile = currentProfile,
            metrics = AdaptationMetrics(
                weight = currentProfile.weightKg,
                targetKcal = currentNutrition.targetMacros.caloriesKcal,
                targetProtein = currentNutrition.targetMacros.proteinGrams,
                targetWater = currentHydration.targetMl
            ),
            changedField = changedField
        )

        val result = apiClient.adaptPlan(request)
        result.onSuccess { adaptation ->
            lastAdaptationTimestamp = System.currentTimeMillis()
            lastAdaptationField = changedField
            lastAdaptationResult = adaptation

            _adaptationState.update { adaptation }

            // Apply diet target updates if recommended
            if (adaptation.dietAdjustment.targetKcal > 0) {
                _nutritionState.update { currentNutritionState ->
                    val currentTargets = currentNutritionState.targetMacros
                    val updatedTargets = currentTargets.copy(
                        caloriesKcal = adaptation.dietAdjustment.targetKcal,
                        proteinGrams = adaptation.dietAdjustment.targetProteinG
                    )
                    currentNutritionState.copy(targetMacros = updatedTargets)
                }
            }

            // Apply hydration target updates if recommended
            if (adaptation.dietAdjustment.targetWaterL > 0) {
                val newWaterTarget = (adaptation.dietAdjustment.targetWaterL * 1000).toInt()
                setWaterGoal(newWaterTarget)
            }

            syncWidgetPreferences()
        }

        return result
    }

    // --- Widget Synchronization ---

    /**
     * Persists atomic fitness metrics into DataStore Preferences for reactive Glance widgets.
     * Evaluates latest state directly inside the edit transaction to eliminate snapshot races.
     */
    fun syncWidgetPreferences() {
        val ds = dataStore ?: return

        scope.launch {
            try {
                ds.edit { prefs ->
                    val currentWorkout = _workoutDayState.value
                    val currentHydration = _hydrationState.value
                    val currentNutrition = _nutritionState.value

                    prefs[RebyldWidgetPreferences.WATER_LOGGED_ML] = currentHydration.loggedMl
                    prefs[RebyldWidgetPreferences.WATER_GOAL_ML] = currentHydration.targetMl
                    prefs[RebyldWidgetPreferences.WORKOUT_SETS_COMPLETED] = currentWorkout.completedSets
                    prefs[RebyldWidgetPreferences.WORKOUT_SETS_TOTAL] = currentWorkout.totalSets
                    prefs[RebyldWidgetPreferences.NUTRITION_KCAL_LOGGED] = currentNutrition.loggedMacros.caloriesKcal
                    prefs[RebyldWidgetPreferences.NUTRITION_KCAL_GOAL] = currentNutrition.targetMacros.caloriesKcal
                }
            } catch (e: Exception) {
                // Ignore transient DataStore persistence exceptions
            }
        }
    }
}
