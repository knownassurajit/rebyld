package com.rebyld.app.ui.navigation

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import com.rebyld.app.ui.screens.HydrationScreenContainer
import com.rebyld.app.ui.screens.NutritionScreenContainer
import com.rebyld.app.ui.screens.PersonalizationScreenContainer
import com.rebyld.app.ui.screens.SettingsScreenContainer
import com.rebyld.app.ui.screens.WorkoutScreenContainer
import com.rebyld.app.ui.theme.RebyldMotion
import com.rebyld.app.ui.viewmodel.FitnessViewModel

/**
 * Animated NavHost managing transitions across the 5 primary Rebyld screens.
 */
@Composable
fun RebyldNavHost(
    navController: NavHostController,
    viewModel: FitnessViewModel,
    modifier: Modifier = Modifier,
    startDestination: String = Screen.Workout.route
) {
    NavHost(
        navController = navController,
        startDestination = startDestination,
        modifier = modifier,
        enterTransition = { RebyldMotion.enterTransition() },
        exitTransition = { RebyldMotion.exitTransition() },
        popEnterTransition = { RebyldMotion.enterTransition() },
        popExitTransition = { RebyldMotion.exitTransition() }
    ) {
        composable(Screen.Workout.route) {
            WorkoutScreenContainer(viewModel = viewModel)
        }
        composable(Screen.Nutrition.route) {
            NutritionScreenContainer(viewModel = viewModel)
        }
        composable(Screen.Hydration.route) {
            HydrationScreenContainer(viewModel = viewModel)
        }
        composable(Screen.Profile.route) {
            PersonalizationScreenContainer(viewModel = viewModel)
        }
        composable(Screen.Settings.route) {
            SettingsScreenContainer(viewModel = viewModel)
        }
    }
}
