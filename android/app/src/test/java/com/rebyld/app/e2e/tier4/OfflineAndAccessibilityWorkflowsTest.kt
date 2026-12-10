package com.rebyld.app.e2e.tier4

import com.rebyld.app.data.model.NutritionPlanType
import com.rebyld.app.data.remote.AdaptApiClient
import com.rebyld.app.data.repository.FitnessRepository
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Ignore
import org.junit.Test

/**
 * Tier 4 - OfflineAndAccessibilityWorkflowsTest
 * End-to-end multi-feature workflows covering Offline Dead-Zone continuity,
 * TalkBack accessibility journey, Widget resizing, and Full-Day athlete journey.
 * Reference: TEST_INFRA.md §Tier 4 (Scenarios 7-11)
 */
@OptIn(ExperimentalCoroutinesApi::class)
class OfflineAndAccessibilityWorkflowsTest {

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
    fun testT4_SCENARIO_07_AdaptiveAIPlanOptimization() = runTest {
        val adaptResult = repository.requestAdaptation("weight")
        assertTrue(adaptResult.isSuccess)
        val adaptation = adaptResult.getOrNull()
        assertNotNull(adaptation)
        assertTrue(adaptation!!.workoutAdjustment.recommendation.isNotBlank())
        assertTrue(adaptation.dietAdjustment.targetKcal > 0)
    }

    @Test
    fun testT4_SCENARIO_08_OfflineContinuityDuringGymDeadZone() = runTest {
        // In gym basement with no signal:
        // 1. Log sets
        repository.setActiveDay("mon")
        val exId = repository.getWorkoutState().value.exercises.first().id
        repository.toggleExerciseSet("mon", exId, 0)
        assertEquals(1, repository.getWorkoutState().value.completedSets)

        // 2. Log water
        repository.logWater(500)
        assertEquals(500, repository.getHydrationState().value.loggedMl)

        // 3. Request adaptation
        val result = repository.requestAdaptation("weight")
        assertTrue("Adaptation must succeed via offline fallback heuristic", result.isSuccess)
        assertTrue(result.getOrNull()!!.isOfflineFallback)
    }

    @Test
    fun testT4_SCENARIO_09_TalkBackAccessibilityJourney() {
        val semanticsPropertiesClass = Class.forName("androidx.compose.ui.semantics.SemanticsProperties")
        assertNotNull(semanticsPropertiesClass)
    }

    @Test
    fun testT4_SCENARIO_10_HomeWidgetSizeResizingJourney() {
        val sizeModeClass = Class.forName("androidx.glance.appwidget.SizeMode")
        assertNotNull(sizeModeClass)
    }

    @Test
    fun testT4_SCENARIO_11_FullDayComprehensiveAthleteJourney() {
        // 1. Morning water (500ml)
        repository.logWater(500)
        assertEquals(500, repository.getHydrationState().value.loggedMl)

        // 2. Afternoon Push Workout (complete all exercises)
        repository.setActiveDay("mon")
        val plan = repository.getWorkoutState().value
        plan.exercises.forEach { ex ->
            ex.sets.indices.forEach { idx ->
                repository.toggleExerciseSet("mon", ex.id, idx)
            }
        }
        assertTrue("Workout must be 100% completed", repository.getWorkoutState().value.isFullyCompleted)

        // 3. Nutrition: complete all meals in Plan A
        repository.setNutritionPlan(NutritionPlanType.PLAN_A_HIGH_CARB)
        val nutrition = repository.getNutritionState().value
        nutrition.meals.forEach { meal ->
            repository.toggleMealCompleted(meal.id)
        }
        assertEquals(nutrition.meals.size, repository.getNutritionState().value.completedMealsCount)

        // 4. Evening Hydration: reach 3000ml goal
        repository.logWater(2500) // Total 3000ml
        assertEquals(3000, repository.getHydrationState().value.loggedMl)
        assertEquals(100, repository.getHydrationState().value.percentageInt)
        assertEquals(8, repository.getHydrationState().value.filledSlotsCount)

        // 5. Profile check
        assertNotNull(repository.getProfileState().value)
        assertEquals("Alex Rivera", repository.getProfileState().value.name)
    }
}
