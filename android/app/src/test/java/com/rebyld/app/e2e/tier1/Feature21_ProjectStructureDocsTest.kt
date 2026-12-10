package com.rebyld.app.e2e.tier1

import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Ignore
import org.junit.Test
import java.io.File

/**
 * Tier 1 - Feature 21: Modular Reorganization & Documentation Test
 * Requirement: ORIGINAL_REQUEST §R4; PROJECT.md §Feature 21; TEST_INFRA.md §Feature 21
 */
class Feature21_ProjectStructureDocsTest {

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
    fun testT1_F21_01_DataPackageStructure() {
        val modelDir = File(rootProjectDir, "app/src/main/java/com/rebyld/app/data/model")
        val repoDir = File(rootProjectDir, "app/src/main/java/com/rebyld/app/data/repository")
        val remoteDir = File(rootProjectDir, "app/src/main/java/com/rebyld/app/data/remote")

        assertTrue("data/model directory must exist", modelDir.exists() && modelDir.isDirectory)
        assertTrue("data/repository directory must exist", repoDir.exists() && repoDir.isDirectory)
        assertTrue("data/remote directory must exist", remoteDir.exists() && remoteDir.isDirectory)
    }

    @Test
    fun testT1_F21_02_UiPackageStructure() {
        val uiDir = File(rootProjectDir, "app/src/main/java/com/rebyld/app/ui")
        assertTrue("ui directory must exist in src/main/java/com/rebyld/app/", uiDir.exists() && uiDir.isDirectory)
    }

    @Test
    fun testT1_F21_03_WidgetPackageStructure() {
        val widgetDir = File(rootProjectDir, "app/src/main/java/com/rebyld/app/widget")
        assertTrue("widget directory must exist in src/main/java/com/rebyld/app/", widgetDir.exists() && widgetDir.isDirectory)
    }

    @Test
    fun testT1_F21_04_ReadmeBuildInstructions() {
        val readmeFile = File(rootProjectDir, "README.md")
        assertTrue("android/README.md must exist", readmeFile.exists())
        val readmeText = readmeFile.readText()
        assertTrue("README must document ./gradlew test or testDebugUnitTest", readmeText.contains("gradlew testDebugUnitTest") || readmeText.contains("./gradlew test"))
        assertTrue("README must document assembleDebug", readmeText.contains("assembleDebug"))
    }

    @Test
    fun testT1_F21_05_ReadmeArchitectureDiagram() {
        val readmeFile = File(rootProjectDir, "README.md")
        assertTrue("README.md must exist", readmeFile.exists())
        val readmeText = readmeFile.readText()
        assertTrue("README must contain architecture overview", readmeText.contains("Architecture Overview"))
    }
}
