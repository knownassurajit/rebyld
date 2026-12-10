package com.rebyld.app.widget

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.datastore.preferences.core.Preferences
import androidx.glance.Button
import androidx.glance.ButtonDefaults
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.GlanceTheme
import androidx.glance.LocalSize
import androidx.glance.action.actionParametersOf
import androidx.glance.action.actionStartActivity
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.LinearProgressIndicator
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.appWidgetBackground
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.lazy.LazyColumn
import androidx.glance.appwidget.lazy.items
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.currentState
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.width
import androidx.glance.semantics.semantics
import androidx.glance.semantics.testTag
import androidx.glance.state.GlanceStateDefinition
import androidx.glance.state.PreferencesGlanceStateDefinition
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.color.ColorProvider
import com.rebyld.app.MainActivity
import com.rebyld.app.widget.action.WaterQuickLogAction
import com.rebyld.app.widget.action.WorkoutSetCompleteAction

/**
 * Interactive Glance home screen widget for Rebyld with SizeMode.Responsive layouts.
 * Supports:
 * - Small (2x2): Compact hydration ring & one-tap +250ml quick add button.
 * - Medium (4x2): 3-column banner displaying Hydration progress, Workout sets completed/total, and Nutrition calories.
 * - Large (4x4): Full interactive athlete hub with quick hydration buttons and scrollable workout checklist (LazyColumn).
 */
class RebyldFitnessWidget : GlanceAppWidget() {

    companion object {
        val SMALL_SQUARE = DpSize(120.dp, 120.dp)       // 2x2
        val MEDIUM_HORIZONTAL = DpSize(260.dp, 120.dp)   // 4x2
        val LARGE_EXPANDED = DpSize(260.dp, 260.dp)      // 4x4
    }

    override val sizeMode: SizeMode = SizeMode.Responsive(
        setOf(SMALL_SQUARE, MEDIUM_HORIZONTAL, LARGE_EXPANDED)
    )

    override val stateDefinition: GlanceStateDefinition<*> = PreferencesGlanceStateDefinition

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        provideContent {
            val prefs = currentState<Preferences>()
            val size = LocalSize.current

            GlanceTheme(colors = RebyldGlanceTheme.colors) {
                Box(
                    modifier = GlanceModifier
                        .fillMaxSize()
                        .appWidgetBackground()
                        .background(GlanceTheme.colors.surface)
                        .cornerRadius(android.R.dimen.system_app_widget_background_radius)
                        .padding(12.dp)
                ) {
                    if (size.width >= LARGE_EXPANDED.width && size.height >= LARGE_EXPANDED.height) {
                        LargeWidgetContent(prefs)
                    } else if (size.width >= MEDIUM_HORIZONTAL.width) {
                        MediumWidgetContent(prefs)
                    } else {
                        SmallWidgetContent(prefs)
                    }
                }
            }
        }
    }
}

@Composable
fun SmallWidgetContent(prefs: Preferences) {
    val waterLoggedMl = prefs[RebyldWidgetPreferences.WATER_LOGGED_ML] ?: 0
    val waterGoalMl = prefs[RebyldWidgetPreferences.WATER_GOAL_ML] ?: 4000
    SmallWidgetContent(waterLoggedMl = waterLoggedMl, waterGoalMl = waterGoalMl)
}

@Composable
fun SmallWidgetContent(waterLoggedMl: Int, waterGoalMl: Int) {
    val effectiveGoal = waterGoalMl.coerceAtLeast(1)
    val progress = (waterLoggedMl.toFloat() / effectiveGoal.toFloat()).coerceIn(0f, 1f)
    val formattedText = String.format(java.util.Locale.US, "%.1fL / %.1fL", waterLoggedMl / 1000f, effectiveGoal / 1000f)

    Column(
        modifier = GlanceModifier.fillMaxSize(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(
            modifier = GlanceModifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "HYDRATION",
                style = TextStyle(
                    color = RebyldGlanceTheme.hydrationColor,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold
                ),
                modifier = GlanceModifier.defaultWeight()
            )
            Text(
                text = "${(progress * 100).toInt()}%",
                style = TextStyle(
                    color = RebyldGlanceTheme.textMutedColor,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Medium
                )
            )
        }

        Spacer(modifier = GlanceModifier.height(6.dp))

        LinearProgressIndicator(
            progress = progress,
            modifier = GlanceModifier.fillMaxWidth().height(8.dp),
            color = RebyldGlanceTheme.hydrationColor,
            backgroundColor = RebyldGlanceTheme.surfaceVariantColor
        )

        Spacer(modifier = GlanceModifier.height(8.dp))

        Text(
            text = formattedText,
            style = TextStyle(
                color = RebyldGlanceTheme.textPrimaryColor,
                fontSize = 13.sp,
                fontWeight = FontWeight.Bold
            ),
            modifier = GlanceModifier.semantics { testTag = "water_progress_text" }
        )

        Spacer(modifier = GlanceModifier.height(8.dp))

        Button(
            text = "+250ml",
            onClick = actionRunCallback<WaterQuickLogAction>(
                actionParametersOf(WaterQuickLogAction.KEY_AMOUNT_ML to 250)
            ),
            colors = ButtonDefaults.buttonColors(
                backgroundColor = RebyldGlanceTheme.primaryColor,
                contentColor = ColorProvider(day = Color.White, night = RebyldGlanceTheme.DarkInk)
            ),
            modifier = GlanceModifier.fillMaxWidth().semantics { testTag = "btn_quick_add_250" }
        )
    }
}

@Composable
fun MediumWidgetContent(prefs: Preferences) {
    val waterLoggedMl = prefs[RebyldWidgetPreferences.WATER_LOGGED_ML] ?: 0
    val waterGoalMl = prefs[RebyldWidgetPreferences.WATER_GOAL_ML] ?: 4000
    val workoutSetsDone = prefs[RebyldWidgetPreferences.WORKOUT_SETS_COMPLETED] ?: 0
    val workoutSetsTotal = prefs[RebyldWidgetPreferences.WORKOUT_SETS_TOTAL] ?: 6
    val caloriesLogged = prefs[RebyldWidgetPreferences.NUTRITION_KCAL_LOGGED] ?: 0
    val caloriesGoal = prefs[RebyldWidgetPreferences.NUTRITION_KCAL_GOAL] ?: 1525

    MediumWidgetContent(
        waterLoggedMl = waterLoggedMl,
        waterGoalMl = waterGoalMl,
        workoutSetsDone = workoutSetsDone,
        workoutSetsTotal = workoutSetsTotal,
        caloriesLogged = caloriesLogged,
        caloriesGoal = caloriesGoal
    )
}

@Composable
fun MediumWidgetContent(
    waterLoggedMl: Int,
    waterGoalMl: Int,
    workoutSetsDone: Int,
    workoutSetsTotal: Int,
    caloriesLogged: Int,
    caloriesGoal: Int
) {
    val waterProgress = (waterLoggedMl.toFloat() / waterGoalMl.coerceAtLeast(1).toFloat()).coerceIn(0f, 1f)
    val workoutProgress = (workoutSetsDone.toFloat() / workoutSetsTotal.coerceAtLeast(1).toFloat()).coerceIn(0f, 1f)
    val calProgress = (caloriesLogged.toFloat() / caloriesGoal.coerceAtLeast(1).toFloat()).coerceIn(0f, 1f)

    Row(
        modifier = GlanceModifier.fillMaxSize(),
        verticalAlignment = Alignment.CenterVertically
    ) {
        // Hydration Panel
        Column(
            modifier = GlanceModifier
                .defaultWeight()
                .padding(horizontal = 4.dp)
                .semantics { testTag = "panel_hydration" },
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                text = "WATER",
                style = TextStyle(
                    color = RebyldGlanceTheme.hydrationColor,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
            )
            Spacer(modifier = GlanceModifier.height(4.dp))
            Text(
                text = String.format(java.util.Locale.US, "%.1fL", waterLoggedMl / 1000f),
                style = TextStyle(
                    color = RebyldGlanceTheme.textPrimaryColor,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold
                )
            )
            Spacer(modifier = GlanceModifier.height(4.dp))
            LinearProgressIndicator(
                progress = waterProgress,
                modifier = GlanceModifier.fillMaxWidth().height(6.dp),
                color = RebyldGlanceTheme.hydrationColor,
                backgroundColor = RebyldGlanceTheme.surfaceVariantColor
            )
            Spacer(modifier = GlanceModifier.height(6.dp))
            Button(
                text = "+250ml",
                onClick = actionRunCallback<WaterQuickLogAction>(
                    actionParametersOf(WaterQuickLogAction.KEY_AMOUNT_ML to 250)
                ),
                colors = ButtonDefaults.buttonColors(
                    backgroundColor = RebyldGlanceTheme.surfaceVariantColor,
                    contentColor = RebyldGlanceTheme.hydrationColor
                ),
                modifier = GlanceModifier.fillMaxWidth().semantics { testTag = "btn_quick_add_250_medium" }
            )
        }

        // Workout Panel
        Column(
            modifier = GlanceModifier
                .defaultWeight()
                .padding(horizontal = 4.dp)
                .semantics { testTag = "panel_workout" },
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                text = "WORKOUT",
                style = TextStyle(
                    color = RebyldGlanceTheme.workoutColor,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
            )
            Spacer(modifier = GlanceModifier.height(4.dp))
            Text(
                text = "$workoutSetsDone / $workoutSetsTotal SETS",
                style = TextStyle(
                    color = RebyldGlanceTheme.textPrimaryColor,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold
                )
            )
            Spacer(modifier = GlanceModifier.height(4.dp))
            LinearProgressIndicator(
                progress = workoutProgress,
                modifier = GlanceModifier.fillMaxWidth().height(6.dp),
                color = RebyldGlanceTheme.workoutColor,
                backgroundColor = RebyldGlanceTheme.surfaceVariantColor
            )
            Spacer(modifier = GlanceModifier.height(6.dp))
            Button(
                text = "Done Set",
                onClick = actionRunCallback<WorkoutSetCompleteAction>(),
                colors = ButtonDefaults.buttonColors(
                    backgroundColor = RebyldGlanceTheme.surfaceVariantColor,
                    contentColor = RebyldGlanceTheme.workoutColor
                ),
                modifier = GlanceModifier.fillMaxWidth().semantics { testTag = "btn_done_set_medium" }
            )
        }

        // Nutrition Panel
        Column(
            modifier = GlanceModifier
                .defaultWeight()
                .padding(horizontal = 4.dp)
                .semantics { testTag = "panel_nutrition" },
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                text = "NUTRITION",
                style = TextStyle(
                    color = RebyldGlanceTheme.primaryColor,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
            )
            Spacer(modifier = GlanceModifier.height(4.dp))
            Text(
                text = "$caloriesLogged KCAL",
                style = TextStyle(
                    color = RebyldGlanceTheme.textPrimaryColor,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold
                )
            )
            Spacer(modifier = GlanceModifier.height(4.dp))
            LinearProgressIndicator(
                progress = calProgress,
                modifier = GlanceModifier.fillMaxWidth().height(6.dp),
                color = RebyldGlanceTheme.primaryColor,
                backgroundColor = RebyldGlanceTheme.surfaceVariantColor
            )
            Spacer(modifier = GlanceModifier.height(6.dp))
            Text(
                text = "${(caloriesGoal - caloriesLogged).coerceAtLeast(0)} left",
                style = TextStyle(
                    color = RebyldGlanceTheme.textMutedColor,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Medium
                )
            )
        }
    }
}

@Composable
fun LargeWidgetContent(prefs: Preferences) {
    val waterLoggedMl = prefs[RebyldWidgetPreferences.WATER_LOGGED_ML] ?: 0
    val waterGoalMl = prefs[RebyldWidgetPreferences.WATER_GOAL_ML] ?: 4000
    val workoutSetsDone = prefs[RebyldWidgetPreferences.WORKOUT_SETS_COMPLETED] ?: 0
    val workoutSetsTotal = prefs[RebyldWidgetPreferences.WORKOUT_SETS_TOTAL] ?: 6
    val caloriesLogged = prefs[RebyldWidgetPreferences.NUTRITION_KCAL_LOGGED] ?: 0
    val caloriesGoal = prefs[RebyldWidgetPreferences.NUTRITION_KCAL_GOAL] ?: 1525
    val planName = prefs[RebyldWidgetPreferences.WORKOUT_PLAN_NAME] ?: "PLAN A: HYPERTROPHY"

    LargeWidgetContent(
        waterLoggedMl = waterLoggedMl,
        waterGoalMl = waterGoalMl,
        workoutSetsDone = workoutSetsDone,
        workoutSetsTotal = workoutSetsTotal,
        caloriesLogged = caloriesLogged,
        caloriesGoal = caloriesGoal,
        planName = planName
    )
}

@Composable
fun LargeWidgetContent(
    waterLoggedMl: Int,
    waterGoalMl: Int,
    workoutSetsDone: Int,
    workoutSetsTotal: Int,
    caloriesLogged: Int,
    caloriesGoal: Int,
    planName: String = "PLAN A: HYPERTROPHY"
) {
    val waterProgress = (waterLoggedMl.toFloat() / waterGoalMl.coerceAtLeast(1).toFloat()).coerceIn(0f, 1f)
    val workoutProgress = (workoutSetsDone.toFloat() / workoutSetsTotal.coerceAtLeast(1).toFloat()).coerceIn(0f, 1f)
    val calProgress = (caloriesLogged.toFloat() / caloriesGoal.coerceAtLeast(1).toFloat()).coerceIn(0f, 1f)

    val exercises = listOf(
        "Incline Dumbbell Press (3 sets)",
        "Barbell Overhead Press (3 sets)",
        "Lateral Raises (4 sets)",
        "Tricep Rope Pushdowns (3 sets)",
        "Hanging Leg Raises (3 sets)"
    )

    Column(modifier = GlanceModifier.fillMaxSize()) {
        // App Header Banner
        Row(
            modifier = GlanceModifier
                .fillMaxWidth()
                .clickable(actionStartActivity<MainActivity>())
                .semantics { testTag = "header_rebyld_app" },
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "REBYLD ATHLETE",
                style = TextStyle(
                    color = RebyldGlanceTheme.primaryColor,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold
                ),
                modifier = GlanceModifier.defaultWeight()
            )
            Text(
                text = planName,
                style = TextStyle(
                    color = RebyldGlanceTheme.textMutedColor,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Medium
                )
            )
        }

        Spacer(modifier = GlanceModifier.height(8.dp))

        // 3-Metric Summary Strip
        Row(
            modifier = GlanceModifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            // Water
            Column(
                modifier = GlanceModifier
                    .defaultWeight()
                    .padding(end = 4.dp)
                    .semantics { testTag = "panel_hydration" }
            ) {
                Text(
                    text = "WATER",
                    style = TextStyle(
                        color = RebyldGlanceTheme.hydrationColor,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold
                    )
                )
                Text(
                    text = String.format(java.util.Locale.US, "%.1fL / %.1fL", waterLoggedMl / 1000f, waterGoalMl / 1000f),
                    style = TextStyle(
                        color = RebyldGlanceTheme.textPrimaryColor,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Medium
                    )
                )
                Spacer(modifier = GlanceModifier.height(2.dp))
                LinearProgressIndicator(
                    progress = waterProgress,
                    modifier = GlanceModifier.fillMaxWidth().height(4.dp),
                    color = RebyldGlanceTheme.hydrationColor,
                    backgroundColor = RebyldGlanceTheme.surfaceVariantColor
                )
                Spacer(modifier = GlanceModifier.height(4.dp))
                Row(modifier = GlanceModifier.fillMaxWidth()) {
                    Button(
                        text = "+250",
                        onClick = actionRunCallback<WaterQuickLogAction>(
                            actionParametersOf(WaterQuickLogAction.KEY_AMOUNT_ML to 250)
                        ),
                        modifier = GlanceModifier.defaultWeight().semantics { testTag = "btn_large_add_250" }
                    )
                    Spacer(modifier = GlanceModifier.width(2.dp))
                    Button(
                        text = "+500",
                        onClick = actionRunCallback<WaterQuickLogAction>(
                            actionParametersOf(WaterQuickLogAction.KEY_AMOUNT_ML to 500)
                        ),
                        modifier = GlanceModifier.defaultWeight().semantics { testTag = "btn_large_add_500" }
                    )
                }
            }

            // Sets
            Column(
                modifier = GlanceModifier
                    .defaultWeight()
                    .padding(horizontal = 2.dp)
                    .semantics { testTag = "panel_workout" }
            ) {
                Text(
                    text = "SETS",
                    style = TextStyle(
                        color = RebyldGlanceTheme.workoutColor,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold
                    )
                )
                Text(
                    text = "$workoutSetsDone / $workoutSetsTotal",
                    style = TextStyle(
                        color = RebyldGlanceTheme.textPrimaryColor,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Medium
                    )
                )
                Spacer(modifier = GlanceModifier.height(2.dp))
                LinearProgressIndicator(
                    progress = workoutProgress,
                    modifier = GlanceModifier.fillMaxWidth().height(4.dp),
                    color = RebyldGlanceTheme.workoutColor,
                    backgroundColor = RebyldGlanceTheme.surfaceVariantColor
                )
                Spacer(modifier = GlanceModifier.height(4.dp))
                Button(
                    text = "+1 Set",
                    onClick = actionRunCallback<WorkoutSetCompleteAction>(),
                    modifier = GlanceModifier.fillMaxWidth().semantics { testTag = "btn_large_done_set" }
                )
            }

            // Calories
            Column(
                modifier = GlanceModifier
                    .defaultWeight()
                    .padding(start = 4.dp)
                    .semantics { testTag = "panel_nutrition" }
            ) {
                Text(
                    text = "CALORIES",
                    style = TextStyle(
                        color = RebyldGlanceTheme.primaryColor,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold
                    )
                )
                Text(
                    text = "$caloriesLogged / $caloriesGoal",
                    style = TextStyle(
                        color = RebyldGlanceTheme.textPrimaryColor,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Medium
                    )
                )
                Spacer(modifier = GlanceModifier.height(2.dp))
                LinearProgressIndicator(
                    progress = calProgress,
                    modifier = GlanceModifier.fillMaxWidth().height(4.dp),
                    color = RebyldGlanceTheme.primaryColor,
                    backgroundColor = RebyldGlanceTheme.surfaceVariantColor
                )
                Spacer(modifier = GlanceModifier.height(4.dp))
                Text(
                    text = "${(caloriesGoal - caloriesLogged).coerceAtLeast(0)} kcal left",
                    style = TextStyle(
                        color = RebyldGlanceTheme.textMutedColor,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Normal
                    )
                )
            }
        }

        Spacer(modifier = GlanceModifier.height(8.dp))

        Text(
            text = "TODAY'S WORKOUT",
            style = TextStyle(
                color = RebyldGlanceTheme.textPrimaryColor,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold
            )
        )

        Spacer(modifier = GlanceModifier.height(4.dp))

        // LazyColumn with interactive exercises
        LazyColumn(
            modifier = GlanceModifier
                .fillMaxWidth()
                .defaultWeight()
                .semantics { testTag = "workout_lazy_column" }
        ) {
            items(exercises) { exercise ->
                Row(
                    modifier = GlanceModifier
                        .fillMaxWidth()
                        .padding(vertical = 3.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = exercise,
                        style = TextStyle(
                            color = RebyldGlanceTheme.textPrimaryColor,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Normal
                        ),
                        modifier = GlanceModifier.defaultWeight()
                    )
                    Button(
                        text = "Complete",
                        onClick = actionRunCallback<WorkoutSetCompleteAction>(
                            actionParametersOf(WorkoutSetCompleteAction.KEY_EXERCISE_NAME to exercise)
                        ),
                        modifier = GlanceModifier.semantics { testTag = "btn_complete_$exercise" }
                    )
                }
            }
        }
    }
}
