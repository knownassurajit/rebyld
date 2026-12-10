package com.rebyld.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.compose.rememberNavController
import com.rebyld.app.ui.navigation.RebyldBottomNavigationBar
import com.rebyld.app.ui.navigation.RebyldNavHost
import com.rebyld.app.ui.theme.RebyldTheme
import com.rebyld.app.ui.viewmodel.FitnessViewModel

/**
 * Modern Jetpack Compose single-activity host for Rebyld application.
 */
class MainActivity : ComponentActivity() {

    private val viewModel: FitnessViewModel by viewModels()

    companion object {
        private const val TAG = "RebyldMainActivity"
        const val APP_ASSET_URL = "https://appassets.androidplatform.net/assets/index.html"
        const val APP_ASSET_DOMAIN = "appassets.androidplatform.net"
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)

        setContent {
            val settings by viewModel.settingsUiState.collectAsStateWithLifecycle()

            RebyldTheme(
                darkTheme = settings.isDarkMode,
                dynamicColor = settings.useDynamicColor
            ) {
                RebyldAppContent(viewModel = viewModel)
            }
        }
    }
}

/**
 * Root Composable scaffold hosting bottom navigation bar and animated NavHost.
 */
@Composable
fun RebyldAppContent(
    viewModel: FitnessViewModel,
    modifier: Modifier = Modifier
) {
    val navController = rememberNavController()

    Scaffold(
        modifier = modifier.fillMaxSize(),
        bottomBar = {
            RebyldBottomNavigationBar(navController = navController)
        }
    ) { innerPadding ->
        RebyldNavHost(
            navController = navController,
            viewModel = viewModel,
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        )
    }
}
