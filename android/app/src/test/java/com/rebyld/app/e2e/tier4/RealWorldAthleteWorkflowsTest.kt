package com.rebyld.app.e2e.tier4

import com.rebyld.app.data.model.EquipmentMode
import com.rebyld.app.data.model.NutritionPlanType
import com.rebyld.app.data.remote.AdaptApiClient
import com.rebyld.app.data.repository.FitnessRepository
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.TestScope
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

/**
 * Tier 4 - RealWorldAthleteWorkflowsTest
 * End-to-end multi-feature athlete workflows in realistic production scenarios.
 * Reference: TEST_INFRA.md §Tier 4 (Scenarios 1-6)
 */
@OptIn(ExperimentalCoroutinesApi::class)
class RealWorldAthleteWorkflowsTest {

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
    fun testT4_SCENARIO_01_MorningRoutineAndHydrationKickstart() {
        // Athlete wakes up, launches app, logs 500ml morning water
        assertEquals(0, repository.getHydrationState().value.loggedMl)

        repository.logWater(500)

        val state = repository.getHydrationState().value
        assertEquals(500, state.loggedMl)
        assertEquals(2500, state.remainingMl)
        assertTrue(state.slots[0].isFilled) // First 375ml slot filled

        // Fluid hydration progress rises
        assertTrue("Hydration progress fraction must be greater than zero", state.progressFraction > 0f)
    }

    @Test
    fun testT4_SCENARIO_02_FullPushWorkoutSessionExecution() {
        // Athlete performs Monday Push workout
        repository.setActiveDay("mon")
        val plan = repository.getWorkoutState().value
        assertEquals("mon", plan.dayId)

        // Complete all sets for all exercises
        plan.exercises.forEach { exercise ->
            exercise.sets.indices.forEach { setIdx ->
                repository.toggleExerciseSet("mon", exercise.id, setIdx)
            }
        }

        val completedPlan = repository.getWorkoutState().value
        assertTrue("Workout must be fully completed", completedPlan.isFullyCompleted)
        assertEquals(completedPlan.totalSets, completedPlan.completedSets)
        assertEquals(1.0f, completedPlan.progressFraction, 0.001f)
    }

    @Test
    fun testT4_SCENARIO_03_HomeWorkoutEquipmentAdaptation() {
        // Athlete is traveling and switches equipment mode to "Dumbbell Only"
        repository.setActiveDay("mon")
        repository.setEquipmentFilter(EquipmentMode.DUMBBELL_ONLY)

        val filteredPlan = repository.getWorkoutState().value
        assertEquals(EquipmentMode.DUMBBELL_ONLY, filteredPlan.equipmentFilter)
        assertTrue("All visible exercises must be Dumbbell or Bodyweight",
            filteredPlan.filteredExercises.all {
                it.equipment == EquipmentMode.DUMBBELL_ONLY || it.equipment == EquipmentMode.BODYWEIGHT
            }
        )

        // Complete 1 set and verify volume records properly
        val exId = filteredPlan.filteredExercises.first().id
        repository.toggleExerciseSet("mon", exId, 0)
        assertEquals(1, repository.getWorkoutState().value.completedSets)
    }

    @Test
    fun testT4_SCENARIO_04_TrainingDayHighCarbMealTracking() {
        // Switch to Plan A (Training Day: High Carb)
        repository.setNutritionPlan(NutritionPlanType.PLAN_A_HIGH_CARB)
        val initialNutrition = repository.getNutritionState().value
        assertEquals(NutritionPlanType.PLAN_A_HIGH_CARB, initialNutrition.selectedPlan)
        assertEquals(2450, initialNutrition.targetMacros.caloriesKcal)

        // Log Breakfast (Meal 1) and Post-Workout (Meal 2)
        val meal1 = initialNutrition.meals[0]
        val meal2 = initialNutrition.meals[1]

        repository.toggleMealCompleted(meal1.id)
        repository.toggleMealCompleted(meal2.id)

        val updated = repository.getNutritionState().value
        assertEquals(meal1.caloriesKcal + meal2.caloriesKcal, updated.loggedMacros.caloriesKcal)
        assertEquals(meal1.proteinGrams + meal2.proteinGrams, updated.loggedMacros.proteinGrams)
        assertEquals(2, updated.completedMealsCount)
    }

    @Test
    fun testT4_SCENARIO_05_RestDayLowCarbMacroSwitch() {
        // On Sunday rest day, athlete switches to Plan B (Balanced / Lower Carb)
        repository.setActiveDay("sun")
        repository.setNutritionPlan(NutritionPlanType.PLAN_B_BALANCED)

        val state = repository.getNutritionState().value
        assertEquals(NutritionPlanType.PLAN_B_BALANCED, state.selectedPlan)
        assertEquals(2150, state.targetMacros.caloriesKcal)
        assertEquals(195, state.targetMacros.carbsGrams)
        assertEquals(72, state.targetMacros.fatGrams)
    }

    @Test
    fun testT4_SCENARIO_06_WidgetQuickLoggingDuringWorkday() {
        // Busy at work: taps widget +250ml 4 times
        for (i in 1..4) {
            repository.logWater(250)
        }

        // Later opens app
        val hydration = repository.getHydrationState().value
        assertEquals(1000, hydration.loggedMl)
        assertEquals(2000, hydration.remainingMl)
        assertEquals(2, hydration.filledSlotsCount) // 2 slots of 375ml filled (750ml threshold met)
    }
}
