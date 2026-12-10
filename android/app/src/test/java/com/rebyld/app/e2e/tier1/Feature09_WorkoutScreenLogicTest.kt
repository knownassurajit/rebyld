package com.rebyld.app.e2e.tier1

import com.rebyld.app.data.model.EquipmentMode
import com.rebyld.app.data.model.IntensityMode
import com.rebyld.app.data.model.SetType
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
 * Tier 1 - Feature 09: Workout Screen & Routine Split Test
 * Requirement: ORIGINAL_REQUEST §R1; PROJECT.md §Feature 9; TEST_INFRA.md §Feature 9
 */
@OptIn(ExperimentalCoroutinesApi::class)
class Feature09_WorkoutScreenLogicTest {

    private lateinit var repository: FitnessRepository
    private val testDispatcher = StandardTestDispatcher()
    private val testScope = TestScope(testDispatcher)

    @Before
    fun setup() {
        repository = FitnessRepository(dataStore = null, scope = testScope)
    }

    @Test
    fun testT1_F09_01_SplitDayNavigation() {
        val days = listOf("mon", "tue", "wed", "thu", "fri", "sat", "sun")
        val expectedSplits = listOf(
            "Chest & Triceps Hypertrophy (Push)",
            "Back & Biceps Thickness (Pull)",
            "Legs & Core Power",
            "Active Recovery & Mobility Flow",
            "Shoulders, Arms & Weak Points (Push/Pull)",
            "Metabolic Conditioning & 5K Pacing",
            "Rest, Parasympathetic Recovery & Prep"
        )

        for (i in days.indices) {
            repository.setActiveDay(days[i])
            val activePlan = repository.getWorkoutState().value
            assertEquals(days[i], activePlan.dayId)
            assertEquals(expectedSplits[i], activePlan.splitTitle)
        }
    }

    @Test
    fun testT1_F09_02_EquipmentFilterToggle() {
        repository.setActiveDay("mon")
        val initialPlan = repository.getWorkoutState().value
        val allGymExercisesCount = initialPlan.filteredExercises.size

        // Switch to Bodyweight Only
        repository.setEquipmentFilter(EquipmentMode.BODYWEIGHT)
        val bwPlan = repository.getWorkoutState().value
        assertEquals(EquipmentMode.BODYWEIGHT, bwPlan.equipmentFilter)
        assertTrue(bwPlan.filteredExercises.all { it.equipment == EquipmentMode.BODYWEIGHT })
        assertTrue("Bodyweight exercises count must be <= full gym count", bwPlan.filteredExercises.size <= allGymExercisesCount)

        // Switch back to Full Gym
        repository.setEquipmentFilter(EquipmentMode.FULL_GYM)
        val fullGymPlan = repository.getWorkoutState().value
        assertEquals(allGymExercisesCount, fullGymPlan.filteredExercises.size)
    }

    @Test
    fun testT1_F09_03_IntensityFilterToggle() {
        repository.setActiveDay("mon")
        val basePlan = repository.getWorkoutState().value
        val baseWeight = basePlan.exercises.first().sets.first().weightKg

        // Overload mode
        repository.setIntensityMode(IntensityMode.OVERLOAD)
        val overloadedPlan = repository.getWorkoutState().value
        val overloadedWeight = overloadedPlan.exercises.first().sets.first().weightKg
        assertTrue("Overloaded weight must be >= standard weight", overloadedWeight >= baseWeight)

        // Deload mode
        repository.setIntensityMode(IntensityMode.DELOAD)
        val deloadPlan = repository.getWorkoutState().value
        val deloadWeight = deloadPlan.exercises.first().sets.first().weightKg
        assertTrue("Deload weight must be <= standard weight", deloadWeight <= baseWeight)
    }

    @Test
    fun testT1_F09_04_SetCompletionChecklist() {
        repository.setActiveDay("mon")
        val plan = repository.getWorkoutState().value
        val ex = plan.exercises.first()

        assertEquals(0, plan.completedSets)
        assertFalse(ex.sets[0].isCompleted)

        // Mark set 0 complete
        repository.toggleExerciseSet("mon", ex.id, 0)
        val updatedPlan = repository.getWorkoutState().value
        assertEquals(1, updatedPlan.completedSets)
        assertTrue(updatedPlan.exercises.first().sets[0].isCompleted)

        // Mark set 1 complete
        repository.toggleExerciseSet("mon", ex.id, 1)
        val updatedPlan2 = repository.getWorkoutState().value
        assertEquals(2, updatedPlan2.completedSets)
    }

    @Test
    fun testT1_F09_05_RestTimerTrigger() {
        repository.setActiveDay("mon")
        val plan = repository.getWorkoutState().value
        val ex = plan.exercises.first()
        val warmupSet = ex.sets.first()
        val workingSet = ex.sets[1]

        // Rest duration of warmup is 60s, working set is 90s
        assertEquals(SetType.WARMUP, warmupSet.type)
        assertEquals(60, warmupSet.restSeconds)
        assertEquals(SetType.WORKING, workingSet.type)
        assertEquals(90, workingSet.restSeconds)

        // Verify simulated rest timer trigger logic
        val shouldTriggerRest = !workingSet.isCompleted
        assertTrue(shouldTriggerRest)
    }
}
