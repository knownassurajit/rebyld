package com.rebyld.app.widget.action

import android.content.Context
import androidx.glance.GlanceId
import androidx.glance.action.ActionParameters
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.state.updateAppWidgetState
import androidx.glance.state.PreferencesGlanceStateDefinition
import com.rebyld.app.widget.RebyldFitnessWidget
import com.rebyld.app.widget.RebyldWidgetPreferences

/**
 * ActionCallback incrementing WORKOUT_SETS_COMPLETED atomically with immediate widget update.
 */
class WorkoutSetCompleteAction : ActionCallback {
    companion object {
        val KEY_EXERCISE_NAME = ActionParameters.Key<String>("exercise_name")
    }

    override suspend fun onAction(
        context: Context,
        glanceId: GlanceId,
        parameters: ActionParameters
    ) {
        val exerciseName = parameters[KEY_EXERCISE_NAME]
        updateAppWidgetState(context, PreferencesGlanceStateDefinition, glanceId) { prefs ->
            val completed = prefs[RebyldWidgetPreferences.WORKOUT_SETS_COMPLETED] ?: 0
            val total = prefs[RebyldWidgetPreferences.WORKOUT_SETS_TOTAL] ?: 6
            val nextCompleted = (completed + 1).coerceAtMost(total)
            prefs.toMutablePreferences().apply {
                this[RebyldWidgetPreferences.WORKOUT_SETS_COMPLETED] = nextCompleted
                this[RebyldWidgetPreferences.WORKOUT_IS_COMPLETE] = nextCompleted >= total
                if (exerciseName != null) {
                    this[RebyldWidgetPreferences.WORKOUT_ACTIVE_EXERCISE] = exerciseName
                }
            }
        }
        RebyldFitnessWidget().update(context, glanceId)
    }
}
