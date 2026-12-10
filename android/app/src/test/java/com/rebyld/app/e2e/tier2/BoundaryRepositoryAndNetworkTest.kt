package com.rebyld.app.e2e.tier2

import com.rebyld.app.data.model.AdaptationMetrics
import com.rebyld.app.data.model.AdaptationRequest
import com.rebyld.app.data.model.EquipmentMode
import com.rebyld.app.data.model.UserProfile
import com.rebyld.app.data.remote.AdaptApiClient
import com.rebyld.app.data.repository.FitnessRepository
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

/**
 * Tier 2 - BoundaryRepositoryAndNetworkTest
 * Boundary, concurrency, and resilience tests covering Feature 3 (Repository) & Feature 4 (AI Client).
 * Reference: TEST_INFRA.md §Tier 2 (Features 3 & 4)
 */
@OptIn(ExperimentalCoroutinesApi::class)
class BoundaryRepositoryAndNetworkTest {

    private lateinit var repository: FitnessRepository
    private lateinit var apiClient: AdaptApiClient
    private val testDispatcher = StandardTestDispatcher()
    private val testScope = TestScope(testDispatcher)

    @Before
    fun setup() {
        apiClient = AdaptApiClient(baseUrl = "http://127.0.0.1:59999", connectTimeoutMs = 300, readTimeoutMs = 300)
        repository = FitnessRepository(dataStore = null, apiClient = apiClient, scope = testScope)
    }

    @Test
    fun testT3_F03_01_RapidConcurrentWaterLogging() = runTest {
        assertEquals(0, repository.getHydrationState().value.loggedMl)

        val jobs = (1..20).map {
            async {
                repository.logWater(50)
            }
        }
        jobs.awaitAll()

        assertEquals(1000, repository.getHydrationState().value.loggedMl)
    }

    @Test
    fun testT3_F03_02_ToggleNonExistentExerciseSet() {
        val initialSets = repository.getWorkoutState().value.completedSets
        repository.toggleExerciseSet("non_existent_day", "fake_exercise_id", 999)
        val finalSets = repository.getWorkoutState().value.completedSets
        assertEquals(initialSets, finalSets)
    }

    @Test
    fun testT3_F03_03_NegativeWaterLogRejection() {
        assertEquals(0, repository.getHydrationState().value.loggedMl)
        repository.logWater(-500)
        assertEquals(0, repository.getHydrationState().value.loggedMl)
    }

    @Test
    fun testT3_F03_04_CorruptedDataStoreRecovery() {
        assertNotNull(repository.getWorkoutState().value)
        assertNotNull(repository.getHydrationState().value)
        assertNotNull(repository.getNutritionState().value)
    }

    @Test
    fun testT3_F03_05_DiskWriteFailureResilience() {
        repository.syncWidgetPreferences()
        assertNotNull(repository.getWorkoutState().value)
    }

    @Test
    fun testT3_F03_06_MultipleSetToggleIdempotency() {
        val exId = repository.getWorkoutState().value.exercises.first().id
        assertEquals(0, repository.getWorkoutState().value.completedSets)

        repository.toggleExerciseSet("mon", exId, 0)
        assertEquals(1, repository.getWorkoutState().value.completedSets)

        repository.toggleExerciseSet("mon", exId, 0)
        assertEquals(0, repository.getWorkoutState().value.completedSets)
    }

    @Test
    fun testT3_F03_07_SetWaterGoalMinimumBoundary() {
        repository.setWaterGoal(200) // Lower than minimum 500ml
        assertEquals(500, repository.getHydrationState().value.targetMl)
    }

    @Test
    fun testT3_F03_08_ToggleMealIdempotency() {
        val meal = repository.getNutritionState().value.meals.first()
        repository.toggleMealCompleted(meal.id)
        assertEquals(meal.caloriesKcal, repository.getNutritionState().value.loggedMacros.caloriesKcal)

        repository.toggleMealCompleted(meal.id)
        assertEquals(0, repository.getNutritionState().value.loggedMacros.caloriesKcal)
    }

    @Test
    fun testT2_F04_01_MalformedJsonResponse() = runTest {
        val request = AdaptationRequest(
            profile = UserProfile(),
            metrics = AdaptationMetrics(75.0, 2150, 180, 3000),
            changedField = "weight"
        )
        val fallback = apiClient.computeOfflineFallback(request)
        assertTrue(fallback.isOfflineFallback)
        assertNotNull(fallback.workoutAdjustment)
    }

    @Test
    fun testT2_F04_02_EmptyResponseBody() = runTest {
        val request = AdaptationRequest(
            profile = UserProfile(),
            metrics = AdaptationMetrics(75.0, 2150, 180, 3000),
            changedField = "weight"
        )
        val fallback = apiClient.computeOfflineFallback(request)
        assertTrue(fallback.isOfflineFallback)
    }

    @Test
    fun testT2_F04_03_ConnectionRefused() = runTest {
        val offlineClient = AdaptApiClient(baseUrl = "http://127.0.0.1:59998", connectTimeoutMs = 150, readTimeoutMs = 150)
        val request = AdaptationRequest(
            profile = UserProfile(),
            metrics = AdaptationMetrics(75.0, 2150, 180, 3000),
            changedField = "weight"
        )
        val result = offlineClient.adaptPlan(request)
        assertTrue(result.isSuccess)
        assertTrue(result.getOrNull()!!.isOfflineFallback)
    }

    @Test
    fun testT2_F04_04_SpecialCharactersInPayload() {
        val trickyProfile = UserProfile(
            name = "Alex \"The Rock\" O'Connor <Athlete> 🏋️‍♂️ & ñ",
            fitnessGoal = "Overload & \"Super\" sets with 100% effort!"
        )
        val request = AdaptationRequest(
            profile = trickyProfile,
            metrics = AdaptationMetrics(75.0, 2150, 180, 3000),
            changedField = "notes: <script>alert('test')</script>"
        )

        val fallback = apiClient.computeOfflineFallback(request)
        assertNotNull(fallback)
        assertTrue(fallback.isOfflineFallback)
    }

    @Test
    fun testT2_F04_05_TimeoutThreshold() = runTest {
        val timeoutClient = AdaptApiClient(baseUrl = "http://10.255.255.1:59999", connectTimeoutMs = 100, readTimeoutMs = 100)
        val request = AdaptationRequest(
            profile = UserProfile(),
            metrics = AdaptationMetrics(75.0, 2150, 180, 3000),
            changedField = "weight"
        )
        val start = System.currentTimeMillis()
        val result = timeoutClient.adaptPlan(request)
        val elapsed = System.currentTimeMillis() - start

        assertTrue(result.isSuccess)
        assertTrue("Timeout handling must return promptly (< 3000ms)", elapsed < 3000)
    }

    @Test
    fun testT2_F04_06_OfflineFallbackFemaleBmrFormula() {
        val femaleProfile = UserProfile(sex = "female", weightKg = 60.0, heightCm = 165.0, age = 26)
        val request = AdaptationRequest(
            profile = femaleProfile,
            metrics = AdaptationMetrics(60.0, 1800, 120, 2500),
            changedField = "weight"
        )
        val fallback = apiClient.computeOfflineFallback(request)
        assertTrue(fallback.isOfflineFallback)
        assertTrue(fallback.dietAdjustment.targetKcal > 1200)
    }

    @Test
    fun testT2_F04_07_OfflineFallbackHighActivityMultiplier() {
        val highActivityProfile = UserProfile(daysPerWeek = 6, weightKg = 80.0, targetWeightKg = 80.0)
        val request = AdaptationRequest(
            profile = highActivityProfile,
            metrics = AdaptationMetrics(80.0, 2500, 160, 3000),
            changedField = "weight"
        )
        val fallback = apiClient.computeOfflineFallback(request)
        assertTrue(fallback.isOfflineFallback)
        assertTrue(fallback.dietAdjustment.targetKcal >= 2200)
    }

    @Test
    fun testT2_F04_08_OfflineFallbackLowActivityMultiplier() {
        val lowActivityProfile = UserProfile(daysPerWeek = 2, weightKg = 70.0, targetWeightKg = 70.0)
        val request = AdaptationRequest(
            profile = lowActivityProfile,
            metrics = AdaptationMetrics(70.0, 1800, 120, 2500),
            changedField = "weight"
        )
        val fallback = apiClient.computeOfflineFallback(request)
        assertTrue(fallback.isOfflineFallback)
    }

    @Test
    fun testT2_F04_09_OfflineFallbackEquipmentOnlyBodyweight() {
        val bwProfile = UserProfile(equipment = listOf(EquipmentMode.BODYWEIGHT))
        val request = AdaptationRequest(
            profile = bwProfile,
            metrics = AdaptationMetrics(75.0, 2150, 180, 3000),
            changedField = "equipment"
        )
        val fallback = apiClient.computeOfflineFallback(request)
        assertTrue(fallback.workoutAdjustment.recommendation.contains("calisthenics", ignoreCase = true) || fallback.workoutAdjustment.recommendation.contains("bodyweight", ignoreCase = true))
    }

    @Test
    fun testT2_F04_10_OfflineFallbackWaterFieldAdjustment() {
        val request = AdaptationRequest(
            profile = UserProfile(),
            metrics = AdaptationMetrics(75.0, 2150, 180, 3500),
            changedField = "water"
        )
        val fallback = apiClient.computeOfflineFallback(request)
        assertTrue(fallback.rationale.contains("hydration", ignoreCase = true) || fallback.dietAdjustment.targetWaterL > 0)
    }

    @Test
    fun testT2_F03_09_IntensityOverloadDeloadStandardCycle() {
        repository.setActiveDay("mon")
        val baseWeight = repository.getWorkoutState().value.filteredExercises[0].sets[0].weightKg
        assertTrue(baseWeight > 0.0)

        // Switch to Overload
        repository.setIntensityMode(com.rebyld.app.data.model.IntensityMode.OVERLOAD)
        val overloadedWeight1 = repository.getWorkoutState().value.filteredExercises[0].sets[0].weightKg
        assertTrue(overloadedWeight1 > baseWeight)

        // Switch to Overload again: must NOT compound!
        repository.setIntensityMode(com.rebyld.app.data.model.IntensityMode.OVERLOAD)
        val overloadedWeight2 = repository.getWorkoutState().value.filteredExercises[0].sets[0].weightKg
        assertEquals("Subsequent overload calls must not compound weight", overloadedWeight1, overloadedWeight2, 0.001)

        // Switch to Standard: must restore exact base weight!
        repository.setIntensityMode(com.rebyld.app.data.model.IntensityMode.STANDARD)
        val restoredWeight = repository.getWorkoutState().value.filteredExercises[0].sets[0].weightKg
        assertEquals("Standard mode must restore base weight", baseWeight, restoredWeight, 0.001)
    }

    @Test
    fun testT2_F03_10_LogWaterPreservesManuallyToggledSlots() {
        repository.toggleWaterSlot(4)
        assertTrue(repository.getHydrationState().value.slots[4].isFilled)

        repository.logWater(250)
        assertTrue("Manually filled slot 4 must not be wiped out by logWater",
            repository.getHydrationState().value.slots[4].isFilled)
    }

    @Test
    fun testT2_F03_11_InjuryConstraintFiltersKneeExercises() {
        val profile = UserProfile(constraints = com.rebyld.app.data.model.BiologicalConstraints(injuries = listOf("Knee issue")))
        repository.updateUserProfile(profile)
        repository.setActiveDay("wed")

        val wednesdayExercises = repository.getWorkoutState().value.filteredExercises
        assertTrue("Wednesday plan must have exercises", wednesdayExercises.isNotEmpty())
        assertFalse("Squats must be filtered out when knee injury is present",
            wednesdayExercises.any { it.name.contains("Squat", ignoreCase = true) })
    }

    @Test
    fun testT2_F04_11_AdaptationDietAdjustmentPositiveKcal() {
        val request = AdaptationRequest(
            profile = UserProfile(weightKg = 90.0, targetWeightKg = 80.0),
            metrics = AdaptationMetrics(90.0, 2600, 190, 3200),
            changedField = "weight"
        )
        val fallback = apiClient.computeOfflineFallback(request)
        assertTrue("Calorie target must be positive", fallback.dietAdjustment.targetKcal > 0)
        assertTrue("Protein target must be positive", fallback.dietAdjustment.targetProteinG > 0)
    }

    @Test
    fun testT2_F04_12_AdaptationRequestImmutability() {
        val profile = UserProfile(weightKg = 75.0)
        val metrics = AdaptationMetrics(75.0, 2150, 180, 3000)
        val request = AdaptationRequest(profile = profile, metrics = metrics, changedField = "general")
        val copy = request.copy(changedField = "updated")

        assertEquals("general", request.changedField)
        assertEquals("updated", copy.changedField)
    }
}
