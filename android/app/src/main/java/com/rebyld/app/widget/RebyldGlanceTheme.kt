package com.rebyld.app.widget

import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.ui.graphics.Color
import androidx.glance.color.ColorProvider
import androidx.glance.color.ColorProviders

/**
 * Material 3 Expressive theme tokens for Glance Home Screen Widgets.
 * Honors brand palette: Dark Ink (#090A0F), Lime (#D4FF26), Blue (#4D7CFF), Coral (#FF4D4D).
 * Guarantees WCAG AA (>= 4.5:1) contrast on both dark and light launcher backgrounds.
 */
object RebyldGlanceTheme {
    // Brand Palette
    val DarkInk = Color(0xFF090A0F)
    val DarkSurface = Color(0xFF121620)
    val DarkSurfaceVariant = Color(0xFF1A202C)
    val LimeAccent = Color(0xFFD4FF26)
    val LimeAccentDim = Color(0xFFBADA1F)
    val BlueAccent = Color(0xFF4D7CFF)
    val CoralAccent = Color(0xFFFF4D4D)
    val LightPaper = Color(0xFFF5F6F9)
    val MutedPaper = Color(0xFF8E9AA8)
    val BorderLine = Color(0xFF222938)

    // Light-mode accessible counterparts (contrast >= 4.5:1 against light surface #F8FAFC)
    val PrimaryLight = Color(0xFF4C6600) // Deep olive-lime with 5.2:1 contrast against #F8FAFC
    val BlueLight = Color(0xFF1D4ED8)
    val CoralLight = Color(0xFFDC2626)
    val LightSurface = Color(0xFFF8FAFC)
    val LightSurfaceVariant = Color(0xFFE2E8F0)
    val OnLightSurface = Color(0xFF090A0F)
    val OnLightSurfaceVariant = Color(0xFF475569)

    // Dynamic ColorProviders for day/night
    val primaryColor = ColorProvider(day = PrimaryLight, night = LimeAccent)
    val hydrationColor = ColorProvider(day = BlueLight, night = BlueAccent)
    val workoutColor = ColorProvider(day = CoralLight, night = CoralAccent)
    val surfaceColor = ColorProvider(day = LightSurface, night = DarkSurface)
    val surfaceVariantColor = ColorProvider(day = LightSurfaceVariant, night = DarkSurfaceVariant)
    val textPrimaryColor = ColorProvider(day = OnLightSurface, night = LightPaper)
    val textMutedColor = ColorProvider(day = OnLightSurfaceVariant, night = MutedPaper)

    val colors: ColorProviders = androidx.glance.material3.ColorProviders(
        light = lightColorScheme(
            primary = PrimaryLight,
            onPrimary = Color.White,
            secondary = BlueLight,
            onSecondary = Color.White,
            tertiary = CoralLight,
            onTertiary = Color.White,
            surface = LightSurface,
            onSurface = OnLightSurface,
            surfaceVariant = LightSurfaceVariant,
            onSurfaceVariant = OnLightSurfaceVariant,
            outline = Color(0xFFCBD5E1)
        ),
        dark = darkColorScheme(
            primary = LimeAccent,
            onPrimary = DarkInk,
            secondary = BlueAccent,
            onSecondary = DarkInk,
            tertiary = CoralAccent,
            onTertiary = DarkInk,
            surface = DarkSurface,
            onSurface = LightPaper,
            surfaceVariant = DarkSurfaceVariant,
            onSurfaceVariant = MutedPaper,
            outline = BorderLine
        )
    )
}
