package com.rebyld.app.ui.theme

import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.SpringSpec
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Centralized physics specifications and spring configurations for Rebyld.
 * Implements Material 3 Expressive motion principles: low bouncy, medium bouncy,
 * no bouncy, fast/slow spatial specs, and enter/exit transition kinetics.
 */
object RebyldMotion {
    // Damping Ratios
    const val LowBouncyDamping = Spring.DampingRatioLowBouncy // 0.75f
    const val MediumBouncyDamping = Spring.DampingRatioMediumBouncy // 0.5f
    const val NoBouncyDamping = Spring.DampingRatioNoBouncy // 1.0f

    // Stiffness Constants
    const val StiffnessHigh = Spring.StiffnessHigh // 10000f
    const val StiffnessMedium = Spring.StiffnessMedium // 1500f
    const val StiffnessMediumLow = Spring.StiffnessMediumLow // 400f
    const val StiffnessLow = Spring.StiffnessLow // 200f

    // Durations (ms equivalents)
    const val FastSpatialDurationMs = 300 // 250..350ms window
    const val SlowSpatialDurationMs = 450 // 400..600ms window

    // Transition Constants
    const val DefaultSlideOffsetY = 100

    /**
     * Low-bounciness spring (dampingRatio = 0.75f, stiffness = Medium).
     * Ideal for card clicks, quick selections, and responsive badges.
     */
    fun <T> lowBouncy(
        stiffness: Float = StiffnessMedium,
        visibilityThreshold: T? = null
    ): SpringSpec<T> = spring(
        dampingRatio = LowBouncyDamping,
        stiffness = stiffness,
        visibilityThreshold = visibilityThreshold
    )

    /**
     * Medium-bounciness spring (dampingRatio = 0.5f, stiffness = Medium).
     * Ideal for celebratory triggers, completion badges, and playful interactions.
     */
    fun <T> mediumBouncy(
        stiffness: Float = StiffnessMedium,
        visibilityThreshold: T? = null
    ): SpringSpec<T> = spring(
        dampingRatio = MediumBouncyDamping,
        stiffness = stiffness,
        visibilityThreshold = visibilityThreshold
    )

    /**
     * Non-bouncy critically damped spring (dampingRatio = 1.0f, stiffness = MediumLow).
     * Ideal for progress meters, volume sliders, and layout bounds.
     */
    fun <T> noBouncy(
        stiffness: Float = StiffnessMediumLow,
        visibilityThreshold: T? = null
    ): SpringSpec<T> = spring(
        dampingRatio = NoBouncyDamping,
        stiffness = stiffness,
        visibilityThreshold = visibilityThreshold
    )

    /**
     * Fast spatial spec (250..350ms equivalent).
     */
    fun <T> fastSpatialSpec(visibilityThreshold: T? = null): SpringSpec<T> = spring(
        dampingRatio = NoBouncyDamping,
        stiffness = StiffnessMediumLow,
        visibilityThreshold = visibilityThreshold
    )

    /**
     * Slow spatial spec (400..600ms equivalent) for modal dialogs and bottom sheets.
     */
    fun <T> slowSpatialSpec(visibilityThreshold: T? = null): SpringSpec<T> = spring(
        dampingRatio = LowBouncyDamping,
        stiffness = StiffnessLow,
        visibilityThreshold = visibilityThreshold
    )

    /**
     * Fast effects spec for alpha and color shifts.
     */
    fun <T> fastEffectsSpec(visibilityThreshold: T? = null): SpringSpec<T> = spring(
        dampingRatio = NoBouncyDamping,
        stiffness = StiffnessMedium,
        visibilityThreshold = visibilityThreshold
    )

    /**
     * Slow effects spec for ambient color fades.
     */
    fun <T> slowEffectsSpec(visibilityThreshold: T? = null): SpringSpec<T> = spring(
        dampingRatio = LowBouncyDamping,
        stiffness = StiffnessMediumLow,
        visibilityThreshold = visibilityThreshold
    )

    /**
     * Standard enter transition combining directional vertical slide and alpha fade.
     */
    fun enterTransition(slideOffsetY: Int = DefaultSlideOffsetY): EnterTransition {
        return fadeIn(animationSpec = fastEffectsSpec()) +
                slideInVertically(
                    animationSpec = fastSpatialSpec(),
                    initialOffsetY = { slideOffsetY }
                )
    }

    /**
     * Standard exit transition combining directional vertical slide and alpha fade.
     */
    fun exitTransition(slideOffsetY: Int = DefaultSlideOffsetY): ExitTransition {
        return fadeOut(animationSpec = fastEffectsSpec()) +
                slideOutVertically(
                    animationSpec = fastSpatialSpec(),
                    targetOffsetY = { slideOffsetY }
                )
    }

    /**
     * Resolves animation duration according to system accessibility settings.
     */
    fun resolveDuration(animationsEnabled: Boolean, standardDurationMs: Int): Int {
        return if (!animationsEnabled) 0 else standardDurationMs
    }

    /**
     * Analytical underdamped spring position calculation:
     * x(t) = 1 - exp(-gamma * t) * (cos(omega_d * t) + (gamma / omega_d) * sin(omega_d * t))
     */
    fun calculateSpringPosition(t: Double, zeta: Double = 0.75, omega0: Double = 20.0): Double {
        if (t <= 0.0) return 0.0
        val gamma = zeta * omega0
        val radicand = 1.0 - zeta * zeta
        val omegaD = if (radicand > 0.0) omega0 * sqrt(radicand) else 0.0
        return if (omegaD > 0.0) {
            1.0 - exp(-gamma * t) * (cos(omegaD * t) + (gamma / omegaD) * sin(omegaD * t))
        } else {
            1.0 - exp(-gamma * t) * (1.0 + gamma * t)
        }
    }
}
