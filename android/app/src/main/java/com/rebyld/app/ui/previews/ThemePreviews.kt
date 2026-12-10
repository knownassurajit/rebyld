package com.rebyld.app.ui.previews

import android.content.res.Configuration
import androidx.compose.ui.tooling.preview.Devices
import androidx.compose.ui.tooling.preview.Preview

/**
 * MultiPreview annotation generating both Dark and Light theme previews
 * for Rebyld Expressive composables.
 */
@Retention(AnnotationRetention.BINARY)
@Target(AnnotationTarget.ANNOTATION_CLASS, AnnotationTarget.FUNCTION)
@Preview(
    name = "Dark Theme",
    group = "Themes",
    uiMode = Configuration.UI_MODE_NIGHT_YES,
    showBackground = true,
    backgroundColor = 0xFF121212
)
@Preview(
    name = "Light Theme",
    group = "Themes",
    uiMode = Configuration.UI_MODE_NIGHT_NO,
    showBackground = true,
    backgroundColor = 0xFFFBFDF8
)
annotation class PreviewLightDark

/**
 * MultiPreview annotation representing multiple screen dimensions:
 * Standard Phone, Foldable Inner Display, and 10-inch Tablet.
 */
@Retention(AnnotationRetention.BINARY)
@Target(AnnotationTarget.ANNOTATION_CLASS, AnnotationTarget.FUNCTION)
@Preview(
    name = "Phone - Compact Portrait",
    group = "Devices",
    device = Devices.PHONE,
    showSystemUi = true
)
@Preview(
    name = "Foldable - Unfolded Inner Display",
    group = "Devices",
    device = Devices.FOLDABLE,
    showSystemUi = true
)
@Preview(
    name = "Tablet - Large Landscape",
    group = "Devices",
    device = Devices.TABLET,
    showSystemUi = true
)
annotation class PreviewScreenSizes

/**
 * Primary Rebyld MultiPreview annotation combining athletic dark-first theme
 * and light theme rendering with full surface container contrast.
 */
@Retention(AnnotationRetention.BINARY)
@Target(AnnotationTarget.ANNOTATION_CLASS, AnnotationTarget.FUNCTION)
@Preview(
    name = "Expressive Dark (Default)",
    group = "Rebyld Themes",
    uiMode = Configuration.UI_MODE_NIGHT_YES,
    showBackground = true,
    backgroundColor = 0xFF121212
)
@Preview(
    name = "Expressive Light",
    group = "Rebyld Themes",
    uiMode = Configuration.UI_MODE_NIGHT_NO,
    showBackground = true,
    backgroundColor = 0xFFFBFDF8
)
annotation class ThemePreviews
