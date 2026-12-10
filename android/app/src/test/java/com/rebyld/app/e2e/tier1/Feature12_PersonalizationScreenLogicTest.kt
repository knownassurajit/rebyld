package com.rebyld.app.e2e.tier1

import com.rebyld.app.data.model.BiologicalConstraints
import com.rebyld.app.data.model.UserProfile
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
import org.junit.Test

/**
 * Tier 1 - Feature 12: Personalization & Profile Management Test
 * Requirement: ORIGINAL_REQUEST §R1; PROJECT.md §Feature 12; TEST_INFRA.md §Feature 12
 */
@OptIn(ExperimentalCoroutinesApi::class)
class Feature12_PersonalizationScreenLogicTest {

    private lateinit var repository: FitnessRepository
    private val testDispatcher = StandardTestDispatcher()
    private val testScope = TestScope(testDispatcher)

    @Before
    fun setup() {
        repository = FitnessRepository(dataStore = null, scope = testScope)
    }

    @Test
    fun testT1_F12_01_UpdateUserMetrics() {
        val initialProfile = repository.getProfileState().value
        assertEquals(75.0, initialProfile.weightKg, 0.01)

        val updatedProfile = initialProfile.copy(
            weightKg = 78.0,
            heightCm = 180.0
        )
        repository.updateUserProfile(updatedProfile)

        val current = repository.getProfileState().value
        assertEquals(78.0, current.weightKg, 0.01)
        assertEquals(180.0, current.heightCm, 0.01)

        // Verify BMI recalculated
        val expectedBmi = 78.0 / (1.80 * 1.80)
        assertEquals(expectedBmi, current.bmi, 0.1)
    }

    @Test
    fun testT1_F12_02_GoalSelection() {
        val profile = repository.getProfileState().value.copy(
            fitnessGoal = "Strength & Maximum Hypertrophy",
            daysPerWeek = 5
        )
        repository.updateUserProfile(profile)

        assertEquals("Strength & Maximum Hypertrophy", repository.getProfileState().value.fitnessGoal)
        assertEquals(5, repository.getProfileState().value.daysPerWeek)
    }

    @Test
    fun testT1_F12_03_ExperienceLevelSetting() {
        val levels = listOf("Beginner", "Intermediate", "Advanced")
        levels.forEach { level ->
            repository.updateUserProfile(repository.getProfileState().value.copy(experienceLevel = level))
            assertEquals(level, repository.getProfileState().value.experienceLevel)
        }
    }

    @Test
    fun testT1_F12_04_RecommendationCardRender() = runTest {
        val adaptResult = repository.requestAdaptation("weight")
        assertTrue(adaptResult.isSuccess)

        val adaptation = repository.adaptationState.value
        assertNotNull("Adaptation must be populated", adaptation)
        assertTrue(adaptation!!.rationale.isNotEmpty())
        assertTrue(adaptation.workoutAdjustment.recommendation.isNotEmpty())
        assertTrue(adaptation.dietAdjustment.foodFocus.isNotEmpty())
    }

    @Test
    fun testT1_F12_05_BiologicalConstraintsSafety() {
        val constraints = BiologicalConstraints(
            injuries = listOf("Rotator Cuff Tendinitis", "Patellar Tracking"),
            intolerances = listOf("Dairy / Lactose", "Gluten"),
            maxHeartRateBpm = 185,
            sleepTargetHours = 8.5
        )

        val profile = repository.getProfileState().value.copy(constraints = constraints)
        repository.updateUserProfile(profile)

        val updated = repository.getProfileState().value
        assertEquals(2, updated.constraints.injuries.size)
        assertEquals(2, updated.constraints.intolerances.size)
        assertEquals(185, updated.constraints.maxHeartRateBpm)
        assertEquals(8.5, updated.constraints.sleepTargetHours, 0.01)
    }
}
