package com.rebyld.app.e2e.tier1

import com.rebyld.app.data.model.EquipmentMode
import com.rebyld.app.data.model.Exercise
import com.rebyld.app.data.model.HydrationState
import com.rebyld.app.data.model.IntensityMode
import com.rebyld.app.data.model.NutritionDefaults
import com.rebyld.app.data.model.NutritionPlanType
import com.rebyld.app.data.model.NutritionState
import com.rebyld.app.data.model.SetType
import com.rebyld.app.data.model.Tempo
import com.rebyld.app.data.model.UserProfile
import com.rebyld.app.data.model.WorkoutDayPlan
import com.rebyld.app.data.model.WorkoutDefaults
import com.rebyld.app.data.model.WorkoutSet
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Tier 1 - Feature 02: Domain Models & Data Architecture Test
 * Requirement: ORIGINAL_REQUEST §R1; PROJECT.md §Feature 2; TEST_INFRA.md §Feature 2
 */
class Feature02_DomainModelsTest {

    @Test
    fun testT1_F02_01_WorkoutDayPlanDefaults() {
        val routine = WorkoutDefaults.createDefaultRoutine()
        assertEquals("rebyld_weekly_split", routine.id)
        assertEquals(7, routine.days.size)

        val dayNames = listOf("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")
        val expectedDayIds = listOf("mon", "tue", "wed", "thu", "fri", "sat", "sun")

        for (i in 0 until 7) {
            val day = routine.days[i]
            assertEquals(expectedDayIds[i], day.dayId)
            assertEquals(dayNames[i], day.dayName)
            assertNotNull(day.splitTitle)
            assertTrue(day.exercises.isNotEmpty())
        }

        // Active day plan should default to Monday
        val activeDay = routine.activeDayPlan
        assertNotNull(activeDay)
        assertEquals("mon", activeDay?.dayId)
    }

    @Test
    fun testT1_F02_02_ExerciseModelImmutability() {
        val tempo = Tempo(eccentric = 3, pause = 1, concentric = 1, hold = 0)
        assertEquals("3-1-1-0", tempo.displayString)

        val initialSet = WorkoutSet(
            setNumber = 1,
            type = SetType.WORKING,
            targetReps = 10,
            weightKg = 24.0,
            isCompleted = false
        )

        val exercise = Exercise(
            id = "ex_test",
            name = "Incline Dumbbell Press",
            targetMuscles = listOf("Upper Pecs", "Anterior Deltoids"),
            equipment = EquipmentMode.DUMBBELL_ONLY,
            tempo = tempo,
            sets = listOf(initialSet)
        )

        assertFalse(exercise.isCompleted)
        assertEquals(0, exercise.completedSetsCount)
        assertEquals(1, exercise.totalSetsCount)

        // Verify copy semantics do not mutate original instance
        val completedSet = initialSet.copy(isCompleted = true, actualReps = 10)
        val modifiedExercise = exercise.copy(sets = listOf(completedSet))

        assertFalse("Original exercise must remain incomplete", exercise.isCompleted)
        assertTrue("Modified copy must reflect completion", modifiedExercise.isCompleted)
        assertEquals(1, modifiedExercise.completedSetsCount)
        assertNotEquals(exercise.sets[0].isCompleted, modifiedExercise.sets[0].isCompleted)
    }

    @Test
    fun testT1_F02_03_NutritionModelMacroSum() {
        val planA = NutritionDefaults.PLAN_A_TARGETS
        val planB = NutritionDefaults.PLAN_B_TARGETS

        // Verify Plan A (High Carb) targets
        assertEquals(2450, planA.caloriesKcal)
        assertEquals(175, planA.proteinGrams)
        assertEquals(310, planA.carbsGrams)
        assertEquals(55, planA.fatGrams)

        // Verify Plan B (Balanced) targets
        assertEquals(2150, planB.caloriesKcal)
        assertEquals(180, planB.proteinGrams)
        assertEquals(195, planB.carbsGrams)
        assertEquals(72, planB.fatGrams)

        val stateA = NutritionDefaults.createInitialState(NutritionPlanType.PLAN_A_HIGH_CARB)
        assertEquals(NutritionPlanType.PLAN_A_HIGH_CARB, stateA.selectedPlan)
        assertEquals(2450, stateA.caloriesRemaining)
        assertEquals(0f, stateA.calorieProgressFraction, 0.001f)
        assertTrue(stateA.meals.isNotEmpty())

        val stateB = NutritionDefaults.createInitialState(NutritionPlanType.PLAN_B_BALANCED)
        assertEquals(NutritionPlanType.PLAN_B_BALANCED, stateB.selectedPlan)
        assertEquals(2150, stateB.caloriesRemaining)
    }

    @Test
    fun testT1_F02_04_HydrationStateSlotDefaults() {
        val defaultHydration = HydrationState()
        assertEquals(3000, defaultHydration.targetMl)
        assertEquals(0, defaultHydration.loggedMl)
        assertEquals(8, defaultHydration.slots.size)
        assertEquals(0, defaultHydration.filledSlotsCount)
        assertEquals(3000, defaultHydration.remainingMl)
        assertEquals(0, defaultHydration.percentageInt)
        assertEquals(0f, defaultHydration.progressFraction, 0.001f)

        // Verify each slot volume allocation
        val expectedSlotVolume = 3000 / 8
        defaultHydration.slots.forEachIndexed { index, slot ->
            assertEquals(index, slot.index)
            assertEquals(expectedSlotVolume, slot.volumeMl)
            assertFalse(slot.isFilled)
        }
    }

    @Test
    fun testT1_F02_05_UserProfileDefaults() {
        val profile = UserProfile()
        assertEquals("Alex Rivera", profile.name)
        assertEquals(28, profile.age)
        assertEquals("male", profile.sex)
        assertEquals(178.0, profile.heightCm, 0.01)
        assertEquals(75.0, profile.weightKg, 0.01)
        assertEquals(72.0, profile.targetWeightKg, 0.01)

        // BMI = weightKg / (heightM^2) = 75 / (1.78 * 1.78) = ~23.67
        val expectedBmi = 75.0 / (1.78 * 1.78)
        assertEquals(expectedBmi, profile.bmi, 0.1)
        assertEquals(String.format("%.1f", expectedBmi), profile.bmiFormatted)

        assertEquals("Intermediate", profile.experienceLevel)
        assertEquals(5, profile.daysPerWeek)
        assertTrue(profile.equipment.contains(EquipmentMode.FULL_GYM))
        assertNotNull(profile.constraints)
    }
}
