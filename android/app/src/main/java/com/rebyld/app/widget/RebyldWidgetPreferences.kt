package com.rebyld.app.widget

import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey

/**
 * DataStore preference keys used for persistent reactive Glance home screen widget state.
 */
object RebyldWidgetPreferences {
    // Water / Hydration
    val WATER_LOGGED_ML = intPreferencesKey("water_logged_ml")
    val WATER_GOAL_ML = intPreferencesKey("water_goal_ml")

    // Workout
    val WORKOUT_PLAN_NAME = stringPreferencesKey("workout_plan_name")
    val WORKOUT_DAY_NAME = stringPreferencesKey("workout_day_name")
    val WORKOUT_SETS_COMPLETED = intPreferencesKey("workout_sets_completed")
    val WORKOUT_SETS_TOTAL = intPreferencesKey("workout_sets_total")
    val WORKOUT_ACTIVE_EXERCISE = stringPreferencesKey("workout_active_exercise")
    val WORKOUT_IS_COMPLETE = booleanPreferencesKey("workout_is_complete")

    // Nutrition
    val NUTRITION_KCAL_LOGGED = intPreferencesKey("nutrition_kcal_logged")
    val NUTRITION_KCAL_GOAL = intPreferencesKey("nutrition_kcal_goal")
    val NUTRITION_PROTEIN_LOGGED = intPreferencesKey("nutrition_protein_logged")
    val NUTRITION_PROTEIN_GOAL = intPreferencesKey("nutrition_protein_goal")

    // Metadata
    val LAST_UPDATE_DATE_EPOCH = longPreferencesKey("last_update_date_epoch")
}
