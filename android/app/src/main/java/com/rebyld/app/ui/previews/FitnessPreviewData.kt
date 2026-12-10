package com.rebyld.app.ui.previews

import androidx.compose.ui.tooling.preview.PreviewParameterProvider
import com.rebyld.app.data.model.AdaptationResult
import com.rebyld.app.data.model.BiologicalConstraints
import com.rebyld.app.data.model.DietAdjustment
import com.rebyld.app.data.model.EquipmentMode
import com.rebyld.app.data.model.Exercise
import com.rebyld.app.data.model.HydrationLogEntry
import com.rebyld.app.data.model.HydrationState
import com.rebyld.app.data.model.IntensityMode
import com.rebyld.app.data.model.MacroTargets
import com.rebyld.app.data.model.MealItem
import com.rebyld.app.data.model.NutritionDefaults
import com.rebyld.app.data.model.NutritionPlanType
import com.rebyld.app.data.model.NutritionState
import com.rebyld.app.data.model.SetType
import com.rebyld.app.data.model.Tempo
import com.rebyld.app.data.model.UserProfile
import com.rebyld.app.data.model.WaterSlot
import com.rebyld.app.data.model.WorkoutAdjustment
import com.rebyld.app.data.model.WorkoutDayPlan
import com.rebyld.app.data.model.WorkoutSet
import com.rebyld.app.ui.components.DaySelectorPillState
import com.rebyld.app.ui.components.MetricProgressCardState
import com.rebyld.app.ui.components.RestTimerState
import com.rebyld.app.ui.viewmodel.HydrationUiState
import com.rebyld.app.ui.viewmodel.NutritionUiState
import com.rebyld.app.ui.viewmodel.ProfileUiState
import com.rebyld.app.ui.viewmodel.SettingsUiState
import com.rebyld.app.ui.viewmodel.WorkoutUiState

/**
 * Realistic mock data fixtures and PreviewParameterProvider implementations
 * for Rebyld Compose UI screens and expressive components.
 */
object FitnessPreviewData {

    // --- Workout Fixtures ---
    val sampleExercises = listOf(
        Exercise(
            id = "ex_preview_incline",
            name = "Incline Dumbbell Press",
            targetMuscles = listOf("Upper Pecs", "Anterior Deltoids", "Triceps"),
            equipment = EquipmentMode.DUMBBELL_ONLY,
            tempo = Tempo(3, 1, 1, 0),
            sets = listOf(
                WorkoutSet(setNumber = 1, type = SetType.WARMUP, targetReps = 12, weightKg = 16.0, isCompleted = true, restSeconds = 60),
                WorkoutSet(setNumber = 2, type = SetType.WORKING, targetReps = 10, weightKg = 24.0, isCompleted = true, restSeconds = 90),
                WorkoutSet(setNumber = 3, type = SetType.WORKING, targetReps = 10, weightKg = 24.0, isCompleted = false, restSeconds = 90),
                WorkoutSet(setNumber = 4, type = SetType.WORKING, targetReps = 8, weightKg = 26.0, isCompleted = false, restSeconds = 90)
            ),
            cues = "Set bench to 30 degrees. Retract scapulae, press dumbbells in slight arc.",
            mistakesToAvoid = "Flaring elbows out 90 degrees or lifting hips off bench."
        ),
        Exercise(
            id = "ex_preview_pushups",
            name = "Deficit Push-Ups",
            targetMuscles = listOf("Pectorals", "Serratus Anterior", "Core"),
            equipment = EquipmentMode.BODYWEIGHT,
            tempo = Tempo(2, 0, 1, 1),
            sets = listOf(
                WorkoutSet(setNumber = 1, type = SetType.WORKING, targetReps = 15, weightKg = 0.0, isCompleted = false, restSeconds = 60),
                WorkoutSet(setNumber = 2, type = SetType.WORKING, targetReps = 15, weightKg = 0.0, isCompleted = false, restSeconds = 60),
                WorkoutSet(setNumber = 3, type = SetType.WORKING, targetReps = 12, weightKg = 0.0, isCompleted = false, restSeconds = 60)
            ),
            cues = "Full range of motion, protract scapulae at top.",
            mistakesToAvoid = "Sagging lumbar spine."
        )
    )

    val workoutPushDay = WorkoutDayPlan(
        dayId = "mon",
        dayName = "Monday",
        splitTitle = "Chest & Triceps Hypertrophy (Push)",
        focus = "Clavicular head pecs, anterior delts, and tricep lockouts",
        isRestDay = false,
        exercises = sampleExercises,
        equipmentFilter = EquipmentMode.FULL_GYM,
        intensityMode = IntensityMode.STANDARD
    )

    val workoutRestDay = WorkoutDayPlan(
        dayId = "thu",
        dayName = "Thursday",
        splitTitle = "Active Recovery & Mobility",
        focus = "Joint decompression, walking, and dynamic myofascial release",
        isRestDay = true,
        exercises = emptyList()
    )

    val dayPills = listOf(
        DaySelectorPillState("mon", "MON", isSelected = true),
        DaySelectorPillState("tue", "TUE", isSelected = false),
        DaySelectorPillState("wed", "WED", isSelected = false),
        DaySelectorPillState("thu", "THU", isSelected = false),
        DaySelectorPillState("fri", "FRI", isSelected = false),
        DaySelectorPillState("sat", "SAT", isSelected = false),
        DaySelectorPillState("sun", "SUN", isSelected = false)
    )

    val workoutUiStatePush = WorkoutUiState(
        selectedDayId = "mon",
        dayPlan = workoutPushDay,
        dayPills = dayPills,
        equipmentFilter = EquipmentMode.FULL_GYM,
        intensityMode = IntensityMode.STANDARD,
        isRestDay = false,
        totalSets = 7,
        completedSets = 2,
        progressFraction = 2f / 7f,
        isFullyCompleted = false
    )

    val workoutUiStateRest = WorkoutUiState(
        selectedDayId = "thu",
        dayPlan = workoutRestDay,
        dayPills = dayPills.map { it.copy(isSelected = it.dayId == "thu") },
        isRestDay = true,
        totalSets = 0,
        completedSets = 0,
        progressFraction = 0f,
        isFullyCompleted = false
    )

    // --- Nutrition Fixtures ---
    val sampleMeals = listOf(
        MealItem(
            id = "m1",
            title = "Rolled Oats with Whey Isolate & Berries",
            scheduledTime = "07:30 AM",
            caloriesKcal = 550,
            proteinGrams = 42,
            carbsGrams = 75,
            fatGrams = 10,
            isCompleted = true,
            description = "80g oats, 1 scoop whey, 100g blueberries, 1 tbsp honey"
        ),
        MealItem(
            id = "m2",
            title = "Grilled Chicken Breast, Jasmine Rice & Greens",
            scheduledTime = "12:30 PM",
            caloriesKcal = 650,
            proteinGrams = 52,
            carbsGrams = 85,
            fatGrams = 12,
            isCompleted = true,
            description = "200g chicken breast, 150g jasmine rice, steamed broccoli"
        ),
        MealItem(
            id = "m3",
            title = "Greek Yogurt Bowl & Almond Butter",
            scheduledTime = "04:30 PM",
            caloriesKcal = 380,
            proteinGrams = 32,
            carbsGrams = 28,
            fatGrams = 16,
            isCompleted = false,
            description = "250g 0% Greek yogurt, 20g almond butter, cinnamon"
        ),
        MealItem(
            id = "m4",
            title = "Lean Flank Steak, Sweet Potato & Asparagus",
            scheduledTime = "08:00 PM",
            caloriesKcal = 570,
            proteinGrams = 54,
            carbsGrams = 50,
            fatGrams = 18,
            isCompleted = false,
            description = "180g grass-fed steak, 200g roasted sweet potato"
        )
    )

    val nutritionStatePlanB = NutritionState(
        selectedPlan = NutritionPlanType.PLAN_B_BALANCED,
        targetMacros = NutritionDefaults.PLAN_B_TARGETS,
        loggedMacros = MacroTargets(caloriesKcal = 1200, proteinGrams = 94, carbsGrams = 160, fatGrams = 22),
        meals = sampleMeals
    )

    val nutritionStatePlanA = NutritionState(
        selectedPlan = NutritionPlanType.PLAN_A_HIGH_CARB,
        targetMacros = NutritionDefaults.PLAN_A_TARGETS,
        loggedMacros = MacroTargets(caloriesKcal = 2150, proteinGrams = 180, carbsGrams = 238, fatGrams = 56),
        meals = sampleMeals.map { it.copy(isCompleted = true) }
    )

    val nutritionUiStateBalanced = NutritionUiState(
        selectedPlan = NutritionPlanType.PLAN_B_BALANCED,
        targetMacros = NutritionDefaults.PLAN_B_TARGETS,
        loggedMacros = MacroTargets(1200, 94, 160, 22),
        meals = sampleMeals,
        caloriesRemaining = 950,
        proteinRemaining = 86,
        carbsRemaining = 35,
        fatRemaining = 50,
        calorieProgressFraction = 1200f / 2150f,
        proteinProgressFraction = 94f / 180f,
        carbsProgressFraction = 160f / 195f,
        fatProgressFraction = 22f / 72f,
        completedMealsCount = 2,
        totalMealsCount = 4,
        calorieCardState = MetricProgressCardState("Calories", 1200, 2150, "kcal"),
        proteinCardState = MetricProgressCardState("Protein", 94, 180, "g"),
        carbsCardState = MetricProgressCardState("Carbohydrates", 160, 195, "g"),
        fatCardState = MetricProgressCardState("Fats", 22, 72, "g")
    )

    val nutritionUiStateCompleted = NutritionUiState(
        selectedPlan = NutritionPlanType.PLAN_A_HIGH_CARB,
        targetMacros = NutritionDefaults.PLAN_A_TARGETS,
        loggedMacros = NutritionDefaults.PLAN_A_TARGETS,
        meals = sampleMeals.map { it.copy(isCompleted = true) },
        caloriesRemaining = 0,
        proteinRemaining = 0,
        carbsRemaining = 0,
        fatRemaining = 0,
        calorieProgressFraction = 1.0f,
        proteinProgressFraction = 1.0f,
        carbsProgressFraction = 1.0f,
        fatProgressFraction = 1.0f,
        completedMealsCount = 4,
        totalMealsCount = 4,
        calorieCardState = MetricProgressCardState("Calories", 2450, 2450, "kcal"),
        proteinCardState = MetricProgressCardState("Protein", 175, 175, "g"),
        carbsCardState = MetricProgressCardState("Carbohydrates", 310, 310, "g"),
        fatCardState = MetricProgressCardState("Fats", 55, 55, "g")
    )

    // --- Hydration Fixtures ---
    val sampleSlots = List(8) { index ->
        WaterSlot(
            index = index,
            volumeMl = 375,
            isFilled = index < 5,
            loggedTimestamp = if (index < 5) System.currentTimeMillis() - (5 - index) * 3600000L else null
        )
    }

    val sampleHydrationHistory = listOf(
        HydrationLogEntry(amountMl = 500, timestamp = System.currentTimeMillis() - 14400000L),
        HydrationLogEntry(amountMl = 375, timestamp = System.currentTimeMillis() - 10800000L),
        HydrationLogEntry(amountMl = 500, timestamp = System.currentTimeMillis() - 7200000L),
        HydrationLogEntry(amountMl = 500, timestamp = System.currentTimeMillis() - 3600000L)
    )

    val hydrationStateMidDay = HydrationState(
        targetMl = 3000,
        loggedMl = 1875,
        slots = sampleSlots,
        history = sampleHydrationHistory
    )

    val hydrationStateGoalReached = HydrationState(
        targetMl = 3000,
        loggedMl = 3000,
        slots = List(8) { WaterSlot(index = it, volumeMl = 375, isFilled = true) },
        history = sampleHydrationHistory
    )

    val hydrationUiStateMidDay = HydrationUiState(
        targetMl = 3000,
        loggedMl = 1875,
        slots = sampleSlots,
        history = sampleHydrationHistory,
        progressFraction = 1875f / 3000f,
        remainingMl = 1125,
        percentageInt = 62,
        filledSlotsCount = 5,
        totalSlotsCount = 8,
        daylightTargetMl = 2100,
        remainingToDaylightMl = 225,
        isDaylightTargetReached = false,
        isGoalReached = false,
        metricCardState = MetricProgressCardState("Fluid Intake", 1875, 3000, "ml")
    )

    val hydrationUiStateGoalReached = HydrationUiState(
        targetMl = 3000,
        loggedMl = 3000,
        slots = List(8) { WaterSlot(index = it, volumeMl = 375, isFilled = true) },
        history = sampleHydrationHistory,
        progressFraction = 1.0f,
        remainingMl = 0,
        percentageInt = 100,
        filledSlotsCount = 8,
        totalSlotsCount = 8,
        daylightTargetMl = 2100,
        remainingToDaylightMl = 0,
        isDaylightTargetReached = true,
        isGoalReached = true,
        metricCardState = MetricProgressCardState("Fluid Intake", 3000, 3000, "ml")
    )

    // --- Profile & Personalization Fixtures ---
    val userProfileDefault = UserProfile(
        id = "user_preview_1",
        name = "Alex Rivera",
        age = 28,
        sex = "male",
        heightCm = 178.0,
        weightKg = 75.0,
        targetWeightKg = 72.0,
        fitnessGoal = "Fat Loss & Muscle Retention",
        primaryObjective = "Body Recomposition",
        experienceLevel = "Intermediate",
        equipment = listOf(EquipmentMode.FULL_GYM, EquipmentMode.DUMBBELL_ONLY),
        daysPerWeek = 5,
        dietPreference = "Balanced Recomposition",
        constraints = BiologicalConstraints(
            injuries = listOf("Mild left shoulder impingement"),
            sleepTargetHours = 8.0
        )
    )

    val userProfileWithConstraints = UserProfile(
        id = "user_preview_2",
        name = "Jordan Lee",
        age = 34,
        sex = "female",
        heightCm = 165.0,
        weightKg = 62.0,
        targetWeightKg = 58.0,
        fitnessGoal = "Hypertrophy & Mobility",
        primaryObjective = "Athletic Conditioning",
        experienceLevel = "Advanced",
        equipment = listOf(EquipmentMode.DUMBBELL_ONLY, EquipmentMode.BODYWEIGHT),
        daysPerWeek = 4,
        dietPreference = "High Carb Performance",
        constraints = BiologicalConstraints(
            injuries = listOf("Patellar tendinitis (knee)"),
            intolerances = listOf("Dairy"),
            sleepTargetHours = 8.5
        )
    )

    val adaptationResultSample = AdaptationResult(
        workoutAdjustment = WorkoutAdjustment(
            intensityChange = "progressive_overload",
            recommendation = "Maintain 5-day split. Add 2.5kg to Incline Press working sets and preserve 90s rest periods.",
            daysPerWeekSuggested = 5
        ),
        dietAdjustment = DietAdjustment(
            targetKcal = 2150,
            targetProteinG = 180,
            targetWaterL = 3.2,
            mealTimingNote = "Consume 40g protein post-lift within 45 minutes.",
            foodFocus = "Prioritize lean poultry, wild salmon, jasmine rice, and dark leafy greens."
        ),
        scheduleNote = "Ensure at least 48 hours recovery between heavy push sessions.",
        rationale = "Weight trend is stable at 75kg with recovery metrics optimal for gradual recomposition.",
        urgency = "moderate",
        isOfflineFallback = false
    )

    val profileUiStateStandard = ProfileUiState(
        profile = userProfileDefault,
        bmi = 23.7,
        bmiFormatted = "23.7",
        adaptationResult = adaptationResultSample,
        isAdapting = false
    )

    val profileUiStateAdapting = ProfileUiState(
        profile = userProfileDefault,
        bmi = 23.7,
        bmiFormatted = "23.7",
        adaptationResult = null,
        isAdapting = true
    )

    // --- Settings Fixtures ---
    val settingsUiStateDark = SettingsUiState(
        isDarkMode = true,
        useDynamicColor = false,
        notificationsEnabled = true,
        restTimerAudioEnabled = true,
        restTimerVibrationEnabled = true,
        useMetricUnits = true,
        appVersion = "1.0.0",
        buildNumber = 1
    )

    val settingsUiStateLight = SettingsUiState(
        isDarkMode = false,
        useDynamicColor = false,
        notificationsEnabled = false,
        restTimerAudioEnabled = false,
        restTimerVibrationEnabled = true,
        useMetricUnits = false,
        appVersion = "1.0.0",
        buildNumber = 1
    )

    // --- Component Fixtures ---
    val metricCardCalories = MetricProgressCardState("Daily Calories", 1420, 2150, "kcal")
    val metricCardProtein = MetricProgressCardState("Protein Intake", 125, 180, "g")
    val metricCardWater = MetricProgressCardState("Water Progress", 1875, 3000, "ml")
    val metricCardSets = MetricProgressCardState("Daily Set Volume", 5, 16, "sets")

    val restTimerActive = RestTimerState(totalSeconds = 90, remainingSeconds = 42, isRunning = true)
    val restTimerPaused = RestTimerState(totalSeconds = 90, remainingSeconds = 90, isRunning = false)
}

// =============================================================================
// PREVIEW PARAMETER PROVIDERS
// =============================================================================

class WorkoutDayPlanPreviewParameterProvider : PreviewParameterProvider<WorkoutDayPlan> {
    override val values: Sequence<WorkoutDayPlan> = sequenceOf(
        FitnessPreviewData.workoutPushDay,
        FitnessPreviewData.workoutRestDay
    )
}

class WorkoutUiStatePreviewParameterProvider : PreviewParameterProvider<WorkoutUiState> {
    override val values: Sequence<WorkoutUiState> = sequenceOf(
        FitnessPreviewData.workoutUiStatePush,
        FitnessPreviewData.workoutUiStateRest
    )
}

class NutritionStatePreviewParameterProvider : PreviewParameterProvider<NutritionState> {
    override val values: Sequence<NutritionState> = sequenceOf(
        FitnessPreviewData.nutritionStatePlanB,
        FitnessPreviewData.nutritionStatePlanA
    )
}

class NutritionUiStatePreviewParameterProvider : PreviewParameterProvider<NutritionUiState> {
    override val values: Sequence<NutritionUiState> = sequenceOf(
        FitnessPreviewData.nutritionUiStateBalanced,
        FitnessPreviewData.nutritionUiStateCompleted
    )
}

class HydrationStatePreviewParameterProvider : PreviewParameterProvider<HydrationState> {
    override val values: Sequence<HydrationState> = sequenceOf(
        FitnessPreviewData.hydrationStateMidDay,
        FitnessPreviewData.hydrationStateGoalReached
    )
}

class HydrationUiStatePreviewParameterProvider : PreviewParameterProvider<HydrationUiState> {
    override val values: Sequence<HydrationUiState> = sequenceOf(
        FitnessPreviewData.hydrationUiStateMidDay,
        FitnessPreviewData.hydrationUiStateGoalReached
    )
}

class UserProfilePreviewParameterProvider : PreviewParameterProvider<UserProfile> {
    override val values: Sequence<UserProfile> = sequenceOf(
        FitnessPreviewData.userProfileDefault,
        FitnessPreviewData.userProfileWithConstraints
    )
}

class ProfileUiStatePreviewParameterProvider : PreviewParameterProvider<ProfileUiState> {
    override val values: Sequence<ProfileUiState> = sequenceOf(
        FitnessPreviewData.profileUiStateStandard,
        FitnessPreviewData.profileUiStateAdapting
    )
}

class SettingsUiStatePreviewParameterProvider : PreviewParameterProvider<SettingsUiState> {
    override val values: Sequence<SettingsUiState> = sequenceOf(
        FitnessPreviewData.settingsUiStateDark,
        FitnessPreviewData.settingsUiStateLight
    )
}

class MetricProgressCardPreviewParameterProvider : PreviewParameterProvider<MetricProgressCardState> {
    override val values: Sequence<MetricProgressCardState> = sequenceOf(
        FitnessPreviewData.metricCardCalories,
        FitnessPreviewData.metricCardProtein,
        FitnessPreviewData.metricCardWater,
        FitnessPreviewData.metricCardSets
    )
}

class RestTimerPreviewParameterProvider : PreviewParameterProvider<RestTimerState> {
    override val values: Sequence<RestTimerState> = sequenceOf(
        FitnessPreviewData.restTimerActive,
        FitnessPreviewData.restTimerPaused
    )
}
