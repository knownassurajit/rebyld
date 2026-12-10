package com.rebyld.app.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.rebyld.app.data.model.AdaptationResult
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
import com.rebyld.app.data.model.UserProfile
import com.rebyld.app.data.model.WaterSlot
import com.rebyld.app.data.model.WorkoutDayPlan
import com.rebyld.app.data.model.WorkoutDefaults
import com.rebyld.app.data.model.WorkoutRoutine
import com.rebyld.app.data.repository.FitnessRepository
import com.rebyld.app.ui.components.DaySelectorPillState
import com.rebyld.app.ui.components.MetricProgressCardState
import com.rebyld.app.ui.components.RestTimerState
import com.rebyld.app.ui.components.TechniqueSheetState
import com.rebyld.app.ui.navigation.Screen
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/**
 * Top-level navigation destination tab.
 */
enum class NavigationTab(val route: String, val title: String) {
    WORKOUT(Screen.ROUTE_WORKOUT, "Workout"),
    NUTRITION(Screen.ROUTE_NUTRITION, "Nutrition"),
    HYDRATION(Screen.ROUTE_HYDRATION, "Hydration"),
    PROFILE(Screen.ROUTE_PROFILE, "Profile"),
    SETTINGS(Screen.ROUTE_SETTINGS, "Settings")
}

/**
 * UI State for WorkoutScreen.
 */
data class WorkoutUiState(
    val selectedDayId: String = "mon",
    val dayPlan: WorkoutDayPlan = WorkoutDefaults.createDefaultRoutine().days.first(),
    val dayPills: List<DaySelectorPillState> = WorkoutDefaults.createDefaultRoutine().days.map { day ->
        DaySelectorPillState(
            dayId = day.dayId,
            dayLabel = day.dayName.take(3).uppercase(),
            isSelected = day.dayId.equals("mon", ignoreCase = true)
        )
    },
    val equipmentFilter: EquipmentMode = EquipmentMode.FULL_GYM,
    val intensityMode: IntensityMode = IntensityMode.STANDARD,
    val isRestDay: Boolean = false,
    val totalSets: Int = 0,
    val completedSets: Int = 0,
    val progressFraction: Float = 0f,
    val isFullyCompleted: Boolean = false,
    val restTimerState: RestTimerState = RestTimerState(),
    val isRestTimerVisible: Boolean = false,
    val activeTechniqueExercise: Exercise? = null,
    val isTechniqueSheetVisible: Boolean = false,
    val isLoading: Boolean = false,
    val errorMessage: String? = null
) {
    val activeTechniqueSheetState: TechniqueSheetState?
        get() = activeTechniqueExercise?.let { ex ->
            TechniqueSheetState(
                exerciseName = ex.name,
                targetMuscles = ex.targetMuscles,
                cues = if (ex.cues.isNotBlank()) ex.cues.split(". ").filter { it.isNotBlank() } else emptyList(),
                mistakesToAvoid = if (ex.mistakesToAvoid.isNotBlank()) ex.mistakesToAvoid.split(". ").filter { it.isNotBlank() } else emptyList(),
                tempo = ex.tempo.displayString,
                videoUrl = ex.videoUrl
            )
        }
}

/**
 * UI State for NutritionScreen.
 */
data class NutritionUiState(
    val selectedPlan: NutritionPlanType = NutritionPlanType.PLAN_B_BALANCED,
    val targetMacros: MacroTargets = NutritionDefaults.PLAN_B_TARGETS,
    val loggedMacros: MacroTargets = MacroTargets(0, 0, 0, 0),
    val meals: List<MealItem> = NutritionDefaults.createDefaultMeals(NutritionPlanType.PLAN_B_BALANCED),
    val caloriesRemaining: Int = 2150,
    val proteinRemaining: Int = 180,
    val carbsRemaining: Int = 195,
    val fatRemaining: Int = 72,
    val calorieProgressFraction: Float = 0f,
    val proteinProgressFraction: Float = 0f,
    val carbsProgressFraction: Float = 0f,
    val fatProgressFraction: Float = 0f,
    val completedMealsCount: Int = 0,
    val totalMealsCount: Int = 5,
    val calorieCardState: MetricProgressCardState = MetricProgressCardState("Calories", 0, 2150, "kcal"),
    val proteinCardState: MetricProgressCardState = MetricProgressCardState("Protein", 0, 180, "g"),
    val carbsCardState: MetricProgressCardState = MetricProgressCardState("Carbs", 0, 195, "g"),
    val fatCardState: MetricProgressCardState = MetricProgressCardState("Fats", 0, 72, "g"),
    val isWeekendMode: Boolean = false,
    val isLoading: Boolean = false,
    val errorMessage: String? = null
)

/**
 * UI State for HydrationScreen.
 */
data class HydrationUiState(
    val targetMl: Int = 3000,
    val loggedMl: Int = 0,
    val slots: List<WaterSlot> = HydrationState.createDefaultSlots(3000, 8),
    val history: List<HydrationLogEntry> = emptyList(),
    val progressFraction: Float = 0f,
    val remainingMl: Int = 3000,
    val percentageInt: Int = 0,
    val filledSlotsCount: Int = 0,
    val totalSlotsCount: Int = 8,
    val daylightTargetMl: Int = 2100,
    val remainingToDaylightMl: Int = 2100,
    val isDaylightTargetReached: Boolean = false,
    val isGoalReached: Boolean = false,
    val customMlInput: String = "250",
    val customMlError: String? = null,
    val metricCardState: MetricProgressCardState = MetricProgressCardState("Fluid Intake", 0, 3000, "ml"),
    val isLoading: Boolean = false,
    val errorMessage: String? = null
)

/**
 * UI State for PersonalizationScreen.
 */
data class ProfileUiState(
    val profile: UserProfile = UserProfile(),
    val bmi: Double = 23.7,
    val bmiFormatted: String = "23.7",
    val adaptationResult: AdaptationResult? = null,
    val isAdapting: Boolean = false,
    val adaptationError: String? = null,
    val lastAdaptationField: String? = null,
    val saveSuccessMessage: String? = null
)

/**
 * UI State for SettingsScreen.
 */
data class SettingsUiState(
    val isDarkMode: Boolean = true,
    val useDynamicColor: Boolean = false,
    val notificationsEnabled: Boolean = true,
    val restTimerAudioEnabled: Boolean = true,
    val restTimerVibrationEnabled: Boolean = true,
    val useMetricUnits: Boolean = true,
    val sectionWorkoutVisible: Boolean = true,
    val sectionNutritionVisible: Boolean = true,
    val sectionHydrationVisible: Boolean = true,
    val sectionProfileVisible: Boolean = true,
    val appVersion: String = "1.0.0",
    val buildNumber: Int = 1
)

/**
 * Central ViewModel managing application state for all Compose screens.
 */
open class FitnessViewModel(
    val repository: FitnessRepository = FitnessRepository(),
    private val timerDispatcher: CoroutineDispatcher = Dispatchers.Default
) : ViewModel() {

    // --- Navigation ---
    private val _currentTab = MutableStateFlow(NavigationTab.WORKOUT)
    val currentTab: StateFlow<NavigationTab> = _currentTab.asStateFlow()

    fun selectTab(tab: NavigationTab) {
        _currentTab.value = tab
    }

    // --- Rest Timer Job ---
    private var restTimerJob: Job? = null

    // --- Workout Ui State ---
    private fun buildWorkoutUiState(
        dayPlan: WorkoutDayPlan,
        routine: WorkoutRoutine,
        restTimerState: RestTimerState = RestTimerState(),
        isRestTimerVisible: Boolean = false,
        activeTechniqueExercise: Exercise? = null,
        isTechniqueSheetVisible: Boolean = false
    ): WorkoutUiState {
        val pills = routine.days.map { day ->
            DaySelectorPillState(
                dayId = day.dayId,
                dayLabel = day.dayName.take(3).uppercase(),
                isSelected = day.dayId.equals(dayPlan.dayId, ignoreCase = true)
            )
        }
        return WorkoutUiState(
            selectedDayId = dayPlan.dayId,
            dayPlan = dayPlan,
            dayPills = pills,
            equipmentFilter = dayPlan.equipmentFilter,
            intensityMode = dayPlan.intensityMode,
            isRestDay = dayPlan.isRestDay,
            totalSets = dayPlan.totalSets,
            completedSets = dayPlan.completedSets,
            progressFraction = dayPlan.progressFraction,
            isFullyCompleted = dayPlan.isFullyCompleted,
            restTimerState = restTimerState,
            isRestTimerVisible = isRestTimerVisible,
            activeTechniqueExercise = activeTechniqueExercise,
            isTechniqueSheetVisible = isTechniqueSheetVisible
        )
    }

    private val _workoutUiState = MutableStateFlow(
        buildWorkoutUiState(
            dayPlan = repository.workoutDayState.value,
            routine = repository.routineState.value,
            restTimerState = RestTimerState(),
            isRestTimerVisible = false,
            activeTechniqueExercise = null,
            isTechniqueSheetVisible = false
        )
    )
    val workoutUiState: StateFlow<WorkoutUiState> = _workoutUiState.asStateFlow()

    private fun syncWorkoutFromRepo() {
        val dayPlan = repository.workoutDayState.value
        val routine = repository.routineState.value
        val pills = routine.days.map { day ->
            DaySelectorPillState(
                dayId = day.dayId,
                dayLabel = day.dayName.take(3).uppercase(),
                isSelected = day.dayId.equals(dayPlan.dayId, ignoreCase = true)
            )
        }
        _workoutUiState.update { cur ->
            cur.copy(
                selectedDayId = dayPlan.dayId,
                dayPlan = dayPlan,
                dayPills = pills,
                equipmentFilter = dayPlan.equipmentFilter,
                intensityMode = dayPlan.intensityMode,
                isRestDay = dayPlan.isRestDay,
                totalSets = dayPlan.totalSets,
                completedSets = dayPlan.completedSets,
                progressFraction = dayPlan.progressFraction,
                isFullyCompleted = dayPlan.isFullyCompleted
            )
        }
    }

    // --- Nutrition Ui State ---
    private val _isWeekendMode = MutableStateFlow(false)

    private fun buildNutritionUiState(
        nutrition: NutritionState,
        isWeekend: Boolean
    ): NutritionUiState = NutritionUiState(
        selectedPlan = nutrition.selectedPlan,
        targetMacros = nutrition.targetMacros,
        loggedMacros = nutrition.loggedMacros,
        meals = nutrition.meals,
        caloriesRemaining = nutrition.caloriesRemaining,
        proteinRemaining = nutrition.proteinRemaining,
        carbsRemaining = nutrition.carbsRemaining,
        fatRemaining = nutrition.fatRemaining,
        calorieProgressFraction = nutrition.calorieProgressFraction,
        proteinProgressFraction = nutrition.proteinProgressFraction,
        carbsProgressFraction = nutrition.carbsProgressFraction,
        fatProgressFraction = nutrition.fatProgressFraction,
        completedMealsCount = nutrition.completedMealsCount,
        totalMealsCount = nutrition.totalMealsCount,
        calorieCardState = MetricProgressCardState(
            title = "Calories",
            currentValue = nutrition.loggedMacros.caloriesKcal,
            targetValue = nutrition.targetMacros.caloriesKcal,
            unit = "kcal"
        ),
        proteinCardState = MetricProgressCardState(
            title = "Protein",
            currentValue = nutrition.loggedMacros.proteinGrams,
            targetValue = nutrition.targetMacros.proteinGrams,
            unit = "g"
        ),
        carbsCardState = MetricProgressCardState(
            title = "Carbs",
            currentValue = nutrition.loggedMacros.carbsGrams,
            targetValue = nutrition.targetMacros.carbsGrams,
            unit = "g"
        ),
        fatCardState = MetricProgressCardState(
            title = "Fats",
            currentValue = nutrition.loggedMacros.fatGrams,
            targetValue = nutrition.targetMacros.fatGrams,
            unit = "g"
        ),
        isWeekendMode = isWeekend
    )

    private val _nutritionUiState = MutableStateFlow(
        buildNutritionUiState(repository.nutritionState.value, false)
    )
    val nutritionUiState: StateFlow<NutritionUiState> = _nutritionUiState.asStateFlow()

    private fun syncNutritionFromRepo() {
        _nutritionUiState.value = buildNutritionUiState(
            repository.nutritionState.value,
            _isWeekendMode.value
        )
    }

    // --- Hydration Ui State ---
    private val _customMlInput = MutableStateFlow("250")
    private val _customMlError = MutableStateFlow<String?>(null)

    private fun buildHydrationUiState(
        hydration: HydrationState,
        customInput: String = "250",
        customError: String? = null
    ): HydrationUiState {
        val daylightTarget = (hydration.targetMl * 0.70).toInt()
        val remainingDaylight = (daylightTarget - hydration.loggedMl).coerceAtLeast(0)
        return HydrationUiState(
            targetMl = hydration.targetMl,
            loggedMl = hydration.loggedMl,
            slots = hydration.slots,
            history = hydration.history,
            progressFraction = hydration.progressFraction,
            remainingMl = hydration.remainingMl,
            percentageInt = hydration.percentageInt,
            filledSlotsCount = hydration.filledSlotsCount,
            totalSlotsCount = hydration.totalSlotsCount,
            daylightTargetMl = daylightTarget,
            remainingToDaylightMl = remainingDaylight,
            isDaylightTargetReached = hydration.loggedMl >= daylightTarget,
            isGoalReached = hydration.loggedMl >= hydration.targetMl,
            customMlInput = customInput,
            customMlError = customError,
            metricCardState = MetricProgressCardState(
                title = "Hydration Goal",
                currentValue = hydration.loggedMl,
                targetValue = hydration.targetMl,
                unit = "ml"
            )
        )
    }

    private val _hydrationUiState = MutableStateFlow(
        buildHydrationUiState(repository.hydrationState.value, "250", null)
    )
    val hydrationUiState: StateFlow<HydrationUiState> = _hydrationUiState.asStateFlow()

    private fun syncHydrationFromRepo() {
        val cur = _hydrationUiState.value
        _hydrationUiState.value = buildHydrationUiState(
            repository.hydrationState.value,
            cur.customMlInput,
            cur.customMlError
        )
    }

    // --- Profile Ui State ---
    private val _isAdapting = MutableStateFlow(false)
    private val _adaptationError = MutableStateFlow<String?>(null)
    private val _saveFeedbackMessage = MutableStateFlow<String?>(null)

    val profileUiState: StateFlow<ProfileUiState> = combine(
        repository.profileState,
        repository.adaptationState,
        _isAdapting,
        _adaptationError
    ) { profile, adaptation, isAdapting, error ->
        ProfileUiState(
            profile = profile,
            bmi = profile.bmi,
            bmiFormatted = profile.bmiFormatted,
            adaptationResult = adaptation,
            isAdapting = isAdapting,
            adaptationError = error,
            saveSuccessMessage = _saveFeedbackMessage.value
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.Eagerly,
        initialValue = ProfileUiState()
    )

    // --- Settings Ui State ---
    private val _settingsUiState = MutableStateFlow(SettingsUiState())
    val settingsUiState: StateFlow<SettingsUiState> = _settingsUiState.asStateFlow()

    init {
        viewModelScope.launch {
            combine(repository.workoutDayState, repository.routineState) { _, _ -> }
                .collect {
                    syncWorkoutFromRepo()
                }
        }
        viewModelScope.launch {
            combine(repository.nutritionState, _isWeekendMode) { nutrition, isWeekend ->
                buildNutritionUiState(nutrition, isWeekend)
            }.collect { state ->
                _nutritionUiState.value = state
            }
        }
        viewModelScope.launch {
            repository.hydrationState.collect { hydration ->
                _hydrationUiState.update { current ->
                    buildHydrationUiState(hydration, current.customMlInput, current.customMlError)
                }
            }
        }
    }

    // --- Workout User Intents ---

    fun selectDay(dayId: String) {
        repository.setActiveDay(dayId)
        syncWorkoutFromRepo()
    }

    fun toggleExerciseSet(dayId: String, exerciseId: String, setIndex: Int) {
        val currentPlan = repository.workoutDayState.value
        val targetEx = currentPlan.exercises.find { it.id == exerciseId }
        val targetSet = targetEx?.sets?.getOrNull(setIndex)
        val willBeCompleted = targetSet?.let { !it.isCompleted } ?: false

        repository.toggleExerciseSet(dayId, exerciseId, setIndex)
        syncWorkoutFromRepo()

        // If completing a set, trigger rest timer modal
        if (willBeCompleted && targetSet != null) {
            startRestTimer(targetSet.restSeconds)
        }
    }

    fun setEquipmentFilter(mode: EquipmentMode) {
        repository.setEquipmentFilter(mode)
        syncWorkoutFromRepo()
    }

    fun setIntensityMode(mode: IntensityMode) {
        repository.setIntensityMode(mode)
        syncWorkoutFromRepo()
    }

    fun openTechniqueSheet(exercise: Exercise) {
        _workoutUiState.update {
            it.copy(
                activeTechniqueExercise = exercise,
                isTechniqueSheetVisible = true
            )
        }
    }

    fun dismissTechniqueSheet() {
        _workoutUiState.update {
            it.copy(
                activeTechniqueExercise = null,
                isTechniqueSheetVisible = false
            )
        }
    }

    // --- Rest Timer Control ---

    fun startRestTimer(durationSeconds: Int = 90) {
        restTimerJob?.cancel()
        _workoutUiState.update {
            it.copy(
                isRestTimerVisible = true,
                restTimerState = RestTimerState(
                    totalSeconds = durationSeconds,
                    remainingSeconds = durationSeconds,
                    isRunning = true
                )
            )
        }

        restTimerJob = viewModelScope.launch(timerDispatcher) {
            while (_workoutUiState.value.restTimerState.remainingSeconds > 0) {
                delay(1000L)
                _workoutUiState.update { cur ->
                    val next = (cur.restTimerState.remainingSeconds - 1).coerceAtLeast(0)
                    cur.copy(
                        restTimerState = cur.restTimerState.copy(
                            remainingSeconds = next,
                            isRunning = next > 0
                        )
                    )
                }
            }
        }
    }

    fun togglePauseRestTimer() {
        val running = _workoutUiState.value.restTimerState.isRunning
        if (running) {
            restTimerJob?.cancel()
            _workoutUiState.update {
                it.copy(restTimerState = it.restTimerState.copy(isRunning = false))
            }
        } else {
            val remaining = _workoutUiState.value.restTimerState.remainingSeconds
            if (remaining > 0) {
                _workoutUiState.update {
                    it.copy(restTimerState = it.restTimerState.copy(isRunning = true))
                }
                restTimerJob = viewModelScope.launch(timerDispatcher) {
                    while (_workoutUiState.value.restTimerState.remainingSeconds > 0) {
                        delay(1000L)
                        _workoutUiState.update { cur ->
                            val next = (cur.restTimerState.remainingSeconds - 1).coerceAtLeast(0)
                            cur.copy(
                                restTimerState = cur.restTimerState.copy(
                                    remainingSeconds = next,
                                    isRunning = next > 0
                                )
                            )
                        }
                    }
                }
            }
        }
    }

    fun resetRestTimer() {
        restTimerJob?.cancel()
        _workoutUiState.update {
            val total = it.restTimerState.totalSeconds
            it.copy(
                restTimerState = RestTimerState(
                    totalSeconds = total,
                    remainingSeconds = total,
                    isRunning = false
                )
            )
        }
    }

    fun skipRestTimer() {
        restTimerJob?.cancel()
        _workoutUiState.update {
            it.copy(
                restTimerState = it.restTimerState.copy(
                    remainingSeconds = 0,
                    isRunning = false
                )
            )
        }
    }

    fun dismissRestTimer() {
        _workoutUiState.update {
            it.copy(isRestTimerVisible = false)
        }
    }

    // --- Nutrition User Intents ---

    fun selectNutritionPlan(plan: NutritionPlanType) {
        repository.setNutritionPlan(plan)
        syncNutritionFromRepo()
    }

    fun toggleMealCompleted(mealId: String) {
        repository.toggleMealCompleted(mealId)
        syncNutritionFromRepo()
    }

    fun toggleWeekendMode(enabled: Boolean) {
        _isWeekendMode.value = enabled
        _nutritionUiState.update { it.copy(isWeekendMode = enabled) }
    }

    // --- Hydration User Intents ---

    fun quickAddWater(amountMl: Int) {
        repository.logWater(amountMl)
        syncHydrationFromRepo()
    }

    fun toggleWaterSlot(slotIndex: Int) {
        repository.toggleWaterSlot(slotIndex)
        syncHydrationFromRepo()
    }

    fun onCustomMlInputChange(input: String) {
        val trimmed = input.trim()
        val error = when {
            trimmed.isEmpty() -> null
            trimmed.toIntOrNull() == null -> "Enter numbers only"
            (trimmed.toIntOrNull() ?: 0) !in 1..3000 -> "Amount must be between 1 and 3000 ml"
            else -> null
        }
        _customMlInput.value = input
        _customMlError.value = error
        _hydrationUiState.update { current ->
            current.copy(
                customMlInput = input,
                customMlError = error
            )
        }
    }

    fun submitCustomMl() {
        val currentInput = _hydrationUiState.value.customMlInput
        val amount = currentInput.trim().toIntOrNull()
        if (amount != null && amount in 1..3000) {
            repository.logWater(amount)
            _customMlError.value = null
            syncHydrationFromRepo()
            _hydrationUiState.update { it.copy(customMlError = null) }
        } else {
            val error = "Amount must be between 1 and 3000 ml"
            _customMlError.value = error
            _hydrationUiState.update { it.copy(customMlError = error) }
        }
    }

    fun setDailyWaterGoal(goalMl: Int) {
        if (goalMl >= 500) {
            repository.setWaterGoal(goalMl)
            syncHydrationFromRepo()
        }
    }

    // --- Profile & Personalization Intents ---

    fun updateUserProfile(profile: UserProfile) {
        repository.updateUserProfile(profile)
        _saveFeedbackMessage.value = "Profile updated successfully"
    }

    fun requestAiAdaptation(changedField: String = "profile"): Job {
        _isAdapting.value = true
        _adaptationError.value = null
        return viewModelScope.launch {
            val result = repository.requestAdaptation(changedField)
            _isAdapting.value = false
            result.onFailure { err ->
                _adaptationError.value = err.message ?: "Adaptation request failed"
            }
        }
    }

    // --- Settings Intents ---

    fun setDarkMode(enabled: Boolean) {
        _settingsUiState.update { it.copy(isDarkMode = enabled) }
    }

    fun setDynamicColor(enabled: Boolean) {
        _settingsUiState.update { it.copy(useDynamicColor = enabled) }
    }

    fun setNotificationsEnabled(enabled: Boolean) {
        _settingsUiState.update { it.copy(notificationsEnabled = enabled) }
    }

    fun setRestTimerAudioEnabled(enabled: Boolean) {
        _settingsUiState.update { it.copy(restTimerAudioEnabled = enabled) }
    }

    fun setRestTimerVibrationEnabled(enabled: Boolean) {
        _settingsUiState.update { it.copy(restTimerVibrationEnabled = enabled) }
    }

    fun setUseMetricUnits(enabled: Boolean) {
        _settingsUiState.update { it.copy(useMetricUnits = enabled) }
    }

    fun setSectionVisibility(section: String, isVisible: Boolean) {
        _settingsUiState.update { state ->
            when (section.lowercase()) {
                "workout" -> state.copy(sectionWorkoutVisible = isVisible)
                "nutrition" -> state.copy(sectionNutritionVisible = isVisible)
                "hydration" -> state.copy(sectionHydrationVisible = isVisible)
                "profile" -> state.copy(sectionProfileVisible = isVisible)
                else -> state
            }
        }
    }

    fun resetToDefaults() {
        _settingsUiState.value = SettingsUiState()
    }

    override fun onCleared() {
        super.onCleared()
        restTimerJob?.cancel()
    }
}
