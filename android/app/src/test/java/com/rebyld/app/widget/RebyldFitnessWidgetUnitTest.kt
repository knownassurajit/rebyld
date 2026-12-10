package com.rebyld.app.widget

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.testing.unit.runGlanceAppWidgetUnitTest
import androidx.glance.state.PreferencesGlanceStateDefinition
import androidx.glance.testing.unit.hasTestTag
import androidx.glance.testing.unit.hasText
import com.rebyld.app.widget.action.WaterQuickLogAction
import com.rebyld.app.widget.action.WorkoutSetCompleteAction
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Automated unit test suite for native interactive Glance home screen widgets.
 * Validates Small (2x2), Medium (4x2), Large (4x4) responsive layouts, ActionCallbacks, and theming.
 */
class RebyldFitnessWidgetUnitTest {

    @Test
    fun smallWidget_rendersWaterIntakeAndButton() = runGlanceAppWidgetUnitTest {
        provideComposable {
            SmallWidgetContent(
                waterLoggedMl = 1750,
                waterGoalMl = 4000
            )
        }

        onNode(hasTestTag("water_progress_text"))
            .assertExists()

        onNode(hasText("1.8L / 4.0L"))
            .assertExists()

        onNode(hasTestTag("btn_quick_add_250"))
            .assertExists()
    }

    @Test
    fun mediumWidget_rendersAllThreeFitnessPanels() = runGlanceAppWidgetUnitTest {
        provideComposable {
            MediumWidgetContent(
                waterLoggedMl = 2000,
                waterGoalMl = 4000,
                workoutSetsDone = 3,
                workoutSetsTotal = 6,
                caloriesLogged = 1200,
                caloriesGoal = 1525
            )
        }

        onNode(hasTestTag("panel_hydration")).assertExists()
        onNode(hasTestTag("panel_workout")).assertExists()
        onNode(hasTestTag("panel_nutrition")).assertExists()
        onNode(hasText("3 / 6 SETS")).assertExists()
        onNode(hasText("1200 KCAL")).assertExists()
        onNode(hasTestTag("btn_quick_add_250_medium")).assertExists()
        onNode(hasTestTag("btn_done_set_medium")).assertExists()
    }

    @Test
    fun largeWidget_rendersFullAthleteHubAndWorkoutLazyColumn() = runGlanceAppWidgetUnitTest {
        provideComposable {
            LargeWidgetContent(
                waterLoggedMl = 2500,
                waterGoalMl = 4000,
                workoutSetsDone = 4,
                workoutSetsTotal = 6,
                caloriesLogged = 1350,
                caloriesGoal = 1525,
                planName = "PLAN A: HYPERTROPHY"
            )
        }

        onNode(hasTestTag("header_rebyld_app")).assertExists()
        onNode(hasText("REBYLD ATHLETE")).assertExists()
        onNode(hasText("PLAN A: HYPERTROPHY")).assertExists()
        onNode(hasTestTag("workout_lazy_column")).assertExists()
        onNode(hasTestTag("btn_large_add_250")).assertExists()
        onNode(hasTestTag("btn_large_add_500")).assertExists()
        onNode(hasTestTag("btn_large_done_set")).assertExists()
    }

    @Test
    fun widget_configurationAndSizeModeIntegrity() {
        val widget = RebyldFitnessWidget()
        val sizeMode = widget.sizeMode

        assertTrue("SizeMode must be responsive", sizeMode is SizeMode.Responsive)
        val responsive = sizeMode as SizeMode.Responsive
        assertEquals(3, responsive.sizes.size)
        assertTrue(responsive.sizes.contains(RebyldFitnessWidget.SMALL_SQUARE))
        assertTrue(responsive.sizes.contains(RebyldFitnessWidget.MEDIUM_HORIZONTAL))
        assertTrue(responsive.sizes.contains(RebyldFitnessWidget.LARGE_EXPANDED))

        assertEquals(PreferencesGlanceStateDefinition, widget.stateDefinition)
    }

    @Test
    fun widget_receiverBindingIntegrity() {
        val receiver = RebyldFitnessWidgetReceiver()
        assertNotNull(receiver.glanceAppWidget)
        assertTrue(receiver.glanceAppWidget is RebyldFitnessWidget)
    }

    @Test
    fun actionCallbacks_parameterKeysIntegrity() {
        assertNotNull(WaterQuickLogAction.KEY_AMOUNT_ML)
        assertEquals("amount_ml", WaterQuickLogAction.KEY_AMOUNT_ML.name)

        assertNotNull(WorkoutSetCompleteAction.KEY_EXERCISE_NAME)
        assertEquals("exercise_name", WorkoutSetCompleteAction.KEY_EXERCISE_NAME.name)
    }

    @Test
    fun preferencesKeys_schemaIntegrity() {
        assertEquals("water_logged_ml", RebyldWidgetPreferences.WATER_LOGGED_ML.name)
        assertEquals("water_goal_ml", RebyldWidgetPreferences.WATER_GOAL_ML.name)
        assertEquals("workout_sets_completed", RebyldWidgetPreferences.WORKOUT_SETS_COMPLETED.name)
        assertEquals("workout_sets_total", RebyldWidgetPreferences.WORKOUT_SETS_TOTAL.name)
        assertEquals("nutrition_kcal_logged", RebyldWidgetPreferences.NUTRITION_KCAL_LOGGED.name)
        assertEquals("nutrition_kcal_goal", RebyldWidgetPreferences.NUTRITION_KCAL_GOAL.name)
        assertEquals("workout_is_complete", RebyldWidgetPreferences.WORKOUT_IS_COMPLETE.name)
    }

    @Test
    fun glanceTheme_wcagAaContrastCompliance() {
        // Calculate relative luminance and contrast ratio according to W3C WCAG 2.1 specifications
        fun relativeLuminance(color: Color): Double {
            fun channelLum(c: Float): Double {
                val d = c.toDouble()
                return if (d <= 0.03928) d / 12.92 else Math.pow((d + 0.055) / 1.055, 2.4)
            }
            return 0.2126 * channelLum(color.red) + 0.7152 * channelLum(color.green) + 0.0722 * channelLum(color.blue)
        }

        fun contrastRatio(c1: Color, c2: Color): Double {
            val l1 = relativeLuminance(c1)
            val l2 = relativeLuminance(c2)
            val lighter = Math.max(l1, l2)
            val darker = Math.min(l1, l2)
            return (lighter + 0.05) / (darker + 0.05)
        }

        // Test Dark Theme Contrast
        val darkSurfaceRatio = contrastRatio(RebyldGlanceTheme.LimeAccent, RebyldGlanceTheme.DarkSurface)
        assertTrue("Dark theme Lime accent contrast must satisfy WCAG AA (>= 4.5:1), got: $darkSurfaceRatio", darkSurfaceRatio >= 4.5)

        val darkTextRatio = contrastRatio(RebyldGlanceTheme.LightPaper, RebyldGlanceTheme.DarkSurface)
        assertTrue("Dark theme Text primary contrast must satisfy WCAG AA (>= 4.5:1), got: $darkTextRatio", darkTextRatio >= 4.5)

        // Test Light Theme Accessible Primary Contrast
        val lightSurfaceRatio = contrastRatio(RebyldGlanceTheme.PrimaryLight, RebyldGlanceTheme.LightSurface)
        assertTrue("Light theme Primary contrast must satisfy WCAG AA (>= 4.5:1), got: $lightSurfaceRatio", lightSurfaceRatio >= 4.5)

        val lightTextRatio = contrastRatio(RebyldGlanceTheme.OnLightSurface, RebyldGlanceTheme.LightSurface)
        assertTrue("Light theme Text primary contrast must satisfy WCAG AA (>= 4.5:1), got: $lightTextRatio", lightTextRatio >= 4.5)
    }
}
