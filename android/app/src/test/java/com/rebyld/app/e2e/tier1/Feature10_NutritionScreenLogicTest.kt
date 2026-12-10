package com.rebyld.app.e2e.tier1

import com.rebyld.app.data.model.NutritionPlanType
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
 * Tier 1 - Feature 10: Nutrition Screen & Macro Gauges Test
 * Requirement: ORIGINAL_REQUEST §R1; PROJECT.md §Feature 10; TEST_INFRA.md §Feature 10
 */
@OptIn(ExperimentalCoroutinesApi::class)
class Feature10_NutritionScreenLogicTest {

    private lateinit var repository: FitnessRepository
    private val testDispatcher = StandardTestDispatcher()
    private val testScope = TestScope(testDispatcher)

    @Before
    fun setup() {
        repository = FitnessRepository(dataStore = null, scope = testScope)
    }

    @Test
    fun testT1_F10_01_PlanSwitching() {
        // Plan B default
        var state = repository.getNutritionState().value
        assertEquals(NutritionPlanType.PLAN_B_BALANCED, state.selectedPlan)
        assertEquals(2150, state.targetMacros.caloriesKcal)
        assertEquals(180, state.targetMacros.proteinGrams)

        // Switch to Plan A
        repository.setNutritionPlan(NutritionPlanType.PLAN_A_HIGH_CARB)
        state = repository.getNutritionState().value
        assertEquals(NutritionPlanType.PLAN_A_HIGH_CARB, state.selectedPlan)
        assertEquals(2450, state.targetMacros.caloriesKcal)
        assertEquals(310, state.targetMacros.carbsGrams)
    }

    @Test
    fun testT1_F10_02_CalorieGaugeCalculation() {
        val state = repository.getNutritionState().value
        val targetKcal = state.targetMacros.caloriesKcal

        assertEquals(0, state.loggedMacros.caloriesKcal)
        assertEquals(0f, state.calorieProgressFraction, 0.001f)
        assertEquals(targetKcal, state.caloriesRemaining)

        // Complete first meal
        val firstMeal = state.meals.first()
        repository.toggleMealCompleted(firstMeal.id)

        val updatedState = repository.getNutritionState().value
        assertEquals(firstMeal.caloriesKcal, updatedState.loggedMacros.caloriesKcal)
        val expectedFraction = firstMeal.caloriesKcal.toFloat() / targetKcal
        assertEquals(expectedFraction, updatedState.calorieProgressFraction, 0.01f)
        assertEquals(targetKcal - firstMeal.caloriesKcal, updatedState.caloriesRemaining)
    }

    @Test
    fun testT1_F10_03_ProteinProgressCalculation() {
        val state = repository.getNutritionState().value
        val targetProtein = state.targetMacros.proteinGrams

        val firstMeal = state.meals.first()
        repository.toggleMealCompleted(firstMeal.id)

        val updatedState = repository.getNutritionState().value
        assertEquals(firstMeal.proteinGrams, updatedState.loggedMacros.proteinGrams)
        val expectedFraction = firstMeal.proteinGrams.toFloat() / targetProtein
        assertEquals(expectedFraction, updatedState.proteinProgressFraction, 0.01f)
        assertEquals(targetProtein - firstMeal.proteinGrams, updatedState.proteinRemaining)
    }

    @Test
    fun testT1_F10_04_MealTimelineSequencing() {
        val state = repository.getNutritionState().value
        val meals = state.meals
        assertEquals(5, meals.size)

        // Assert chronological scheduled times
        assertTrue("Meal 1 must be morning", meals[0].scheduledTime.contains("AM"))
        assertTrue("Meal 2 must be midday", meals[1].scheduledTime.contains("PM") || meals[1].scheduledTime.contains("AM"))
        assertTrue("Meal 5 must be evening", meals[4].scheduledTime.contains("PM"))
    }

    @Test
    fun testT1_F10_05_QuickMealLogging() {
        val state = repository.getNutritionState().value
        val meal1 = state.meals[0]
        val meal2 = state.meals[1]

        assertFalse(meal1.isCompleted)
        assertFalse(meal2.isCompleted)

        repository.toggleMealCompleted(meal1.id)
        repository.toggleMealCompleted(meal2.id)

        val updatedState = repository.getNutritionState().value
        assertEquals(2, updatedState.completedMealsCount)
        assertEquals(meal1.caloriesKcal + meal2.caloriesKcal, updatedState.loggedMacros.caloriesKcal)
        assertEquals(meal1.proteinGrams + meal2.proteinGrams, updatedState.loggedMacros.proteinGrams)
    }
}
