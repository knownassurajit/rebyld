package com.rebyld.app.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.rebyld.app.ui.previews.ThemePreviews
import com.rebyld.app.ui.theme.RebyldMotion
import com.rebyld.app.ui.theme.RebyldTheme
import kotlin.math.PI
import kotlin.math.sin

/**
 * Mathematical model for canvas wave water-level and sinusoidal harmonics.
 * Guarantees safe boundary handling for zero dimensions and clamped goal overflow.
 */
class WaveCalculator(
    val canvasWidth: Float = 300f,
    val canvasHeight: Float = 400f,
    val amplitude: Float = 12f,
    val waveLength: Float = 200f
) {
    fun calculateWaterLineY(progressFraction: Float): Float {
        if (canvasHeight <= 0f) return 0f
        val clampedFraction = progressFraction.coerceIn(0f, 1f)
        // Canvas Y=0 is top, Y=canvasHeight is bottom
        return canvasHeight * (1f - clampedFraction)
    }

    fun calculateWaveElevation(x: Float, phase: Float, progressFraction: Float): Float {
        val baseY = calculateWaterLineY(progressFraction)
        val sinusoidal = amplitude * sin(2.0 * PI * (x / waveLength) + phase).toFloat()
        return baseY + sinusoidal
    }

    fun getFluidGradientColors(progressFraction: Float): Pair<Color, Color> {
        return when {
            progressFraction < 0.33f -> Pair(Color(0xFF0077B6), Color(0xFF00B4D8)) // Deep Blue / Aqua
            progressFraction < 0.85f -> Pair(Color(0xFF00B4D8), Color(0xFF00E5FF)) // Aqua / Electric Cyan
            else -> Pair(Color(0xFF00E5FF), Color(0xFFCCFF00)) // Electric Cyan to Neon Lime Peak
        }
    }
}

/**
 * Dynamic fluid wave tank drawing continuous sinusoidal wave paths
 * driven by spring physics on hydration volume updates.
 */
@Composable
fun WaterWaveCanvas(
    progressFraction: Float,
    modifier: Modifier = Modifier,
    amplitude: Float = 12f,
    waveLength: Float = 200f,
    animated: Boolean = true,
    contentDescriptionText: String? = null
) {
    val animatedProgress by animateFloatAsState(
        targetValue = progressFraction.coerceIn(0f, 1f),
        animationSpec = RebyldMotion.lowBouncy(),
        label = "waterVolumeSpring"
    )

    val infiniteTransition = rememberInfiniteTransition(label = "waveOscillation")
    val phase by if (animated) {
        infiniteTransition.animateFloat(
            initialValue = 0f,
            targetValue = (2.0 * PI).toFloat(),
            animationSpec = infiniteRepeatable(
                animation = tween(durationMillis = 2400, easing = LinearEasing)
            ),
            label = "wavePhase"
        )
    } else {
        androidx.compose.runtime.remember { androidx.compose.runtime.mutableFloatStateOf(0f) }
    }

    val description = contentDescriptionText
        ?: "Water tank at ${(progressFraction.coerceIn(0f, 1f) * 100).toInt()}% capacity"

    Canvas(
        modifier = modifier
            .semantics {
                contentDescription = description
                progressBarRangeInfo = ProgressBarRangeInfo(
                    current = progressFraction.coerceIn(0f, 1f),
                    range = 0f..1f
                )
            }
    ) {
        val width = size.width
        val height = size.height

        if (width <= 0f || height <= 0f) return@Canvas

        val effectiveCalculator = WaveCalculator(
            canvasWidth = width,
            canvasHeight = height,
            amplitude = amplitude.coerceIn(2f, height / 8f),
            waveLength = if (waveLength > 0f) waveLength else 200f
        )

        val (colorStart, colorEnd) = effectiveCalculator.getFluidGradientColors(animatedProgress)
        val path = Path()

        // Start from bottom left
        path.moveTo(0f, height)

        val startY = effectiveCalculator.calculateWaveElevation(0f, phase, animatedProgress)
        path.lineTo(0f, startY)

        val step = 8f
        var x = 0f
        while (x <= width) {
            val y = effectiveCalculator.calculateWaveElevation(x, phase, animatedProgress)
            path.lineTo(x, y)
            x += step
        }
        val endY = effectiveCalculator.calculateWaveElevation(width, phase, animatedProgress)
        path.lineTo(width, endY)

        // Close to bottom right and back to bottom left
        path.lineTo(width, height)
        path.close()

        drawPath(
            path = path,
            brush = Brush.verticalGradient(
                colors = listOf(colorStart, colorEnd),
                startY = 0f,
                endY = height
            )
        )
    }
}

@ThemePreviews
@Composable
private fun WaterWaveCanvasPreview() {
    RebyldTheme {
        Surface {
            Box(
                modifier = Modifier
                    .width(300.dp)
                    .height(200.dp)
            ) {
                WaterWaveCanvas(
                    progressFraction = 0.65f,
                    animated = false,
                    modifier = Modifier.fillMaxSize()
                )
            }
        }
    }
}
