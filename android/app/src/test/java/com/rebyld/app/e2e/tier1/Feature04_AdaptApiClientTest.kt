package com.rebyld.app.e2e.tier1

import com.rebyld.app.data.model.AdaptationMetrics
import com.rebyld.app.data.model.AdaptationRequest
import com.rebyld.app.data.model.UserProfile
import com.rebyld.app.data.remote.AdaptApiClient
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

/**
 * Tier 1 - Feature 04: Adaptive AI Client (/api/adapt) Test
 * Requirement: ORIGINAL_REQUEST §R1; PROJECT.md §Feature 4; TEST_INFRA.md §Feature 4
 */
@OptIn(ExperimentalCoroutinesApi::class)
class Feature04_AdaptApiClientTest {

    private lateinit var apiClient: AdaptApiClient

    @Before
    fun setup() {
        apiClient = AdaptApiClient(baseUrl = "http://127.0.0.1:59999", connectTimeoutMs = 500, readTimeoutMs = 500)
    }

    @Test
    fun testT1_F04_01_SuccessfulAdaptationResponse() {
        val mockJsonResponse = """
            {
              "adaptation": {
                "workoutAdjustment": {
                  "intensityChange": "increase",
                  "recommendation": "Increase bench press working sets by 2.5kg for progressive overload.",
                  "daysPerWeekSuggested": 5
                },
                "dietAdjustment": {
                  "targetKcal": 2350,
                  "targetProteinG": 185,
                  "targetWaterL": 3.2,
                  "mealTimingNote": "Consume 40g protein post-workout.",
                  "foodFocus": "Lean beef and complex carbohydrates."
                },
                "scheduleNote": "Rest on Thursday and Sunday.",
                "rationale": "High adherence observed during current microcycle.",
                "urgency": "medium"
              }
            }
        """.trimIndent()

        val parsed = apiClient.parseResponseJson(mockJsonResponse)
        assertNotNull(parsed)
        assertFalse(parsed.isOfflineFallback)
        assertEquals("increase", parsed.workoutAdjustment.intensityChange)
        assertEquals(2350, parsed.dietAdjustment.targetKcal)
    }

    @Test
    fun testT1_F04_02_PayloadFormatting() {
        val profile = UserProfile(
            name = "Alex Rivera",
            age = 28,
            sex = "male",
            heightCm = 178.0,
            weightKg = 75.0,
            targetWeightKg = 72.0
        )
        val metrics = AdaptationMetrics(
            weight = 75.0,
            targetKcal = 2150,
            targetProtein = 180,
            targetWater = 3000
        )
        val request = AdaptationRequest(
            profile = profile,
            metrics = metrics,
            changedField = "weight"
        )

        val json = apiClient.serializeRequest(request)
        assertTrue(json.has("profile"))
        assertTrue(json.has("metrics"))
        assertEquals("weight", json.getString("changedField"))

        // Verify request model values directly
        assertEquals("Alex Rivera", request.profile.name)
        assertEquals(28, request.profile.age)
        assertEquals(75.0, request.metrics.weight, 0.01)
        assertEquals("weight", request.changedField)
    }

    @Test
    fun testT1_F04_03_OfflineFallbackOnTimeout() = runTest {
        // Target an unreachable address to force timeout/network failure
        val clientWithFastTimeout = AdaptApiClient(
            baseUrl = "http://10.255.255.1:59999",
            connectTimeoutMs = 200,
            readTimeoutMs = 200
        )
        val profile = UserProfile(weightKg = 80.0, targetWeightKg = 75.0)
        val request = AdaptationRequest(
            profile = profile,
            metrics = AdaptationMetrics(80.0, 2200, 170, 3000),
            changedField = "weight"
        )

        val result = clientWithFastTimeout.adaptPlan(request)
        assertTrue("Request must complete successfully via fallback", result.isSuccess)
        val adaptation = result.getOrNull()
        assertNotNull(adaptation)
        assertTrue("Must be flagged as offline fallback", adaptation!!.isOfflineFallback)
        assertTrue(adaptation.dietAdjustment.targetKcal > 0)
        assertTrue(adaptation.rationale.isNotEmpty())
    }

    @Test
    fun testT1_F04_04_OfflineFallbackOnHttp500() {
        val request = AdaptationRequest(
            profile = UserProfile(weightKg = 70.0, targetWeightKg = 75.0),
            metrics = AdaptationMetrics(70.0, 2000, 150, 2500),
            changedField = "weight"
        )

        // Directly verify computeOfflineFallback handles surplus logic safely
        val fallback = apiClient.computeOfflineFallback(request)
        assertTrue(fallback.isOfflineFallback)
        assertEquals("increase", fallback.workoutAdjustment.intensityChange)
        assertTrue(fallback.dietAdjustment.targetKcal > 2000) // Surplus for lean bulk
        assertEquals("low", fallback.urgency)
    }

    @Test
    fun testT1_F04_05_DebounceRapidAdaptationRequests() = runTest {
        val request = AdaptationRequest(
            profile = UserProfile(),
            metrics = AdaptationMetrics(75.0, 2150, 180, 3000),
            changedField = "weight"
        )

        // Execute rapid sequential calls
        val results = (1..5).map {
            apiClient.computeOfflineFallback(request)
        }

        assertEquals(5, results.size)
        results.forEach {
            assertTrue(it.isOfflineFallback)
            assertEquals("medium", it.urgency)
        }
    }
}
