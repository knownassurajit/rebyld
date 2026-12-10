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
 * ActionCallback modifying WATER_LOGGED_ML atomically with immediate widget update.
 */
class WaterQuickLogAction : ActionCallback {
    companion object {
        val KEY_AMOUNT_ML = ActionParameters.Key<Int>("amount_ml")
    }

    override suspend fun onAction(
        context: Context,
        glanceId: GlanceId,
        parameters: ActionParameters
    ) {
        val amount = parameters[KEY_AMOUNT_ML] ?: 250
        updateAppWidgetState(context, PreferencesGlanceStateDefinition, glanceId) { prefs ->
            val current = prefs[RebyldWidgetPreferences.WATER_LOGGED_ML] ?: 0
            prefs.toMutablePreferences().apply {
                this[RebyldWidgetPreferences.WATER_LOGGED_ML] = (current + amount).coerceAtLeast(0)
            }
        }
        RebyldFitnessWidget().update(context, glanceId)
    }
}
