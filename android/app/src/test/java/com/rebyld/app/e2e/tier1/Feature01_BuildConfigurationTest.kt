package com.rebyld.app.e2e.tier1

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/**
 * Tier 1 - Feature 01: Gradle Compose & Glance Configuration Test
 * Requirement: ORIGINAL_REQUEST §R1, §R2; PROJECT.md §Feature 1; TEST_INFRA.md §Feature 1
 */
class Feature01_BuildConfigurationTest {

    private val rootProjectDir: File by lazy {
        // Resolve project root from current working directory or test execution directory
        val userDir = File(System.getProperty("user.dir") ?: ".")
        if (File(userDir, "android").exists()) {
            File(userDir, "android")
        } else if (File(userDir, "app").exists()) {
            userDir
        } else {
            userDir.parentFile ?: userDir
        }
    }

    private val buildGradleFile: File by lazy {
        File(rootProjectDir, "app/build.gradle.kts")
    }

    private val libsTomlFile: File by lazy {
        File(rootProjectDir, "gradle/libs.versions.toml")
    }

    @Test
    fun testT1_F01_01_CompileSdkVersion() {
        assertTrue("build.gradle.kts must exist", buildGradleFile.exists())
        val content = buildGradleFile.readText()
        assertTrue("compileSdk must be configured >= 35", content.contains("compileSdk = 36") || content.contains("compileSdk = 35"))
        assertTrue("minSdk must be configured >= 26", content.contains("minSdk = 26"))
        assertTrue("targetSdk must be configured >= 35", content.contains("targetSdk = 35") || content.contains("targetSdk = 36"))
    }

    @Test
    fun testT1_F01_02_ComposeFeatureEnabled() {
        assertTrue("build.gradle.kts must exist", buildGradleFile.exists())
        val content = buildGradleFile.readText()
        assertTrue("Compose build feature must be enabled", content.contains("compose = true"))
        assertTrue("Compose compiler plugin must be applied", content.contains("alias(libs.plugins.compose.compiler)"))
    }

    @Test
    fun testT1_F01_03_ComposeBomResolution() {
        assertTrue("libs.versions.toml must exist", libsTomlFile.exists())
        val tomlContent = libsTomlFile.readText()
        assertTrue("Compose BOM version must be 2026.03.01", tomlContent.contains("androidxComposeBom = \"2026.03.01\""))
        assertTrue("Compose BOM library must be declared", tomlContent.contains("androidx-compose-bom"))

        // Verify Compose UI classes can be loaded on runtime classpath
        val composeUiClass = Class.forName("androidx.compose.ui.Modifier")
        assertNotNull("Compose UI Modifier must be on classpath", composeUiClass)
    }

    @Test
    fun testT1_F01_04_GlanceDependencyPresent() {
        assertTrue("libs.versions.toml must exist", libsTomlFile.exists())
        val tomlContent = libsTomlFile.readText()
        assertTrue("Glance version must be 1.1.1", tomlContent.contains("glance = \"1.1.1\""))

        // Verify Glance classes can be loaded on runtime classpath
        val glanceWidgetClass = Class.forName("androidx.glance.appwidget.GlanceAppWidget")
        assertNotNull("GlanceAppWidget class must be on classpath", glanceWidgetClass)
    }

    @Test
    fun testT1_F01_05_DataStoreDependencyPresent() {
        assertTrue("libs.versions.toml must exist", libsTomlFile.exists())
        val tomlContent = libsTomlFile.readText()
        assertTrue("DataStore version must be 1.1.2", tomlContent.contains("dataStore = \"1.1.2\""))

        // Verify DataStore Preferences classes can be loaded on runtime classpath
        val dataStoreClass = Class.forName("androidx.datastore.preferences.core.Preferences")
        assertNotNull("DataStore Preferences must be on classpath", dataStoreClass)
    }
}
