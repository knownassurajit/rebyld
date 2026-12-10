package com.rebyld.app.data.model

/**
 * Biological and physiological constraints for personalized safety and recovery algorithms.
 */
data class BiologicalConstraints(
    val medicalConditions: List<String> = emptyList(),
    val injuries: List<String> = emptyList(),
    val intolerances: List<String> = emptyList(),
    val maxHeartRateBpm: Int? = null,
    val sleepTargetHours: Double = 8.0
)

/**
 * User biometric, demographic, and goal profile.
 */
data class UserProfile(
    val id: String = "default_user",
    val name: String = "Alex Rivera",
    val age: Int = 28,
    val sex: String = "male",
    val heightCm: Double = 178.0,
    val weightKg: Double = 75.0,
    val targetWeightKg: Double = 72.0,
    val fitnessGoal: String = "Fat Loss & Muscle Retention",
    val primaryObjective: String = "Body Recomposition",
    val experienceLevel: String = "Intermediate",
    val equipment: List<EquipmentMode> = listOf(EquipmentMode.FULL_GYM, EquipmentMode.DUMBBELL_ONLY),
    val daysPerWeek: Int = 5,
    val dietPreference: String = "Balanced",
    val constraints: BiologicalConstraints = BiologicalConstraints()
) {
    /**
     * Body Mass Index calculation.
     */
    val bmi: Double
        get() {
            val heightM = heightCm / 100.0
            return if (heightM > 0) weightKg / (heightM * heightM) else 0.0
        }

    /**
     * Formatted string for UI badges.
     */
    val bmiFormatted: String
        get() = String.format(java.util.Locale.US, "%.1f", bmi)
}

/**
 * Snapshot of primary numerical metrics sent to adaptive AI engine.
 */
data class AdaptationMetrics(
    val weight: Double,
    val targetKcal: Int,
    val targetProtein: Int,
    val targetWater: Int
)

/**
 * Request payload for POST /api/adapt endpoint.
 */
data class AdaptationRequest(
    val profile: UserProfile,
    val metrics: AdaptationMetrics,
    val changedField: String
)

/**
 * AI-recommended workout adjustments.
 */
data class WorkoutAdjustment(
    val intensityChange: String = "maintain",
    val recommendation: String = "Maintain progressive overload with current training split.",
    val daysPerWeekSuggested: Int = 5
)

/**
 * AI-recommended diet and fluid adjustments.
 */
data class DietAdjustment(
    val targetKcal: Int = 2200,
    val targetProteinG: Int = 175,
    val targetWaterL: Double = 3.0,
    val mealTimingNote: String = "Evenly distribute protein across 4-5 meals.",
    val foodFocus: String = "Prioritize lean proteins, complex carbs, and adequate electrolytes."
)

/**
 * Full adaptation output received from LLM or computed via offline heuristics engine.
 */
data class AdaptationResult(
    val workoutAdjustment: WorkoutAdjustment = WorkoutAdjustment(),
    val dietAdjustment: DietAdjustment = DietAdjustment(),
    val scheduleNote: String = "Maintain consistent training times.",
    val rationale: String = "Baseline values based on user profile and goals.",
    val urgency: String = "low",
    val isOfflineFallback: Boolean = false
)
