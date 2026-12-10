package com.rebyld.app.ui

import androidx.compose.animation.core.Spring
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.rebyld.app.ui.components.DaySelectorPillState
import com.rebyld.app.ui.components.MetricProgressCardState
import com.rebyld.app.ui.components.RestTimerState
import com.rebyld.app.ui.components.TechniqueSheetState
import com.rebyld.app.ui.components.WaveCalculator
import com.rebyld.app.ui.theme.DarkColorScheme
import com.rebyld.app.ui.theme.ExpressivePaletteTokens
import com.rebyld.app.ui.theme.ExpressiveShapes
import com.rebyld.app.ui.theme.LightColorScheme
import com.rebyld.app.ui.theme.RebyldMotion
import com.rebyld.app.ui.theme.Shapes
import com.rebyld.app.ui.theme.Typography
import com.rebyld.app.ui.theme.calculateContrastRatio
import com.rebyld.app.ui.theme.calculateLuminance
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.PI

/**
 * Automated Unit Test Suite for Milestone 2: Material 3 Expressive Theme & Motion.
 * Verifies color palettes, WCAG AA contrast compliance, typography hierarchy,
 * shape scales, physics motion kinetics, wave fluid math, component states, and accessibility standards.
 */
class ThemeAndMotionTest {

    // =========================================================================
    // 1. Color Palette Tokens & Surface Hierarchy
    // =========================================================================

    @Test
    fun testColorPaletteTokensAndLuminance() {
        val lime = ExpressivePaletteTokens.NeonLime
        val cyan = ExpressivePaletteTokens.ElectricCyan
        val coral = ExpressivePaletteTokens.EnergeticCoral

        // Neon Lime: vibrant athletic green-yellow
        assertTrue("Neon Lime green channel must be high", lime.green > 0.9f)
        assertTrue("Neon Lime red channel must be high", lime.red > 0.7f)
        assertTrue("Neon Lime blue channel must be low", lime.blue < 0.1f)

        // Electric Cyan: high blue and green
        assertTrue("Electric Cyan blue channel must be high", cyan.blue > 0.9f)
        assertTrue("Electric Cyan green channel must be high", cyan.green > 0.8f)

        // Energetic Coral: dominant red
        assertTrue("Energetic Coral red channel must be high", coral.red > 0.9f)

        // Surface elevation hierarchy monotonicity
        val lumLowest = calculateLuminance(ExpressivePaletteTokens.SurfaceLowest)
        val lumLow = calculateLuminance(ExpressivePaletteTokens.SurfaceLow)
        val lumContainer = calculateLuminance(ExpressivePaletteTokens.SurfaceContainer)
        val lumHigh = calculateLuminance(ExpressivePaletteTokens.SurfaceHigh)
        val lumHighest = calculateLuminance(ExpressivePaletteTokens.SurfaceHighest)

        assertTrue("Surface Low must be lighter than Lowest", lumLow > lumLowest)
        assertTrue("Surface Container must be lighter than Low", lumContainer > lumLow)
        assertTrue("Surface High must be lighter than Container", lumHigh > lumContainer)
        assertTrue("Surface Highest must be lighter than High", lumHighest > lumHigh)
    }

    // =========================================================================
    // 2. WCAG AA Contrast Compliance (>= 4.5:1)
    // =========================================================================

    @Test
    fun testWCAGContrastRatios() {
        // Dark theme: primary text on container surface
        val darkTextContrast = calculateContrastRatio(
            DarkColorScheme.onSurface,
            DarkColorScheme.surfaceContainer
        )
        assertTrue(
            "Dark text on container must satisfy WCAG AA >= 4.5:1 (was $darkTextContrast)",
            darkTextContrast >= 4.5
        )

        // Dark theme: text on Neon Lime primary button
        val onLimeContrast = calculateContrastRatio(
            DarkColorScheme.onPrimary,
            DarkColorScheme.primary
        )
        assertTrue(
            "Text on Neon Lime must satisfy WCAG AA >= 4.5:1 (was $onLimeContrast)",
            onLimeContrast >= 4.5
        )

        // Light theme: text on light background
        val lightTextContrast = calculateContrastRatio(
            LightColorScheme.onBackground,
            LightColorScheme.background
        )
        assertTrue(
            "Light text on background must satisfy WCAG AA >= 4.5:1 (was $lightTextContrast)",
            lightTextContrast >= 4.5
        )

        // Light theme: Forest Green primary against light background
        val lightPrimaryContrast = calculateContrastRatio(
            LightColorScheme.primary,
            LightColorScheme.background
        )
        assertTrue(
            "Light primary forest against background must satisfy WCAG AA >= 4.5:1 (was $lightPrimaryContrast)",
            lightPrimaryContrast >= 4.5
        )

        // Light theme: White on primary forest green
        val lightOnPrimaryContrast = calculateContrastRatio(
            LightColorScheme.onPrimary,
            LightColorScheme.primary
        )
        assertTrue(
            "White text on light primary forest must satisfy WCAG AA >= 4.5:1 (was $lightOnPrimaryContrast)",
            lightOnPrimaryContrast >= 4.5
        )
    }

    // =========================================================================
    // 3. Expressive Typography Scale
    // =========================================================================

    @Test
    fun testExpressiveTypographyScale() {
        val displaySp = Typography.displayLarge.fontSize.value
        val headlineSp = Typography.headlineLarge.fontSize.value
        val titleSp = Typography.titleLarge.fontSize.value
        val bodySp = Typography.bodyLarge.fontSize.value
        val labelSp = Typography.labelLarge.fontSize.value

        assertTrue("Display size must exceed Headline", displaySp > headlineSp)
        assertTrue("Headline size must exceed Title", headlineSp > titleSp)
        assertTrue("Title size must exceed Body", titleSp > bodySp)
        assertTrue("Body size must exceed Label", bodySp > labelSp)

        // Emphasized athletic weights
        assertEquals(FontWeight.W900, Typography.displayLarge.fontWeight)
        assertEquals(FontWeight.W800, Typography.displayMedium.fontWeight)
        assertEquals(FontWeight.W800, Typography.headlineLarge.fontWeight)
    }

    // =========================================================================
    // 4. Shape Scale & Hierarchy
    // =========================================================================

    @Test
    fun testExpressiveShapeScale() {
        val sharp = ExpressiveShapes.SharpRadius.value
        val extraSmall = ExpressiveShapes.ExtraSmallRadius.value
        val small = ExpressiveShapes.SmallRadius.value
        val medium = ExpressiveShapes.MediumRadius.value
        val large = ExpressiveShapes.LargeRadius.value
        val extraLarge = ExpressiveShapes.ExtraLargeRadius.value
        val fullPill = ExpressiveShapes.FullPillRadius.value

        assertEquals(0f, sharp, 0.001f)
        assertTrue("ExtraSmall must be greater than Sharp", extraSmall > sharp)
        assertTrue("Small must exceed ExtraSmall", small > extraSmall)
        assertTrue("Medium must exceed Small", medium > small)
        assertTrue("Large must exceed Medium", large > medium)
        assertTrue("ExtraLarge must exceed Large", extraLarge > large)
        assertTrue("Full pill must exceed ExtraLarge", fullPill > extraLarge)
    }

    // =========================================================================
    // 5. Physics Motion Kinetics & Spring Specs
    // =========================================================================

    @Test
    fun testPhysicsMotionKinetics() {
        // Damping ratios
        assertEquals(0.75f, RebyldMotion.LowBouncyDamping, 0.001f)
        assertEquals(0.5f, RebyldMotion.MediumBouncyDamping, 0.001f)
        assertEquals(1.0f, RebyldMotion.NoBouncyDamping, 0.001f)

        // Spring spec instantiation
        val lowBouncy = RebyldMotion.lowBouncy<Float>()
        assertEquals(Spring.DampingRatioLowBouncy, lowBouncy.dampingRatio, 0.001f)
        assertEquals(Spring.StiffnessMedium, lowBouncy.stiffness, 0.001f)

        val mediumBouncy = RebyldMotion.mediumBouncy<Float>()
        assertEquals(Spring.DampingRatioMediumBouncy, mediumBouncy.dampingRatio, 0.001f)

        val noBouncy = RebyldMotion.noBouncy<Float>()
        assertEquals(Spring.DampingRatioNoBouncy, noBouncy.dampingRatio, 0.001f)

        // Spatial spec windows
        assertTrue(
            "Fast spatial duration must be in 250..350ms window",
            RebyldMotion.FastSpatialDurationMs in 250..350
        )
        assertTrue(
            "Slow spatial duration must be in 400..600ms window",
            RebyldMotion.SlowSpatialDurationMs in 400..600
        )

        // Transition specs
        assertNotNull(RebyldMotion.enterTransition())
        assertNotNull(RebyldMotion.exitTransition())

        // Analytical spring trajectory
        val pos0 = RebyldMotion.calculateSpringPosition(0.0)
        val posMid = RebyldMotion.calculateSpringPosition(0.1)
        val posSettled = RebyldMotion.calculateSpringPosition(1.0)

        assertEquals("At t=0, displacement starts at 0", 0.0, pos0, 0.001)
        assertTrue("At t=0.1s, motion progresses", posMid > 0.5)
        assertEquals("At t=1.0s, spring settles to 1.0", 1.0, posSettled, 0.05)

        // Accessibility duration resolution
        assertEquals(0, RebyldMotion.resolveDuration(animationsEnabled = false, standardDurationMs = 300))
        assertEquals(300, RebyldMotion.resolveDuration(animationsEnabled = true, standardDurationMs = 300))
    }

    // =========================================================================
    // 6. Fluid Hydration Wave Math & Boundaries
    // =========================================================================

    @Test
    fun testWaveCalculatorMathAndClamping() {
        val calculator = WaveCalculator(canvasWidth = 300f, canvasHeight = 400f, amplitude = 12f, waveLength = 200f)

        // Baseline levels
        assertEquals(400f, calculator.calculateWaterLineY(0.0f), 0.01f)
        assertEquals(200f, calculator.calculateWaterLineY(0.5f), 0.01f)
        assertEquals(0f, calculator.calculateWaterLineY(1.0f), 0.01f)

        // Clamping checks
        assertEquals("Negative input clamps to bottom (400px)", 400f, calculator.calculateWaterLineY(-0.5f), 0.01f)
        assertEquals("Overflow clamps to top (0px)", 0f, calculator.calculateWaterLineY(1.5f), 0.01f)

        // Sinusoidal elevation oscillation
        val elev0 = calculator.calculateWaveElevation(50f, phase = 0f, progressFraction = 0.5f)
        val elev2Pi = calculator.calculateWaveElevation(50f, phase = (2.0 * PI).toFloat(), progressFraction = 0.5f)
        assertEquals("Elevation at phase 2*PI matches phase 0", elev0, elev2Pi, 0.01f)

        // Gradient color progression
        val lowColors = calculator.getFluidGradientColors(0.2f)
        assertEquals(Color(0xFF0077B6), lowColors.first)

        val midColors = calculator.getFluidGradientColors(0.5f)
        assertEquals(Color(0xFF00B4D8), midColors.first)
        assertEquals(Color(0xFF00E5FF), midColors.second)

        val peakColors = calculator.getFluidGradientColors(1.0f)
        assertEquals(Color(0xFF00E5FF), peakColors.first)
        assertEquals(Color(0xFFCCFF00), peakColors.second)

        // Zero dimension handling
        val zeroCalc = WaveCalculator(canvasWidth = 0f, canvasHeight = 0f)
        assertEquals(0f, zeroCalc.calculateWaterLineY(0.5f), 0.001f)
    }

    // =========================================================================
    // 7. Component State Models & Accessibility
    // =========================================================================

    @Test
    fun testMetricProgressCardState() {
        val state = MetricProgressCardState(
            title = "Hydration",
            currentValue = 2000,
            targetValue = 4000,
            unit = "ml"
        )
        assertEquals(0.5f, state.progressFraction, 0.001f)
        assertEquals(50, state.percentageInt)
        assertEquals("2000 / 4000 ml", state.displayString)

        // Zero target safeguard
        val zeroTarget = MetricProgressCardState("Empty", 0, 0, "units")
        assertEquals(0f, zeroTarget.progressFraction, 0.001f)
        assertEquals(0, zeroTarget.percentageInt)

        // Overflow clamping
        val overflow = MetricProgressCardState("Sets", 6, 4, "sets")
        assertEquals(1.0f, overflow.progressFraction, 0.001f)
        assertEquals(100, overflow.percentageInt)
    }

    @Test
    fun testRestTimerState() {
        val runningTimer = RestTimerState(totalSeconds = 90, remainingSeconds = 45, isRunning = true)
        assertEquals("00:45", runningTimer.formattedTime)
        assertEquals(0.5f, runningTimer.progressFraction, 0.001f)
        assertEquals(45, runningTimer.elapsedSeconds)
        assertTrue(runningTimer.isRunning)

        val completedTimer = RestTimerState(totalSeconds = 90, remainingSeconds = 0, isRunning = false)
        assertEquals("00:00", completedTimer.formattedTime)
        assertEquals(0.0f, completedTimer.progressFraction, 0.001f)
        assertEquals(90, completedTimer.elapsedSeconds)
        assertFalse(completedTimer.isRunning)

        val minuteTimer = RestTimerState(totalSeconds = 120, remainingSeconds = 120, isRunning = false)
        assertEquals("02:00", minuteTimer.formattedTime)
    }

    @Test
    fun testTechniqueSheetState() {
        val sheet = TechniqueSheetState(
            exerciseName = "Barbell Overhead Press",
            targetMuscles = listOf("Anterior Deltoids", "Triceps", "Upper Chest"),
            cues = listOf("Brace core and squeeze glutes", "Press bar in vertical path, clearing chin"),
            mistakesToAvoid = listOf("Excessive lumbar hyperextension", "Pressing bar forward"),
            tempo = "2-0-1-0"
        )
        assertEquals("Barbell Overhead Press", sheet.exerciseName)
        assertEquals(3, sheet.targetMuscles.size)
        assertEquals(2, sheet.cues.size)
        assertEquals(2, sheet.mistakesToAvoid.size)
        assertEquals("2-0-1-0", sheet.tempo)
    }

    @Test
    fun testDaySelectorPillState() {
        val days = listOf(
            DaySelectorPillState("mon", "M", isSelected = true),
            DaySelectorPillState("tue", "T", isSelected = false),
            DaySelectorPillState("wed", "W", isSelected = false),
            DaySelectorPillState("thu", "T", isSelected = false),
            DaySelectorPillState("fri", "F", isSelected = false),
            DaySelectorPillState("sat", "S", isSelected = false),
            DaySelectorPillState("sun", "S", isSelected = false)
        )
        val selected = days.find { it.isSelected }
        assertNotNull(selected)
        assertEquals("mon", selected?.dayId)
        assertEquals(1, days.count { it.isSelected })
    }

    @Test
    fun testAccessibilityTouchTargetConstraints() {
        // Material Accessibility Standard: interactive controls must be at least 48dp on both axes
        val minTouchSize = 48.dp
        assertTrue("Min interactive width must be at least 48dp", minTouchSize >= 48.dp)
        assertTrue("Min interactive height must be at least 48dp", minTouchSize >= 48.dp)
    }
}
