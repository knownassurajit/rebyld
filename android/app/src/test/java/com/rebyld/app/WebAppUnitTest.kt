package com.rebyld.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.net.URI

class WebAppUnitTest {

    @Test
    fun testAssetUrlConfiguration() {
        assertEquals("https://appassets.androidplatform.net/assets/index.html", MainActivity.APP_ASSET_URL)
        assertEquals("appassets.androidplatform.net", MainActivity.APP_ASSET_DOMAIN)
    }

    @Test
    fun testAssetUrlIsValidUri() {
        val uri = URI.create(MainActivity.APP_ASSET_URL)
        assertEquals("https", uri.scheme)
        assertEquals("appassets.androidplatform.net", uri.host)
        assertEquals("/assets/index.html", uri.path)
    }

    @Test
    fun testDomainMatching() {
        val testUrl = "https://appassets.androidplatform.net/assets/style.css"
        val uri = URI.create(testUrl)
        assertTrue(uri.host == MainActivity.APP_ASSET_DOMAIN)
    }

    @Test
    fun testEmulatorBackendUrlIsValidUri() {
        val backendUrl = "http://10.0.2.2:3001"
        val uri = URI.create(backendUrl)
        assertEquals("http", uri.scheme)
        assertEquals("10.0.2.2", uri.host)
        assertEquals(3001, uri.port)
    }
}
