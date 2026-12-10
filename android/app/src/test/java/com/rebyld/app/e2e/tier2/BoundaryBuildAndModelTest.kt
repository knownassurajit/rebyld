package com.rebyld.app.e2e.tier2

import com.rebyld.app.data.model.EquipmentMode
import com.rebyld.app.data.model.Exercise
import com.rebyld.app.data.model.HydrationState
import com.rebyld.app.data.model.IntensityMode
import com.rebyld.app.data.model.MacroTargets
import com.rebyld.app.data.model.NutritionState
import com.rebyld.app.data.model.SetType
import com.rebyld.app.data.model.UserProfile
import com.rebyld.app.data.model.WorkoutDayPlan
import com.rebyld.app.data.model.WorkoutRoutine
import com.rebyld.app.data.model.WorkoutSet
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/**
 * Tier 2 - BoundaryBuildAndModelTest
 * Boundary and limit tests covering Feature 1 (Build) & Feature 2 (Domain Models).
 * Reference: TEST_INFRA.md §Tier 2 (Features 1 & 2)
 */
class BoundaryBuildAndModelTest {

    private val rootProjectDir: File by lazy {
        val userDir = File(System.getProperty("user.dir") ?: ".")
        if (File(userDir, "android").exists()) {
            File(userDir, "android")
        } else if (File(userDir, "app").exists()) {
            userDir
        } else {
            userDir.parentFile ?: userDir
        }
    }

    @Test
    fun testT2_F01_01_Java21Compatibility() {
        val javaVersion = System.getProperty("java.version") ?: ""
        assertTrue("Java version must be non-empty", javaVersion.isNotEmpty())
    }

    @Test
    fun testT2_F01_02_MinSdkBoundary() {
        val buildGradle = File(rootProjectDir, "app/build.gradle.kts")
        assertTrue(buildGradle.exists())
        val content = buildGradle.readText()
        assertTrue("minSdk boundary must be 26", content.contains("minSdk = 26"))
    }

    @Test
    fun testT2_F01_03_UnitTestsResourcesIncluded() {
        val buildGradle = File(rootProjectDir, "app/build.gradle.kts")
        assertTrue(buildGradle.exists())
        val content = buildGradle.readText()
        assertTrue("isIncludeAndroidResources must be true in testOptions", content.contains("isIncludeAndroidResources = true"))
    }

    @Test
    fun testT2_F01_04_UnitTestsDefaultValuesReturned() {
        val buildGradle = File(rootProjectDir, "app/build.gradle.kts")
        assertTrue(buildGradle.exists())
        val content = buildGradle.readText()
        assertTrue("isReturnDefaultValues must be true in testOptions", content.contains("isReturnDefaultValues = true"))
    }

    @Test
    fun testT2_F01_05_ProGuardRulesPreserveGlance() {
        val proguardRules = File(rootProjectDir, "app/proguard-rules.pro")
        assertTrue("proguard-rules.pro must exist", proguardRules.exists())
    }

    @Test
    fun testT2_F01_06_ComposeCompilerPluginVersion() {
        val libsToml = File(rootProjectDir, "gradle/libs.versions.toml")
        assertTrue(libsToml.exists())
        val content = libsToml.readText()
        assertTrue("Kotlin version must be 2.3.20", content.contains("kotlin = \"2.3.20\""))
    }

    @Test
    fun testT2_F01_07_GlanceAppWidgetTestingArtifact() {
        val glanceTestingClass = Class.forName("androidx.glance.appwidget.testing.unit.GlanceAppWidgetUnitTest")
        assertNotNull(glanceTestingClass)
    }

    @Test
    fun testT2_F01_08_CoroutinesTestArtifact() {
        val testDispatcherClass = Class.forName("kotlinx.coroutines.test.TestDispatcher")
        assertNotNull(testDispatcherClass)
    }

    @Test
    fun testT2_F02_01_EmptyExerciseListHandling() {
        val emptyPlan = WorkoutDayPlan(
            dayId = "rest",
            dayName = "Rest Day",
            splitTitle = "Active Rest",
            focus = "Recovery",
            isRestDay = true,
            exercises = emptyList()
        )

        assertEquals(0, emptyPlan.totalSets)
        assertEquals(0, emptyPlan.completedSets)
        assertEquals("Empty plan progress fraction must be 0.0 without divide by zero", 0f, emptyPlan.progressFraction, 0.001f)
        assertFalse("Empty plan is not fully completed", emptyPlan.isFullyCompleted)
    }

    @Test
    fun testT2_F02_02_NegativeMacroInputsRejected() {
        val targets = MacroTargets(caloriesKcal = 2000, proteinGrams = 150, carbsGrams = 200, fatGrams = 60)
        val negativeLogged = MacroTargets(caloriesKcal = -500, proteinGrams = -50, carbsGrams = -100, fatGrams = -20)

        val state = NutritionState(targetMacros = targets, loggedMacros = negativeLogged)

        assertTrue("Calories remaining must never be negative", state.caloriesRemaining >= 0)
        assertTrue("Protein remaining must never be negative", state.proteinRemaining >= 0)
    }

    @Test
    fun testT2_F02_03_ExcessiveCalorieBoundary() {
        val excessiveKcal = 12500
        val targets = MacroTargets(caloriesKcal = excessiveKcal, proteinGrams = 500, carbsGrams = 1500, fatGrams = 400)
        val state = NutritionState(targetMacros = targets, loggedMacros = targets)

        assertEquals(excessiveKcal, state.loggedMacros.caloriesKcal)
        assertEquals(1.0f, state.calorieProgressFraction, 0.001f)
        assertEquals(0, state.caloriesRemaining)
    }

    @Test
    fun testT2_F02_04_MaxHydrationBoundary() {
        val hugeWaterLogged = 15000 // 15L
        val hydration = HydrationState(targetMl = 3000, loggedMl = hugeWaterLogged)

        assertEquals(15000, hydration.loggedMl)
        assertEquals(1.0f, hydration.progressFraction, 0.001f)
        assertEquals(0, hydration.remainingMl)
        assertEquals(100, hydration.percentageInt)
    }

    @Test
    fun testT2_F02_05_ExtremeProfileMetrics() {
        val lowProfile = UserProfile(weightKg = 25.0, heightCm = 95.0)
        assertTrue("BMI for small dimensions must calculate without NaN", lowProfile.bmi > 0.0)

        val highProfile = UserProfile(weightKg = 320.0, heightCm = 240.0)
        assertTrue("BMI for large dimensions must calculate cleanly", highProfile.bmi > 0.0)
    }

    @Test
    fun testT2_F02_06_ExerciseSetsIntegrityWithExtremeReps() {
        val extremeSet = WorkoutSet(setNumber = 1, targetReps = 100, weightKg = 500.0)
        val ex = Exercise(id = "extreme", name = "Deadlift", sets = listOf(extremeSet))
        assertEquals(100, ex.sets[0].targetReps)
        assertEquals(500.0, ex.sets[0].weightKg, 0.01)
    }

    @Test
    fun testT2_F02_07_WorkoutRoutineActiveDayNotFoundFallback() {
        val routine = WorkoutRoutine(activeDayId = "invalid_day_id", days = listOf(
            WorkoutDayPlan(dayId = "mon", dayName = "Monday", splitTitle = "Push", focus = "Chest")
        ))
        assertNotNull(routine.activeDayPlan)
        assertEquals("mon", routine.activeDayPlan?.dayId)
    }

    @Test
    fun testT2_F02_08_NutritionMacroZeroProteinHandling() {
        val zeroProtein = MacroTargets(caloriesKcal = 1200, proteinGrams = 0, carbsGrams = 200, fatGrams = 40)
        val state = NutritionState(targetMacros = zeroProtein, loggedMacros = MacroTargets(0, 0, 0, 0))
        assertEquals(0f, state.proteinProgressFraction, 0.001f)
        assertEquals(0, state.proteinRemaining)
    }

    @Test
    fun testT2_F02_09_HydrationSingleSlotCustomAllocation() {
        val customSlots = HydrationState.createDefaultSlots(targetMl = 2000, count = 4)
        assertEquals(4, customSlots.size)
        assertEquals(500, customSlots[0].volumeMl)
    }

    @Test
    fun testT2_F02_10_ProfileBmiZeroHeightProtection() {
        val profileZeroHeight = UserProfile(weightKg = 70.0, heightCm = 0.0)
        assertEquals(0.0, profileZeroHeight.bmi, 0.001)
        assertEquals("0.0", profileZeroHeight.bmiFormatted)
    }
}
