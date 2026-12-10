package com.rebyld.app.data

import com.rebyld.app.data.model.AdaptationMetrics
import com.rebyld.app.data.model.AdaptationRequest
import com.rebyld.app.data.model.EquipmentMode
import com.rebyld.app.data.model.IntensityMode
import com.rebyld.app.data.model.NutritionPlanType
import com.rebyld.app.data.model.UserProfile
import com.rebyld.app.data.remote.AdaptApiClient
import com.rebyld.app.data.repository.FitnessRepository
import com.rebyld.app.data.repository.RebyldWidgetPreferences
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class FitnessRepositoryTest {

    private lateinit var repository: FitnessRepository
    private lateinit var apiClient: AdaptApiClient
    private val testDispatcher = StandardTestDispatcher()
    private val testScope = TestScope(testDispatcher)

    @Before
    fun setup() {
        apiClient = AdaptApiClient(baseUrl = "http://127.0.0.1:59999") // Offline dummy port
        repository = FitnessRepository(
            dataStore = null,
            apiClient = apiClient,
            scope = testScope
        )
    }

    @Test
    fun testInitialWorkoutStateAndSplit() {
        val routine = repository.routineState.value
        assertEquals("rebyld_weekly_split", routine.id)
        assertEquals(7, routine.days.size)

        val mon = routine.days.find { it.dayId == "mon" }
        assertNotNull(mon)
        assertFalse(mon!!.isRestDay)
        assertTrue(mon.exercises.isNotEmpty())

        val sun = routine.days.find { it.dayId == "sun" }
        assertNotNull(sun)
        assertTrue(sun!!.isRestDay)
    }

    @Test
    fun testWorkoutSetToggleAndProgression() {
        val initialPlan = repository.getWorkoutState().value
        val firstExercise = initialPlan.exercises.first()
        val initialCompleted = initialPlan.completedSets
        assertEquals(0, initialCompleted)
        assertFalse(firstExercise.isCompleted)

        // Toggle first set
        repository.toggleExerciseSet(initialPlan.dayId, firstExercise.id, 0)

        val updatedPlan = repository.getWorkoutState().value
        val updatedEx = updatedPlan.exercises.first { it.id == firstExercise.id }
        assertTrue(updatedEx.sets[0].isCompleted)
        assertEquals(firstExercise.sets[0].targetReps, updatedEx.sets[0].actualReps)
        assertEquals(1, updatedPlan.completedSets)
        assertTrue(updatedPlan.progressFraction > 0f)

        // Toggle again to uncomplete
        repository.toggleExerciseSet(initialPlan.dayId, firstExercise.id, 0)
        val revertedPlan = repository.getWorkoutState().value
        assertFalse(revertedPlan.exercises.first().sets[0].isCompleted)
        assertEquals(0, revertedPlan.completedSets)
    }

    @Test
    fun testEquipmentFilterAndIntensityMode() {
        val initialDay = repository.getWorkoutState().value
        val totalFullGymSets = initialDay.totalSets

        // Filter by bodyweight only
        repository.setEquipmentFilter(EquipmentMode.BODYWEIGHT)
        val bwPlan = repository.getWorkoutState().value
        assertEquals(EquipmentMode.BODYWEIGHT, bwPlan.equipmentFilter)
        assertTrue(bwPlan.filteredExercises.all { it.equipment == EquipmentMode.BODYWEIGHT })
        assertTrue(bwPlan.totalSets <= totalFullGymSets)

        // Reset to Full Gym
        repository.setEquipmentFilter(EquipmentMode.FULL_GYM)
        assertEquals(totalFullGymSets, repository.getWorkoutState().value.totalSets)

        // Test Intensity Overload
        val standardWeight = repository.getWorkoutState().value.exercises.first().sets.first().weightKg
        repository.setIntensityMode(IntensityMode.OVERLOAD)
        val overloadedWeight = repository.getWorkoutState().value.exercises.first().sets.first().weightKg
        assertTrue(overloadedWeight >= standardWeight)

        // Test Intensity Deload
        repository.setIntensityMode(IntensityMode.DELOAD)
        val deloadWeight = repository.getWorkoutState().value.exercises.first().sets.first().weightKg
        assertTrue(deloadWeight <= standardWeight)
    }

    @Test
    fun testHydrationLoggingAndSlotToggling() {
        val initialHydration = repository.getHydrationState().value
        assertEquals(0, initialHydration.loggedMl)
        assertEquals(3000, initialHydration.targetMl)
        assertEquals(8, initialHydration.slots.size)
        assertTrue(initialHydration.slots.all { !it.isFilled })

        // Quick log +250ml
        repository.logWater(250)
        var hydration = repository.getHydrationState().value
        assertEquals(250, hydration.loggedMl)
        assertEquals(2750, hydration.remainingMl)
        assertEquals(1, hydration.history.size)

        // Quick log +500ml (total 750ml)
        repository.logWater(500)
        hydration = repository.getHydrationState().value
        assertEquals(750, hydration.loggedMl)
        // With 3000 / 8 = 375ml per slot: 750ml fills 2 slots
        assertTrue(hydration.slots[0].isFilled)
        assertTrue(hydration.slots[1].isFilled)
        assertFalse(hydration.slots[2].isFilled)

        // Toggle slot 2 (index 2) directly
        repository.toggleWaterSlot(2)
        hydration = repository.getHydrationState().value
        assertTrue(hydration.slots[2].isFilled)
        assertEquals(1125, hydration.loggedMl)

        // Untoggle slot 2
        repository.toggleWaterSlot(2)
        hydration = repository.getHydrationState().value
        assertFalse(hydration.slots[2].isFilled)
        assertEquals(750, hydration.loggedMl)
    }

    @Test
    fun testNutritionPlanSwitchingAndMacroCalculations() {
        var nutrition = repository.getNutritionState().value
        assertEquals(NutritionPlanType.PLAN_B_BALANCED, nutrition.selectedPlan)
        assertEquals(0, nutrition.loggedMacros.caloriesKcal)
        assertTrue(nutrition.meals.isNotEmpty())

        val firstMeal = nutrition.meals.first()
        // Toggle meal 1 completed
        repository.toggleMealCompleted(firstMeal.id)
        nutrition = repository.getNutritionState().value
        assertTrue(nutrition.meals.first().isCompleted)
        assertEquals(firstMeal.caloriesKcal, nutrition.loggedMacros.caloriesKcal)
        assertEquals(firstMeal.proteinGrams, nutrition.loggedMacros.proteinGrams)
        assertEquals(nutrition.targetMacros.caloriesKcal - firstMeal.caloriesKcal, nutrition.caloriesRemaining)

        // Switch to Plan A (High Carb)
        repository.setNutritionPlan(NutritionPlanType.PLAN_A_HIGH_CARB)
        nutrition = repository.getNutritionState().value
        assertEquals(NutritionPlanType.PLAN_A_HIGH_CARB, nutrition.selectedPlan)
        assertEquals(2450, nutrition.targetMacros.caloriesKcal)
        assertEquals(310, nutrition.targetMacros.carbsGrams)
        assertEquals(0, nutrition.loggedMacros.caloriesKcal)
    }

    @Test
    fun testOfflineAdaptationFallbackLogic() {
        val profile = UserProfile(
            name = "Test User",
            age = 30,
            sex = "male",
            heightCm = 180.0,
            weightKg = 85.0,
            targetWeightKg = 78.0, // 7kg above goal -> cutting heuristic
            daysPerWeek = 5
        )
        val metrics = AdaptationMetrics(
            weight = 85.0,
            targetKcal = 2500,
            targetProtein = 170,
            targetWater = 3000
        )
        val request = AdaptationRequest(
            profile = profile,
            metrics = metrics,
            changedField = "weight"
        )

        val result = apiClient.computeOfflineFallback(request)
        assertTrue(result.isOfflineFallback)
        assertEquals("medium", result.urgency)
        assertTrue(result.dietAdjustment.targetKcal in 1600..2600)
        assertTrue(result.dietAdjustment.targetProteinG >= (85.0 * 2.0).toInt())
        assertTrue(result.rationale.contains("deficit", ignoreCase = true) || result.rationale.contains("target", ignoreCase = true))
        assertNotNull(result.workoutAdjustment.recommendation)
    }

    @Test
    fun testOfflineAdaptationRequestViaRepository() = runTest {
        val result = repository.requestAdaptation("weight")
        assertTrue(result.isSuccess)
        val adaptation = result.getOrNull()
        assertNotNull(adaptation)
        assertTrue(adaptation!!.isOfflineFallback)
        assertEquals(adaptation, repository.adaptationState.value)
    }

    @Test
    fun testRebyldWidgetPreferencesKeys() {
        assertEquals("water_logged_ml", RebyldWidgetPreferences.WATER_LOGGED_ML.name)
        assertEquals("water_goal_ml", RebyldWidgetPreferences.WATER_GOAL_ML.name)
        assertEquals("workout_sets_completed", RebyldWidgetPreferences.WORKOUT_SETS_COMPLETED.name)
        assertEquals("workout_sets_total", RebyldWidgetPreferences.WORKOUT_SETS_TOTAL.name)
        assertEquals("nutrition_kcal_logged", RebyldWidgetPreferences.NUTRITION_KCAL_LOGGED.name)
        assertEquals("nutrition_kcal_goal", RebyldWidgetPreferences.NUTRITION_KCAL_GOAL.name)
    }

    @Test
    fun testConcurrentWaterLoggingAtomicNoLostUpdates() = runTest {
        val repo = FitnessRepository(dataStore = null, apiClient = apiClient)
        val concurrencyCount = 50
        val amountPerCall = 250
        val expectedTotal = concurrencyCount * amountPerCall

        val jobs = (1..concurrencyCount).map {
            async(Dispatchers.Default) {
                repo.logWater(amountPerCall)
            }
        }
        jobs.awaitAll()

        val finalState = repo.getHydrationState().value
        assertEquals("All concurrent water logs must be atomically aggregated without lost updates", expectedTotal, finalState.loggedMl)
        assertEquals("Each log water call must record a distinct history entry", concurrencyCount, finalState.history.size)
    }

    @Test
    fun testConcurrentSetTogglesAtomicNoLostUpdates() = runTest {
        val repo = FitnessRepository(dataStore = null, apiClient = apiClient)
        repo.setActiveDay("mon")
        val plan = repo.getWorkoutState().value
        val ex1 = plan.exercises[0]
        val ex2 = plan.exercises[1]

        // Concurrently toggle sets across two exercises
        val jobs = listOf(
            async(Dispatchers.Default) { repo.toggleExerciseSet("mon", ex1.id, 0) },
            async(Dispatchers.Default) { repo.toggleExerciseSet("mon", ex1.id, 1) },
            async(Dispatchers.Default) { repo.toggleExerciseSet("mon", ex2.id, 0) },
            async(Dispatchers.Default) { repo.toggleExerciseSet("mon", ex2.id, 1) }
        )
        jobs.awaitAll()

        val updatedPlan = repo.getWorkoutState().value
        assertEquals(4, updatedPlan.completedSets)
        assertTrue(updatedPlan.exercises[0].sets[0].isCompleted)
        assertTrue(updatedPlan.exercises[0].sets[1].isCompleted)
        assertTrue(updatedPlan.exercises[1].sets[0].isCompleted)
        assertTrue(updatedPlan.exercises[1].sets[1].isCompleted)
    }

    @Test
    fun testWaterGoalChangePreservesFilledSlotsAccurately() {
        val repo = FitnessRepository(dataStore = null, apiClient = apiClient)
        // Default target is 3000ml with 8 slots (375ml per slot)
        // Log 1500ml -> exactly 4 slots filled (0, 1, 2, 3)
        repo.logWater(1500)
        var state = repo.getHydrationState().value
        assertEquals(1500, state.loggedMl)
        assertEquals(4, state.filledSlotsCount)

        // Increase water goal to 4000ml (500ml per slot)
        // 1500ml >= 500, 1000, 1500 -> slots 0, 1, 2 are filled (3 slots)
        repo.setWaterGoal(4000)
        state = repo.getHydrationState().value
        assertEquals(4000, state.targetMl)
        assertEquals(1500, state.loggedMl)
        assertEquals(3, state.filledSlotsCount)
        assertTrue(state.slots[0].isFilled)
        assertTrue(state.slots[1].isFilled)
        assertTrue(state.slots[2].isFilled)
        assertFalse(state.slots[3].isFilled)

        // Decrease water goal to 2000ml (250ml per slot)
        // 1500ml fills 6 slots (0..5)
        repo.setWaterGoal(2000)
        state = repo.getHydrationState().value
        assertEquals(2000, state.targetMl)
        assertEquals(1500, state.loggedMl)
        assertEquals(6, state.filledSlotsCount)
    }

    @Test
    fun testAdaptationDebouncingOnRapidSuccessiveCalls() = runTest {
        val repo = FitnessRepository(dataStore = null, apiClient = apiClient)
        val result1 = repo.requestAdaptation("weight")
        val result2 = repo.requestAdaptation("weight")

        assertTrue(result1.isSuccess)
        assertTrue(result2.isSuccess)
        val adapt1 = result1.getOrNull()
        val adapt2 = result2.getOrNull()
        assertNotNull(adapt1)
        assertNotNull(adapt2)
        assertEquals("Rapid sequential adaptation requests must return debounced cached result", adapt1, adapt2)
    }

    @Test
    fun testAdaptApiClientJsonParsingAndSerializationJvmDirect() {
        val sampleJson = """
            {
              "adaptation": {
                "workoutAdjustment": {
                  "intensityChange": "increase",
                  "recommendation": "Overload compound lifts.",
                  "daysPerWeekSuggested": 4
                },
                "dietAdjustment": {
                  "targetKcal": 2400,
                  "targetProteinG": 180,
                  "targetWaterL": 3.5,
                  "mealTimingNote": "Post workout shake.",
                  "foodFocus": "Whole foods."
                },
                "scheduleNote": "Rest on weekends.",
                "rationale": "Hypertrophy focus.",
                "urgency": "medium"
              }
            }
        """.trimIndent()

        val parsed = apiClient.parseResponseJson(sampleJson)
        assertEquals("increase", parsed.workoutAdjustment.intensityChange)
        assertEquals(2400, parsed.dietAdjustment.targetKcal)
        assertEquals("medium", parsed.urgency)

        val request = AdaptationRequest(
            profile = UserProfile(name = "Tester", age = 25),
            metrics = AdaptationMetrics(75.0, 2200, 160, 3000),
            changedField = "weight"
        )
        val json = apiClient.serializeRequest(request)
        assertTrue(json.has("profile"))
        assertTrue(json.has("metrics"))
        assertEquals("weight", json.getString("changedField"))
    }
}
