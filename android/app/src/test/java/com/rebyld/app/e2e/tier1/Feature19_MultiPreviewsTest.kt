package com.rebyld.app.e2e.tier1

import com.rebyld.app.ui.previews.FitnessPreviewData
import com.rebyld.app.ui.previews.HydrationUiStatePreviewParameterProvider
import com.rebyld.app.ui.previews.NutritionUiStatePreviewParameterProvider
import com.rebyld.app.ui.previews.ProfileUiStatePreviewParameterProvider
import com.rebyld.app.ui.previews.WorkoutUiStatePreviewParameterProvider
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Tier 1 - Feature 19: Compose MultiPreviews & Mock Providers Test
 * Requirement: ORIGINAL_REQUEST §R3; PROJECT.md §Feature 19; TEST_INFRA.md §Feature 19
 */
class Feature19_MultiPreviewsTest {

    @Test
    fun testT1_F19_01_PreviewLightDarkAnnotation() {
        val previewLightDarkAnnotation = Class.forName("androidx.compose.ui.tooling.preview.PreviewLightDark")
        assertNotNull("PreviewLightDark annotation must be available", previewLightDarkAnnotation)
        assertTrue(previewLightDarkAnnotation.isAnnotation)

        val customThemePreviews = Class.forName("com.rebyld.app.ui.previews.ThemePreviews")
        assertNotNull("ThemePreviews annotation must be available", customThemePreviews)
        assertTrue(customThemePreviews.isAnnotation)
    }

    @Test
    fun testT1_F19_02_WorkoutPreviewParameterProvider() {
        val providerClass = Class.forName("androidx.compose.ui.tooling.preview.PreviewParameterProvider")
        assertNotNull(providerClass)
        val provider = WorkoutUiStatePreviewParameterProvider()
        val values = provider.values.toList()
        assertEquals(2, values.size)
        assertNotNull(values[0].dayPlan)
    }

    @Test
    fun testT1_F19_03_NutritionPreviewParameterProvider() {
        val providerClass = Class.forName("androidx.compose.ui.tooling.preview.PreviewParameterProvider")
        assertNotNull(providerClass)
        val provider = NutritionUiStatePreviewParameterProvider()
        val values = provider.values.toList()
        assertEquals(2, values.size)
        assertTrue(values[0].meals.isNotEmpty())
    }

    @Test
    fun testT1_F19_04_HydrationPreviewParameterProvider() {
        val providerClass = Class.forName("androidx.compose.ui.tooling.preview.PreviewParameterProvider")
        assertNotNull(providerClass)
        val provider = HydrationUiStatePreviewParameterProvider()
        val values = provider.values.toList()
        assertEquals(2, values.size)
        assertEquals(8, values[0].totalSlotsCount)
    }

    @Test
    fun testT1_F19_05_ProfilePreviewParameterProvider() {
        val providerClass = Class.forName("androidx.compose.ui.tooling.preview.PreviewParameterProvider")
        assertNotNull(providerClass)
        val provider = ProfileUiStatePreviewParameterProvider()
        val values = provider.values.toList()
        assertEquals(2, values.size)
        assertNotNull(values[0].profile)
    }
}
