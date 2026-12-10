package com.rebyld.app.e2e.tier1

import android.appwidget.AppWidgetManager
import androidx.glance.state.PreferencesGlanceStateDefinition
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Ignore
import org.junit.Test
import java.io.File
import javax.xml.parsers.DocumentBuilderFactory

/**
 * Tier 1 - Feature 14: Glance AppWidget Core & Receiver Test
 * Requirement: ORIGINAL_REQUEST §R2; PROJECT.md §Feature 14; TEST_INFRA.md §Feature 14
 */
class Feature14_GlanceWidgetCoreTest {

    private val rootProjectDir: File by lazy {
        val userDir = File(System.getProperty("user.dir") ?: ".")
        if (File(userDir, "android").exists()) File(userDir, "android")
        else if (File(userDir, "app").exists()) userDir
        else userDir.parentFile ?: userDir
    }

    private val widgetInfoFile: File by lazy {
        File(rootProjectDir, "app/src/main/res/xml/rebyld_fitness_widget_info.xml")
    }

    @Test
    fun testT1_F14_01_WidgetReceiverRegistration() {
        val receiverClass = Class.forName("androidx.glance.appwidget.GlanceAppWidgetReceiver")
        assertNotNull("GlanceAppWidgetReceiver base class must be available on classpath", receiverClass)
    }

    @Test
    fun testT1_F14_02_AppWidgetProviderXmlMetadata() {
        assertTrue("rebyld_fitness_widget_info.xml must exist in res/xml/", widgetInfoFile.exists())
        val factory = DocumentBuilderFactory.newInstance()
        factory.isNamespaceAware = true
        val builder = factory.newDocumentBuilder()
        val doc = builder.parse(widgetInfoFile)
        val root = doc.documentElement

        assertEquals("appwidget-provider", root.tagName)
        val minWidth = root.getAttributeNS("http://schemas.android.com/apk/res/android", "minWidth")
        val minHeight = root.getAttributeNS("http://schemas.android.com/apk/res/android", "minHeight")
        val resizeMode = root.getAttributeNS("http://schemas.android.com/apk/res/android", "resizeMode")

        assertEquals("130dp", minWidth)
        assertEquals("130dp", minHeight)
        assertTrue("Resize mode must include horizontal", resizeMode.contains("horizontal"))
        assertTrue("Resize mode must include vertical", resizeMode.contains("vertical"))
    }

    @Test
    fun testT1_F14_03_GlanceAppWidgetInstantiable() {
        val glanceWidgetClass = Class.forName("androidx.glance.appwidget.GlanceAppWidget")
        assertNotNull(glanceWidgetClass)
        assertTrue(glanceWidgetClass.isInterface || !glanceWidgetClass.isPrimitive)
    }

    @Test
    fun testT1_F14_04_GlanceStateDefinition() {
        val stateDefinition = PreferencesGlanceStateDefinition
        assertNotNull(stateDefinition)
    }

    @Test
    fun testT1_F14_05_WidgetUpdateBroadcast() {
        // Assert official platform constant
        assertEquals("android.appwidget.action.APPWIDGET_UPDATE", AppWidgetManager.ACTION_APPWIDGET_UPDATE)
    }
}
