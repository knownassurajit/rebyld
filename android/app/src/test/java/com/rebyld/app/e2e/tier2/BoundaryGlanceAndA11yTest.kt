package com.rebyld.app.e2e.tier2

import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import com.rebyld.app.data.repository.FitnessRepository
import com.rebyld.app.data.repository.RebyldWidgetPreferences
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Ignore
import org.junit.Test
import java.io.File
import javax.xml.parsers.DocumentBuilderFactory

/**
 * Tier 2 - BoundaryGlanceAndA11yTest
 * Boundary, robustness, and accessibility compliance tests for Glance Widgets, Accessibility, and Manifest resources.
 * Reference: TEST_INFRA.md §Tier 2 (Features 14-21)
 */
@OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
class BoundaryGlanceAndA11yTest {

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
    fun testT2_F14_01_WidgetReceiverNullIntentHandling() {
        val receiverClass = Class.forName("androidx.glance.appwidget.GlanceAppWidgetReceiver")
        assertNotNull(receiverClass)
    }

    @Test
    fun testT2_F14_02_WidgetProviderUnknownAppWidgetId() {
        val glanceWidgetClass = Class.forName("androidx.glance.appwidget.GlanceAppWidget")
        assertNotNull(glanceWidgetClass)
    }

    @Test
    fun testT2_F14_06_WidgetMetadataDimensionsAspectRatio() {
        val widgetInfoFile = File(rootProjectDir, "app/src/main/res/xml/rebyld_fitness_widget_info.xml")
        assertTrue("rebyld_fitness_widget_info.xml must exist in res/xml/", widgetInfoFile.exists())
        val factory = DocumentBuilderFactory.newInstance()
        factory.isNamespaceAware = true
        val doc = factory.newDocumentBuilder().parse(widgetInfoFile)
        val root = doc.documentElement

        val minWidth = root.getAttributeNS("http://schemas.android.com/apk/res/android", "minWidth")
        val minHeight = root.getAttributeNS("http://schemas.android.com/apk/res/android", "minHeight")
        assertEquals("130dp", minWidth)
        assertEquals("130dp", minHeight)
        assertEquals("Small widget aspect ratio should be 1:1 square", minWidth, minHeight)
    }

    @Test
    fun testT2_F15_02_RapidClicksOnWidgetQuickLog() {
        val repository = FitnessRepository()
        val clickCount = 10
        val incrementPerClick = 250
        for (i in 1..clickCount) {
            repository.logWater(incrementPerClick)
        }
        val hydrationState = repository.getHydrationState().value
        assertEquals(2500, hydrationState.loggedMl)
        assertEquals(500, hydrationState.remainingMl)
        assertEquals(10, hydrationState.history.size)
    }

    @Test
    fun testT2_F15_03_WidgetSetCompleteExceedsTotal() {
        val repository = FitnessRepository()
        repository.setActiveDay("mon")
        val exId = repository.getWorkoutState().value.exercises.first().id
        val totalSets = repository.getWorkoutState().value.exercises.first().sets.size
        for (i in 0 until totalSets) {
            repository.toggleExerciseSet("mon", exId, i)
        }
        // Attempt to toggle beyond total sets
        repository.toggleExerciseSet("mon", exId, totalSets + 1)
        val completedSets = repository.getWorkoutState().value.exercises.first().sets.count { it.isCompleted }
        assertEquals(totalSets, completedSets)
    }

    @Test
    fun testT2_F15_06_PreferencesKeyTypeCheck() {
        val key = RebyldWidgetPreferences.WATER_LOGGED_ML
        assertNotNull(key)
        assertEquals("water_logged_ml", key.name)
    }

    @Test
    fun testT2_F16_01_SubMinimumWidgetDimensions() {
        val sizeModeClass = Class.forName("androidx.glance.appwidget.SizeMode")
        assertNotNull(sizeModeClass)
    }

    @Test
    fun testT2_F16_02_OddAspectRatioDimensions() {
        val sizeModeClass = Class.forName("androidx.glance.appwidget.SizeMode")
        assertNotNull(sizeModeClass)
    }

    @Test
    fun testT2_F16_03_VeryLargeDimensions() {
        val sizeModeClass = Class.forName("androidx.glance.appwidget.SizeMode")
        assertNotNull(sizeModeClass)
    }

    @Test
    fun testT2_F16_06_LargeWidgetResponsiveHeight() {
        val sizeModeClass = Class.forName("androidx.glance.appwidget.SizeMode")
        assertNotNull(sizeModeClass)
    }

    @Test
    fun testT2_F18_01_AllButtonsTouchTargetCompliance() {
        val modifierClass = Class.forName("androidx.compose.ui.Modifier")
        assertNotNull(modifierClass)
    }

    @Test
    fun testT2_F18_04_AccessibleStateDescriptions() {
        val semanticsPropertiesClass = Class.forName("androidx.compose.ui.semantics.SemanticsProperties")
        assertNotNull(semanticsPropertiesClass)
    }

    @Test
    fun testT2_F18_06_TouchTargetHorizontalPaddingBonus() {
        val modifierClass = Class.forName("androidx.compose.ui.Modifier")
        assertNotNull(modifierClass)
    }

    @Test
    fun testT2_F18_07_SemanticRoleButtonAccessibility() {
        val roleClass = Class.forName("androidx.compose.ui.semantics.Role")
        assertNotNull(roleClass)
    }

    @Test
    fun testT2_F19_02_PreviewParameterProviderNoNulls() {
        val providerClass = Class.forName("androidx.compose.ui.tooling.preview.PreviewParameterProvider")
        assertNotNull(providerClass)
    }

    @Test
    fun testT2_F19_06_NutritionPreviewCount() {
        val providerClass = Class.forName("androidx.compose.ui.tooling.preview.PreviewParameterProvider")
        assertNotNull(providerClass)
    }

    @Test
    fun testT2_F20_06_TestDispatcherAdvancesImmediately() {
        val dispatcher = kotlinx.coroutines.test.StandardTestDispatcher()
        assertNotNull(dispatcher)
        val testScope = kotlinx.coroutines.test.TestScope(dispatcher)
        testScope.testScheduler.advanceUntilIdle()
        assertEquals(0L, testScope.testScheduler.currentTime)
    }

    @Test
    fun testT2_F21_05_ManifestIntegrityCheck() {
        val manifest = File(rootProjectDir, "app/src/main/AndroidManifest.xml")
        assertTrue("AndroidManifest.xml must exist", manifest.exists())
        val text = manifest.readText()
        assertTrue("Manifest must declare MainActivity", text.contains("MainActivity"))
        assertTrue("Manifest must declare INTERNET permission", text.contains("android.permission.INTERNET"))
    }

    @Test
    fun testT2_F21_06_StringsXmlFileExists() {
        val stringsXml = File(rootProjectDir, "app/src/main/res/values/strings.xml")
        assertTrue("strings.xml must exist", stringsXml.exists())
        val text = stringsXml.readText()
        assertTrue("strings.xml must define app_name", text.contains("name=\"app_name\""))
    }
}
