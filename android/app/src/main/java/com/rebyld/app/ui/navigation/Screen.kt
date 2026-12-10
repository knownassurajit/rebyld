package com.rebyld.app.ui.navigation

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.FitnessCenter
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Restaurant
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.WaterDrop
import androidx.compose.ui.graphics.vector.ImageVector

/**
 * Top-level destination routes for Rebyld.
 */
sealed class Screen(
    val route: String,
    val title: String,
    val icon: ImageVector
) {
    data object Workout : Screen(ROUTE_WORKOUT, "Workout", Icons.Default.FitnessCenter)
    data object Nutrition : Screen(ROUTE_NUTRITION, "Nutrition", Icons.Default.Restaurant)
    data object Hydration : Screen(ROUTE_HYDRATION, "Hydration", Icons.Default.WaterDrop)
    data object Profile : Screen(ROUTE_PROFILE, "Profile", Icons.Default.Person)
    data object Settings : Screen(ROUTE_SETTINGS, "Settings", Icons.Default.Settings)

    companion object {
        const val ROUTE_WORKOUT = "workout"
        const val ROUTE_NUTRITION = "nutrition"
        const val ROUTE_HYDRATION = "hydration"
        const val ROUTE_PROFILE = "profile"
        const val ROUTE_SETTINGS = "settings"

        val items: List<Screen> by lazy {
            listOf(Workout, Nutrition, Hydration, Profile, Settings)
        }

        // Alias for PersonalizationScreen
        val Personalization: Screen
            get() = Profile

        fun fromRoute(route: String?): Screen = when (route) {
            ROUTE_WORKOUT -> Workout
            ROUTE_NUTRITION -> Nutrition
            ROUTE_HYDRATION -> Hydration
            ROUTE_PROFILE, "personalization" -> Profile
            ROUTE_SETTINGS -> Settings
            else -> Workout
        }
    }
}
