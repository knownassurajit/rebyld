package com.rebyld.app.ui

import com.rebyld.app.data.model.EquipmentMode
import com.rebyld.app.data.model.IntensityMode
import com.rebyld.app.data.model.NutritionPlanType
import com.rebyld.app.data.model.UserProfile
import com.rebyld.app.data.remote.AdaptApiClient
import com.rebyld.app.data.repository.FitnessRepository
import com.rebyld.app.ui.navigation.Screen
import com.rebyld.app.ui.viewmodel.FitnessViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

/**
 * Unit tests verifying UI screen logic, ViewModel bindings, and navigation contracts.
 */
@OptIn(ExperimentalCoroutinesApi::class)
class ScreensLogicTest {

    private val testDispatcher = StandardTestDispatcher()
    private val testScope = TestScope(testDispatcher)

    private lateinit var repository: FitnessRepository
    private lateinit var viewModel: FitnessViewModel

    @Before
    fun setUp() {
        Dispatchers.setMain(testDispatcher)
        val apiClient = AdaptApiClient(
            baseUrl = "http://127.0.0.1:59999",
            connectTimeoutMs = 50,
            readTimeoutMs = 50,
            ioDispatcher = testDispatcher
        )
        repository = FitnessRepository(dataStore = null, apiClient = apiClient, scope = testScope)
        viewModel = FitnessViewModel(repository = repository)
        testDispatcher.scheduler.advanceUntilIdle()
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun testViewModelInitialization() {
        val workoutState = viewModel.workoutUiState.value
        assertEquals("mon", workoutState.selectedDayId)
        assertEquals(7, workoutState.dayPills.size)
        assertTrue(workoutState.dayPills.first().isSelected)
        assertEquals(EquipmentMode.FULL_GYM, workoutState.equipmentFilter)

        val nutritionState = viewModel.nutritionUiState.value
        assertEquals(NutritionPlanType.PLAN_B_BALANCED, nutritionState.selectedPlan)
        assertEquals(2150, nutritionState.targetMacros.caloriesKcal)
        assertEquals(5, nutritionState.meals.size)

        val hydrationState = viewModel.hydrationUiState.value
        assertEquals(3000, hydrationState.targetMl)
        assertEquals(8, hydrationState.slots.size)
        assertEquals(2100, hydrationState.daylightTargetMl)

        val profileState = viewModel.profileUiState.value
        assertEquals("Alex Rivera", profileState.profile.name)
        assertTrue(profileState.bmi > 0.0)

        val settingsState = viewModel.settingsUiState.value
        assertTrue(settingsState.isDarkMode)
        assertTrue(settingsState.notificationsEnabled)
    }

    @Test
    fun testDaySelectionUpdatesState() {
        viewModel.selectDay("tue")
        testDispatcher.scheduler.advanceUntilIdle()

        val state = viewModel.workoutUiState.value
        assertEquals("tue", state.selectedDayId)
        val tuePill = state.dayPills.find { it.dayId == "tue" }
        assertNotNull(tuePill)
        assertTrue(tuePill!!.isSelected)

        val monPill = state.dayPills.find { it.dayId == "mon" }
        assertNotNull(monPill)
        assertFalse(monPill!!.isSelected)
    }

    @Test
    fun testSetCompletionTriggersRestTimer() {
        val currentPlan = viewModel.workoutUiState.value.dayPlan
        val ex = currentPlan.exercises.first()
        val setIndex = 0

        viewModel.toggleExerciseSet(currentPlan.dayId, ex.id, setIndex)
        testDispatcher.scheduler.advanceUntilIdle()

        val updatedWorkout = viewModel.workoutUiState.value
        assertTrue(updatedWorkout.isRestTimerVisible)
        assertTrue(updatedWorkout.completedSets >= 1)
        assertEquals(ex.sets[setIndex].restSeconds, updatedWorkout.restTimerState.totalSeconds)
        assertTrue(updatedWorkout.restTimerState.isRunning)
    }

    @Test
    fun testRestTimerControls() {
        viewModel.startRestTimer(90)
        var state = viewModel.workoutUiState.value.restTimerState
        assertEquals(90, state.totalSeconds)
        assertEquals(90, state.remainingSeconds)
        assertTrue(state.isRunning)

        // Pause
        viewModel.togglePauseRestTimer()
        state = viewModel.workoutUiState.value.restTimerState
        assertFalse(state.isRunning)

        // Resume
        viewModel.togglePauseRestTimer()
        state = viewModel.workoutUiState.value.restTimerState
        assertTrue(state.isRunning)

        // Skip
        viewModel.skipRestTimer()
        state = viewModel.workoutUiState.value.restTimerState
        assertEquals(0, state.remainingSeconds)
        assertFalse(state.isRunning)

        // Reset
        viewModel.resetRestTimer()
        state = viewModel.workoutUiState.value.restTimerState
        assertEquals(90, state.remainingSeconds)
        assertFalse(state.isRunning)

        // Dismiss
        viewModel.dismissRestTimer()
        assertFalse(viewModel.workoutUiState.value.isRestTimerVisible)
    }

    @Test
    fun testEquipmentFilterToggle() {
        viewModel.setEquipmentFilter(EquipmentMode.DUMBBELL_ONLY)
        testDispatcher.scheduler.advanceUntilIdle()

        val state = viewModel.workoutUiState.value
        assertEquals(EquipmentMode.DUMBBELL_ONLY, state.equipmentFilter)
        assertEquals(EquipmentMode.DUMBBELL_ONLY, state.dayPlan.equipmentFilter)
    }

    @Test
    fun testIntensityFilterToggle() {
        viewModel.setIntensityMode(IntensityMode.OVERLOAD)
        testDispatcher.scheduler.advanceUntilIdle()

        val state = viewModel.workoutUiState.value
        assertEquals(IntensityMode.OVERLOAD, state.intensityMode)
        assertEquals(IntensityMode.OVERLOAD, state.dayPlan.intensityMode)
    }

    @Test
    fun testTechniqueSheetLauncher() {
        val exercise = viewModel.workoutUiState.value.dayPlan.exercises.first()
        viewModel.openTechniqueSheet(exercise)

        var state = viewModel.workoutUiState.value
        assertTrue(state.isTechniqueSheetVisible)
        assertEquals(exercise.id, state.activeTechniqueExercise?.id)
        assertNotNull(state.activeTechniqueSheetState)
        assertEquals(exercise.name, state.activeTechniqueSheetState?.exerciseName)

        viewModel.dismissTechniqueSheet()
        state = viewModel.workoutUiState.value
        assertFalse(state.isTechniqueSheetVisible)
        assertNull(state.activeTechniqueExercise)
    }

    @Test
    fun testNutritionPlanSwitch() {
        viewModel.selectNutritionPlan(NutritionPlanType.PLAN_A_HIGH_CARB)
        testDispatcher.scheduler.advanceUntilIdle()

        val state = viewModel.nutritionUiState.value
        assertEquals(NutritionPlanType.PLAN_A_HIGH_CARB, state.selectedPlan)
        assertEquals(2450, state.targetMacros.caloriesKcal)
        assertEquals(175, state.targetMacros.proteinGrams)
        assertEquals(310, state.targetMacros.carbsGrams)
    }

    @Test
    fun testMealCompletionRecalculatesMacros() {
        val firstMeal = viewModel.nutritionUiState.value.meals.first()
        viewModel.toggleMealCompleted(firstMeal.id)
        testDispatcher.scheduler.advanceUntilIdle()

        val state = viewModel.nutritionUiState.value
        assertEquals(1, state.completedMealsCount)
        assertEquals(firstMeal.caloriesKcal, state.loggedMacros.caloriesKcal)
        assertEquals(firstMeal.proteinGrams, state.loggedMacros.proteinGrams)
        assertTrue(state.caloriesRemaining < state.targetMacros.caloriesKcal)
    }

    @Test
    fun testHydrationQuickLog() {
        viewModel.quickAddWater(250)
        testDispatcher.scheduler.advanceUntilIdle()

        var state = viewModel.hydrationUiState.value
        assertEquals(250, state.loggedMl)
        assertEquals(2750, state.remainingMl)
        assertTrue(state.progressFraction > 0f)

        viewModel.quickAddWater(500)
        testDispatcher.scheduler.advanceUntilIdle()

        state = viewModel.hydrationUiState.value
        assertEquals(750, state.loggedMl)
        assertEquals(2250, state.remainingMl)
    }

    @Test
    fun testHydrationSlotToggleOutOfOrder() {
        // Toggle slot 6 without toggling previous slots
        viewModel.toggleWaterSlot(6)
        testDispatcher.scheduler.advanceUntilIdle()

        val state = viewModel.hydrationUiState.value
        assertTrue(state.slots[6].isFilled)
        assertTrue(state.loggedMl > 0)
    }

    @Test
    fun testCustomMlValidationAndSubmit() {
        viewModel.onCustomMlInputChange("3500")
        assertNotNull(viewModel.hydrationUiState.value.customMlError)

        viewModel.onCustomMlInputChange("-100")
        assertNotNull(viewModel.hydrationUiState.value.customMlError)

        viewModel.onCustomMlInputChange("abc")
        assertNotNull(viewModel.hydrationUiState.value.customMlError)

        viewModel.onCustomMlInputChange("450")
        assertNull(viewModel.hydrationUiState.value.customMlError)

        viewModel.submitCustomMl()
        testDispatcher.scheduler.advanceUntilIdle()

        assertEquals(450, viewModel.hydrationUiState.value.loggedMl)
    }

    @Test
    fun testProfileUpdateAndBmiCalculation() {
        val updatedProfile = UserProfile(
            weightKg = 80.0,
            heightCm = 180.0,
            fitnessGoal = "Strength & Hypertrophy"
        )
        viewModel.updateUserProfile(updatedProfile)
        testDispatcher.scheduler.advanceUntilIdle()

        val state = viewModel.profileUiState.value
        assertEquals(80.0, state.profile.weightKg, 0.001)
        assertEquals(180.0, state.profile.heightCm, 0.001)
        // BMI = 80 / (1.8^2) = 24.69
        assertEquals(24.7, state.bmi, 0.1)
        assertEquals("24.7", state.bmiFormatted)
    }

    @Test
    fun testAiAdaptationOfflineFallback() = runTest {
        viewModel.requestAiAdaptation("profile").join()
        testDispatcher.scheduler.advanceUntilIdle()

        val state = viewModel.profileUiState.value
        assertFalse(state.isAdapting)
        assertNotNull(state.adaptationResult)
        assertTrue(state.adaptationResult!!.isOfflineFallback)
        assertTrue(state.adaptationResult!!.workoutAdjustment.recommendation.isNotBlank())
    }

    @Test
    fun testSettingsAppearanceAndToggles() {
        viewModel.setDarkMode(false)
        assertFalse(viewModel.settingsUiState.value.isDarkMode)

        viewModel.setDynamicColor(true)
        assertTrue(viewModel.settingsUiState.value.useDynamicColor)

        viewModel.setNotificationsEnabled(false)
        assertFalse(viewModel.settingsUiState.value.notificationsEnabled)

        viewModel.setRestTimerAudioEnabled(false)
        assertFalse(viewModel.settingsUiState.value.restTimerAudioEnabled)

        viewModel.setRestTimerVibrationEnabled(false)
        assertFalse(viewModel.settingsUiState.value.restTimerVibrationEnabled)

        viewModel.setSectionVisibility("workout", false)
        assertFalse(viewModel.settingsUiState.value.sectionWorkoutVisible)

        viewModel.resetToDefaults()
        val resetState = viewModel.settingsUiState.value
        assertTrue(resetState.isDarkMode)
        assertTrue(resetState.notificationsEnabled)
        assertTrue(resetState.sectionWorkoutVisible)
    }

    @Test
    fun testNavigationRoutesIntegrity() {
        assertEquals("workout", Screen.Workout.route)
        assertEquals("nutrition", Screen.Nutrition.route)
        assertEquals("hydration", Screen.Hydration.route)
        assertEquals("profile", Screen.Profile.route)
        assertEquals("settings", Screen.Settings.route)

        assertEquals(Screen.Workout, Screen.fromRoute("workout"))
        assertEquals(Screen.Nutrition, Screen.fromRoute("nutrition"))
        assertEquals(Screen.Hydration, Screen.fromRoute("hydration"))
        assertEquals(Screen.Profile, Screen.fromRoute("profile"))
        assertEquals(Screen.Profile, Screen.fromRoute("personalization"))
        assertEquals(Screen.Settings, Screen.fromRoute("settings"))
        assertEquals(Screen.Workout, Screen.fromRoute("unknown"))

        assertEquals(5, Screen.items.size)
        assertEquals(listOf("workout", "nutrition", "hydration", "profile", "settings"), Screen.items.map { it.route })
        assertEquals(Screen.Profile, Screen.Personalization)
    }
}
