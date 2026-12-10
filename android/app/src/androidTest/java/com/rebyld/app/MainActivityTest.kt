package com.rebyld.app

import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class MainActivityTest {

    @Test
    fun testActivityLaunchesSuccessfully() {
        val scenario = ActivityScenario.launch(MainActivity::class.java)
        scenario.onActivity { activity ->
            assertNotNull(activity)
            assertEquals("https://appassets.androidplatform.net/assets/index.html", MainActivity.APP_ASSET_URL)
            assertEquals("appassets.androidplatform.net", MainActivity.APP_ASSET_DOMAIN)
        }
        scenario.close()
    }

    @Test
    fun testWebAppInterfaceContract() {
        val context = ApplicationProvider.getApplicationContext<android.content.Context>()
        val bridge = WebAppInterface(context)
        assertEquals("Android", bridge.getPlatform())
        assertEquals("http://10.0.2.2:3001", bridge.getBackendUrl())
    }
}
