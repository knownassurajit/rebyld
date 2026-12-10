package com.rebyld.app.e2e.tier1

import com.rebyld.app.data.model.NutritionPlanType
import com.rebyld.app.data.remote.AdaptApiClient
import com.rebyld.app.data.repository.FitnessRepository
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

/**
 * Tier 1 - Feature 03: Fitness Repository & DataStore Persistence Test
 * Requirement: ORIGINAL_REQUEST §R1, §R2; PROJECT.md §Feature 3; TEST_INFRA.md §Feature 3
 */
@OptIn(ExperimentalCoroutinesApi::class)
class Feature03_FitnessRepositoryTest {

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
    fun testT1_F03_01_InitialWorkoutStateEmission() {
        val workoutState = repository.getWorkoutState().value
        assertNotNull("Initial workout plan must not be null", workoutState)
        assertEquals("mon", workoutState.dayId)
        assertEquals("Monday", workoutState.dayName)
        assertTrue("Monday workout should contain exercises", workoutState.exercises.isNotEmpty())
        assertEquals(0, workoutState.completedSets)
        assertFalse(workoutState.isFullyCompleted)
    }

    @Test
    fun testT1_F03_02_ToggleExerciseSetUpdatesFlow() {
        val initialPlan = repository.getWorkoutState().value
        val targetExercise = initialPlan.exercises.first()
        val dayId = initialPlan.dayId

        // Initially incomplete
        assertFalse(targetExercise.sets[0].isCompleted)

        // Toggle set 0
        repository.toggleExerciseSet(dayId, targetExercise.id, 0)
        val afterTogglePlan = repository.getWorkoutState().value
        val updatedEx = afterTogglePlan.exercises.first { it.id == targetExercise.id }

        assertTrue("Targeted set must be marked completed", updatedEx.sets[0].isCompleted)
        assertEquals(1, afterTogglePlan.completedSets)

        // Untoggle set 0
        repository.toggleExerciseSet(dayId, targetExercise.id, 0)
        val afterRevertPlan = repository.getWorkoutState().value
        val revertedEx = afterRevertPlan.exercises.first { it.id == targetExercise.id }

        assertFalse("Targeted set must be reverted to incomplete", revertedEx.sets[0].isCompleted)
        assertEquals(0, afterRevertPlan.completedSets)
    }

    @Test
    fun testT1_F03_03_LogWaterIncrementsState() {
        val initialHydration = repository.getHydrationState().value
        assertEquals(0, initialHydration.loggedMl)

        repository.logWater(250)
        val after250 = repository.getHydrationState().value
        assertEquals(250, after250.loggedMl)
        assertEquals(2750, after250.remainingMl)
        assertEquals(1, after250.history.size)
        assertEquals(250, after250.history.first().amountMl)

        repository.logWater(500)
        val after750 = repository.getHydrationState().value
        assertEquals(750, after750.loggedMl)
        assertEquals(2250, after750.remainingMl)
        assertEquals(2, after750.history.size)
    }

    @Test
    fun testT1_F03_04_ToggleWaterSlotUpdatesState() {
        val initialHydration = repository.getHydrationState().value
        assertFalse(initialHydration.slots[3].isFilled)

        // Toggle slot index 3 (4th glass, 375ml each)
        repository.toggleWaterSlot(3)
        val updatedHydration = repository.getHydrationState().value
        assertTrue("Slot 3 must be marked filled", updatedHydration.slots[3].isFilled)
        assertEquals(375, updatedHydration.loggedMl)
        assertNotNull(updatedHydration.slots[3].loggedTimestamp)

        // Untoggle slot 3
        repository.toggleWaterSlot(3)
        val revertedHydration = repository.getHydrationState().value
        assertFalse("Slot 3 must be uncompleted", revertedHydration.slots[3].isFilled)
        assertEquals(0, revertedHydration.loggedMl)
    }

    @Test
    fun testT1_F03_05_SwitchNutritionPlanEmitsPlanB() {
        // Start by switching to Plan A
        repository.setNutritionPlan(NutritionPlanType.PLAN_A_HIGH_CARB)
        var nutrition = repository.getNutritionState().value
        assertEquals(NutritionPlanType.PLAN_A_HIGH_CARB, nutrition.selectedPlan)
        assertEquals(2450, nutrition.targetMacros.caloriesKcal)
        assertEquals(310, nutrition.targetMacros.carbsGrams)

        // Switch back to Plan B
        repository.setNutritionPlan(NutritionPlanType.PLAN_B_BALANCED)
        nutrition = repository.getNutritionState().value
        assertEquals(NutritionPlanType.PLAN_B_BALANCED, nutrition.selectedPlan)
        assertEquals(2150, nutrition.targetMacros.caloriesKcal)
        assertEquals(180, nutrition.targetMacros.proteinGrams)
        assertEquals(195, nutrition.targetMacros.carbsGrams)
        assertEquals(72, nutrition.targetMacros.fatGrams)
    }
}
