package com.rebyld.app.ui.theme

import androidx.compose.material3.ColorScheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.ui.graphics.Color
import kotlin.math.pow

/**
 * Material 3 Expressive Color Tokens for Rebyld.
 * Features an energetic athletic dark-first aesthetic with Neon Lime primary,
 * Electric Cyan secondary, and Energetic Coral tertiary accents.
 */
object ExpressivePaletteTokens {
    // Energetic Accents
    val NeonLime = Color(0xFFCCFF00) // Primary Accent
    val NeonLimeAlternate = Color(0xFFD4FF26)
    val ElectricCyan = Color(0xFF00E5FF) // Secondary Accent
    val ElectricCyanAlternate = Color(0xFF4DD0E1)
    val EnergeticCoral = Color(0xFFFF5252) // Tertiary Accent

    // Surface Container Hierarchy (Dark)
    val BaseCharcoal = Color(0xFF0D0F11)
    val SurfaceLowest = Color(0xFF0D0E11)
    val SurfaceLow = Color(0xFF13151A)
    val SurfaceContainer = Color(0xFF1B1E26)
    val SurfaceHigh = Color(0xFF232732)
    val SurfaceHighest = Color(0xFF2C313E)

    // Text & On-Colors (Dark)
    val TextPrimaryDark = Color(0xFFF1F3F9)
    val TextSecondaryDark = Color(0xFFA0A7B8)
    val TextOnLime = Color(0xFF0D1500)
    val TextTertiaryDark = Color(0xFF6B7280)

    // Structural Tokens
    val Outline = Color(0xFF222938)
    val OutlineVariant = Color(0xFF2C313E)

    // Light Mode Equivalents (WCAG AA compliant >= 4.5:1)
    val LightBackground = Color(0xFFF8F9FE)
    val LightSurface = Color(0xFFF8F9FE)
    val LightSurfaceContainer = Color(0xFFEBEDF4)
    val LightTextPrimary = Color(0xFF14171F)
    val LightTextSecondary = Color(0xFF43474E)
    val LightPrimaryForest = Color(0xFF3F6A00)
    val LightSecondaryTeal = Color(0xFF006874)
    val LightTertiaryCrimson = Color(0xFFB3262A)
}

// Top-level aliases for easy access
val NeonLime = ExpressivePaletteTokens.NeonLime
val ElectricCyan = ExpressivePaletteTokens.ElectricCyan
val EnergeticCoral = ExpressivePaletteTokens.EnergeticCoral
val SurfaceLowest = ExpressivePaletteTokens.SurfaceLowest
val SurfaceLow = ExpressivePaletteTokens.SurfaceLow
val SurfaceContainer = ExpressivePaletteTokens.SurfaceContainer
val SurfaceHigh = ExpressivePaletteTokens.SurfaceHigh
val SurfaceHighest = ExpressivePaletteTokens.SurfaceHighest
val TextPrimaryDark = ExpressivePaletteTokens.TextPrimaryDark
val TextSecondaryDark = ExpressivePaletteTokens.TextSecondaryDark
val TextOnLime = ExpressivePaletteTokens.TextOnLime
val BorderOutline = ExpressivePaletteTokens.Outline
val BaseCharcoal = ExpressivePaletteTokens.BaseCharcoal

/**
 * Standard W3C WCAG 2.1 relative luminance calculation.
 */
fun calculateLuminance(color: Color): Double {
    fun linearize(channel: Float): Double {
        return if (channel <= 0.04045f) {
            channel / 12.92
        } else {
            ((channel + 0.055f) / 1.055f).toDouble().pow(2.4)
        }
    }
    val r = linearize(color.red)
    val g = linearize(color.green)
    val b = linearize(color.blue)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/**
 * Standard W3C WCAG 2.1 contrast ratio calculation: (L1 + 0.05) / (L2 + 0.05).
 */
fun calculateContrastRatio(foreground: Color, background: Color): Double {
    val l1 = calculateLuminance(foreground)
    val l2 = calculateLuminance(background)
    val lighter = maxOf(l1, l2)
    val darker = minOf(l1, l2)
    return (lighter + 0.05) / (darker + 0.05)
}

/**
 * Dark color scheme adhering to Rebyld's athletic aesthetic and Material 3 Expressive spec.
 */
val DarkColorScheme: ColorScheme = darkColorScheme(
    primary = ExpressivePaletteTokens.NeonLime,
    onPrimary = ExpressivePaletteTokens.TextOnLime,
    primaryContainer = Color(0xFF233500),
    onPrimaryContainer = Color(0xFFE2FFA4),
    secondary = ExpressivePaletteTokens.ElectricCyan,
    onSecondary = Color(0xFF00363D),
    secondaryContainer = Color(0xFF004F58),
    onSecondaryContainer = Color(0xFF97F0FF),
    tertiary = ExpressivePaletteTokens.EnergeticCoral,
    onTertiary = Color(0xFF410005),
    tertiaryContainer = Color(0xFF920013),
    onTertiaryContainer = Color(0xFFFFDAD8),
    background = ExpressivePaletteTokens.SurfaceLowest,
    onBackground = ExpressivePaletteTokens.TextPrimaryDark,
    surface = ExpressivePaletteTokens.SurfaceLowest,
    onSurface = ExpressivePaletteTokens.TextPrimaryDark,
    surfaceVariant = ExpressivePaletteTokens.SurfaceContainer,
    onSurfaceVariant = ExpressivePaletteTokens.TextSecondaryDark,
    surfaceContainerLowest = ExpressivePaletteTokens.SurfaceLowest,
    surfaceContainerLow = ExpressivePaletteTokens.SurfaceLow,
    surfaceContainer = ExpressivePaletteTokens.SurfaceContainer,
    surfaceContainerHigh = ExpressivePaletteTokens.SurfaceHigh,
    surfaceContainerHighest = ExpressivePaletteTokens.SurfaceHighest,
    outline = ExpressivePaletteTokens.Outline,
    outlineVariant = ExpressivePaletteTokens.OutlineVariant,
    error = Color(0xFFFFB4AB),
    onError = Color(0xFF690005),
    errorContainer = Color(0xFF93000A),
    onErrorContainer = Color(0xFFFFDAD6)
)

/**
 * Light color scheme configured to guarantee WCAG AA >= 4.5:1 contrast ratios.
 */
val LightColorScheme: ColorScheme = lightColorScheme(
    primary = ExpressivePaletteTokens.LightPrimaryForest,
    onPrimary = Color.White,
    primaryContainer = Color(0xFFBDFF5B),
    onPrimaryContainer = Color(0xFF102000),
    secondary = ExpressivePaletteTokens.LightSecondaryTeal,
    onSecondary = Color.White,
    secondaryContainer = Color(0xFF97F0FF),
    onSecondaryContainer = Color(0xFF001F24),
    tertiary = ExpressivePaletteTokens.LightTertiaryCrimson,
    onTertiary = Color.White,
    tertiaryContainer = Color(0xFFFFDAD8),
    onTertiaryContainer = Color(0xFF410005),
    background = ExpressivePaletteTokens.LightBackground,
    onBackground = ExpressivePaletteTokens.LightTextPrimary,
    surface = ExpressivePaletteTokens.LightSurface,
    onSurface = ExpressivePaletteTokens.LightTextPrimary,
    surfaceVariant = Color(0xFFE2E4EB),
    onSurfaceVariant = ExpressivePaletteTokens.LightTextSecondary,
    surfaceContainerLowest = Color.White,
    surfaceContainerLow = Color(0xFFF2F4FA),
    surfaceContainer = ExpressivePaletteTokens.LightSurfaceContainer,
    surfaceContainerHigh = Color(0xFFE5E7EE),
    surfaceContainerHighest = Color(0xFFDFE1E8),
    outline = Color(0xFF74777F),
    outlineVariant = Color(0xFFC4C6D0),
    error = Color(0xFFBA1A1A),
    onError = Color.White,
    errorContainer = Color(0xFFFFDAD6),
    onErrorContainer = Color(0xFF410002)
)
