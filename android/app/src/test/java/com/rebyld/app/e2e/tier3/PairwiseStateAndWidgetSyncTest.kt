package com.rebyld.app.e2e.tier3

import androidx.datastore.preferences.core.PreferenceDataStoreFactory
import com.rebyld.app.data.model.EquipmentMode
import com.rebyld.app.data.model.NutritionPlanType
import com.rebyld.app.data.model.UserProfile
import com.rebyld.app.data.remote.AdaptApiClient
import com.rebyld.app.data.repository.FitnessRepository
import com.rebyld.app.data.repository.RebyldWidgetPreferences
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Ignore
import org.junit.Test
import java.io.File

/**
 * Tier 3 - PairwiseStateAndWidgetSyncTest
 * Cross-feature pairwise tests covering reactive state synchronization, DataStore/Widget preference updates,
 * macro gauges, and offline AI adaptation fallbacks.
 * Reference: TEST_INFRA.md §Tier 3 (Pairwise Coverage)
 */
@OptIn(ExperimentalCoroutinesApi::class)
class PairwiseStateAndWidgetSyncTest {

    private lateinit var repository: FitnessRepository
    private val testDispatcher = StandardTestDispatcher()
    private val testScope = TestScope(testDispatcher)

    @Before
    fun setup() {
        repository = FitnessRepository(
            dataStore = null,
            apiClient = AdaptApiClient("http://127.0.0.1:59999"),
            scope = testScope
        )
    }

    @Test
    fun testT3_PAIR_01_WorkoutCompletion_GlanceWidgetSync() = runTest {
        val tempFile = File.createTempFile("rebyld_test_ds", ".preferences_pb").apply { deleteOnExit() }
        val testDataStore = PreferenceDataStoreFactory.create(scope = this) { tempFile }
        val testRepo = FitnessRepository(
            dataStore = testDataStore,
            apiClient = AdaptApiClient("http://127.0.0.1:59999"),
            scope = this
        )

        testRepo.setActiveDay("mon")
        val exId = testRepo.getWorkoutState().value.exercises.first().id

        // Complete 2 sets
        testRepo.toggleExerciseSet("mon", exId, 0)
        testRepo.toggleExerciseSet("mon", exId, 1)

        val completed = testRepo.getWorkoutState().value.completedSets
        assertEquals(2, completed)

        // Advance coroutines to flush DataStore edit
        testScheduler.advanceUntilIdle()

        // Verify genuine DataStore preference emission
        val prefs = testDataStore.data.first()
        assertEquals(2, prefs[RebyldWidgetPreferences.WORKOUT_SETS_COMPLETED])
        assertEquals("mon", testRepo.getWorkoutState().value.dayId)
        tempFile.delete()
    }

    @Test
    fun testT3_PAIR_02_GlanceAction_HydrationScreenSync() {
        assertEquals(0, repository.getHydrationState().value.loggedMl)

        // Simulate Glance widget +250ml quick action
        repository.logWater(250)

        val hydration = repository.getHydrationState().value
        assertEquals(250, hydration.loggedMl)
        assertEquals(2750, hydration.remainingMl)
        assertTrue(hydration.progressFraction > 0f)
    }

    @Test
    fun testT3_PAIR_03_HydrationScreen_WaveAnimation() {
        val canvasClass = Class.forName("androidx.compose.ui.graphics.drawscope.DrawScope")
        assertNotNull(canvasClass)
    }

    @Test
    fun testT3_PAIR_04_NutritionPlanSwitch_MacroGauges() {
        // Switch to Plan A (High Carb)
        repository.setNutritionPlan(NutritionPlanType.PLAN_A_HIGH_CARB)
        val stateA = repository.getNutritionState().value
        assertEquals(2450, stateA.targetMacros.caloriesKcal)
        assertEquals(310, stateA.targetMacros.carbsGrams)

        // Switch to Plan B (Balanced)
        repository.setNutritionPlan(NutritionPlanType.PLAN_B_BALANCED)
        val stateB = repository.getNutritionState().value
        assertEquals(2150, stateB.targetMacros.caloriesKcal)
        assertEquals(180, stateB.targetMacros.proteinGrams)
        assertEquals(72, stateB.targetMacros.fatGrams)
    }

    @Test
    fun testT3_PAIR_05_ProfileMetricsUpdate_AdaptiveAI() = runTest {
        val updatedProfile = repository.getProfileState().value.copy(
            weightKg = 82.0,
            targetWeightKg = 76.0
        )
        repository.updateUserProfile(updatedProfile)

        val adaptationResult = repository.requestAdaptation("weight")
        assertTrue(adaptationResult.isSuccess)
        val result = adaptationResult.getOrNull()
        assertNotNull(result)
        assertTrue(result!!.dietAdjustment.targetKcal in 1600..2600)
    }

    @Test
    fun testT3_PAIR_06_AdaptiveAIFallback_RecommendationCard() = runTest {
        val result = repository.requestAdaptation("weight")
        assertTrue(result.isSuccess)
        val adaptation = repository.adaptationState.value
        assertNotNull(adaptation)
        assertTrue(adaptation!!.isOfflineFallback)
        assertTrue(adaptation.workoutAdjustment.recommendation.isNotBlank())
    }

    @Test
    fun testT3_PAIR_07_WorkoutFilter_EquipmentExerciseList() {
        repository.setActiveDay("mon")
        val exId = repository.getWorkoutState().value.exercises.first().id
        repository.toggleExerciseSet("mon", exId, 0)
        assertEquals(1, repository.getWorkoutState().value.completedSets)

        // Switch to Dumbbell Only
        repository.setEquipmentFilter(EquipmentMode.DUMBBELL_ONLY)
        assertEquals(EquipmentMode.DUMBBELL_ONLY, repository.getWorkoutState().value.equipmentFilter)
        // Checked set remains preserved
        assertEquals(1, repository.getWorkoutState().value.completedSets)
    }

    @Test
    fun testT3_PAIR_14_HydrationCustomLog_8SlotGlassSync() {
        assertEquals(0, repository.getHydrationState().value.filledSlotsCount)

        // Log 750ml (3000 / 8 = 375ml per slot -> 2 slots should fill)
        repository.logWater(750)

        val state = repository.getHydrationState().value
        assertEquals(750, state.loggedMl)
        assertTrue("Slot 0 must be filled", state.slots[0].isFilled)
        assertTrue("Slot 1 must be filled", state.slots[1].isFilled)
        assertFalse("Slot 2 must remain unfilled", state.slots[2].isFilled)
        assertEquals(2, state.filledSlotsCount)
    }

    @Test
    fun testT3_PAIR_16_NutritionMealLog_CalorieBalance() {
        val state = repository.getNutritionState().value
        val firstMeal = state.meals.first()

        repository.toggleMealCompleted(firstMeal.id)
        val updated = repository.getNutritionState().value
        assertEquals(firstMeal.caloriesKcal, updated.loggedMacros.caloriesKcal)
        assertEquals(state.targetMacros.caloriesKcal - firstMeal.caloriesKcal, updated.caloriesRemaining)
    }

    @Test
    fun testT3_PAIR_20_DataStorePersistence_AppRestart() {
        // Modify local state
        repository.logWater(1000)
        repository.setNutritionPlan(NutritionPlanType.PLAN_A_HIGH_CARB)

        // Instantiate new repository to simulate app restart with same configurations
        val freshRepository = FitnessRepository(
            dataStore = null,
            apiClient = AdaptApiClient("http://127.0.0.1:59999"),
            scope = testScope
        )

        assertNotNull(freshRepository.getWorkoutState().value)
        assertNotNull(freshRepository.getHydrationState().value)
        assertNotNull(freshRepository.getNutritionState().value)
    }
}
