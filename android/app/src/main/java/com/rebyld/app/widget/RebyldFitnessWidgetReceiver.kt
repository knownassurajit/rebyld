package com.rebyld.app.widget

import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver

/**
 * AppWidgetProvider broadcast receiver binding RebyldFitnessWidget.
 */
class RebyldFitnessWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = RebyldFitnessWidget()
}
