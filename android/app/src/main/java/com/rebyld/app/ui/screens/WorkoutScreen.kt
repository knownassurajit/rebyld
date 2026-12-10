package com.rebyld.app.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.SelfImprovement
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.PreviewParameter
import androidx.compose.ui.unit.dp
import com.rebyld.app.ui.previews.ThemePreviews
import com.rebyld.app.ui.previews.WorkoutUiStatePreviewParameterProvider
import com.rebyld.app.ui.theme.RebyldTheme
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.rebyld.app.data.model.EquipmentMode
import com.rebyld.app.data.model.Exercise
import com.rebyld.app.data.model.IntensityMode
import com.rebyld.app.data.model.SetType
import com.rebyld.app.data.model.WorkoutDayPlan
import com.rebyld.app.data.model.WorkoutSet
import com.rebyld.app.ui.components.DaySelectorPillState
import com.rebyld.app.ui.components.DaySelectorRow
import com.rebyld.app.ui.components.MetricProgressCard
import com.rebyld.app.ui.components.MetricProgressCardState
import com.rebyld.app.ui.components.RestTimerDialog
import com.rebyld.app.ui.components.RestTimerState
import com.rebyld.app.ui.components.TechniqueBottomSheet
import com.rebyld.app.ui.components.TechniqueSheetState
import com.rebyld.app.ui.theme.ExpressivePaletteTokens
import com.rebyld.app.ui.theme.ExpressiveShapes
import com.rebyld.app.ui.viewmodel.FitnessViewModel
import com.rebyld.app.ui.viewmodel.WorkoutUiState

val EquipmentMode.displayName: String
    get() = when (this) {
        EquipmentMode.FULL_GYM -> "Full Gym"
        EquipmentMode.DUMBBELL_ONLY -> "Dumbbells"
        EquipmentMode.BODYWEIGHT -> "Bodyweight"
    }

val IntensityMode.displayName: String
    get() = when (this) {
        IntensityMode.STANDARD -> "Standard"
        IntensityMode.OVERLOAD -> "Overload"
        IntensityMode.DELOAD -> "Deload"
    }

/**
 * Stateful container for WorkoutScreen.
 */
@Composable
fun WorkoutScreenContainer(
    viewModel: FitnessViewModel,
    modifier: Modifier = Modifier
) {
    val uiState by viewModel.workoutUiState.collectAsStateWithLifecycle()

    WorkoutScreen(
        uiState = uiState,
        onSelectDay = viewModel::selectDay,
        onEquipmentFilterChanged = viewModel::setEquipmentFilter,
        onIntensityModeChanged = viewModel::setIntensityMode,
        onToggleSet = viewModel::toggleExerciseSet,
        onOpenTechnique = viewModel::openTechniqueSheet,
        onDismissTechnique = viewModel::dismissTechniqueSheet,
        onPauseToggleTimer = viewModel::togglePauseRestTimer,
        onSkipTimer = viewModel::skipRestTimer,
        onResetTimer = viewModel::resetRestTimer,
        onDismissTimer = viewModel::dismissRestTimer,
        modifier = modifier
    )
}

/**
 * Stateless presentational composable for WorkoutScreen.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun WorkoutScreen(
    uiState: WorkoutUiState,
    onSelectDay: (String) -> Unit,
    onEquipmentFilterChanged: (EquipmentMode) -> Unit,
    onIntensityModeChanged: (IntensityMode) -> Unit,
    onToggleSet: (dayId: String, exerciseId: String, setIndex: Int) -> Unit,
    onOpenTechnique: (Exercise) -> Unit,
    onDismissTechnique: () -> Unit,
    onPauseToggleTimer: () -> Unit,
    onSkipTimer: () -> Unit,
    onResetTimer: () -> Unit,
    onDismissTimer: () -> Unit,
    modifier: Modifier = Modifier
) {
    val dayPlan = uiState.dayPlan

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // 1. Day Selector Row (7-day split: mon..sun)
        item {
            Spacer(modifier = Modifier.height(8.dp))
            DaySelectorRow(
                days = uiState.dayPills,
                onDaySelected = onSelectDay,
                modifier = Modifier.fillMaxWidth()
            )
        }

        // 2. Routine Header & Target Muscles
        item {
            Column(modifier = Modifier.fillMaxWidth()) {
                Text(
                    text = dayPlan.splitTitle,
                    style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.semantics { heading() }
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = dayPlan.focus,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        // 3. Daily Set Volume Progress Card
        item {
            MetricProgressCard(
                state = MetricProgressCardState(
                    title = "Daily Set Volume",
                    currentValue = dayPlan.completedSets,
                    targetValue = dayPlan.totalSets,
                    unit = "sets"
                ),
                accentColor = ExpressivePaletteTokens.NeonLime,
                modifier = Modifier.fillMaxWidth()
            )
        }

        // 4. Workout Filters (Equipment & Intensity)
        item {
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                // Equipment Filters
                Text(
                    text = "Equipment Mode",
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .selectableGroup()
                ) {
                    EquipmentMode.entries.forEach { mode ->
                        val isSelected = uiState.equipmentFilter == mode
                        FilterChip(
                            selected = isSelected,
                            onClick = { onEquipmentFilterChanged(mode) },
                            label = { Text(mode.displayName) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = MaterialTheme.colorScheme.primaryContainer,
                                selectedLabelColor = MaterialTheme.colorScheme.onPrimaryContainer
                            ),
                            modifier = Modifier
                                .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                                .minimumInteractiveComponentSize()
                        )
                    }
                }

                // Intensity Mode Filters
                Text(
                    text = "Training Intensity",
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .selectableGroup()
                ) {
                    IntensityMode.entries.forEach { mode ->
                        val isSelected = uiState.intensityMode == mode
                        FilterChip(
                            selected = isSelected,
                            onClick = { onIntensityModeChanged(mode) },
                            label = { Text(mode.displayName) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = MaterialTheme.colorScheme.secondaryContainer,
                                selectedLabelColor = MaterialTheme.colorScheme.onSecondaryContainer
                            ),
                            modifier = Modifier
                                .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                                .minimumInteractiveComponentSize()
                        )
                    }
                }
            }
        }

        // 5. Rest Day Recovery Guide (Sunday)
        if (dayPlan.isRestDay) {
            item {
                RestDayRecoveryCard(dayPlan = dayPlan)
            }
        } else {
            // 6. Exercise List
            items(dayPlan.exercises, key = { it.id }) { exercise ->
                ExerciseCard(
                    exercise = exercise,
                    dayId = dayPlan.dayId,
                    onToggleSet = onToggleSet,
                    onOpenTechnique = onOpenTechnique
                )
            }
        }

        item {
            Spacer(modifier = Modifier.height(24.dp))
        }
    }

    // Rest Timer Modal
    if (uiState.isRestTimerVisible) {
        RestTimerDialog(
            state = uiState.restTimerState,
            onDismiss = onDismissTimer,
            onPauseToggle = onPauseToggleTimer,
            onSkip = onSkipTimer,
            onReset = onResetTimer
        )
    }

    // Technique Bottom Sheet Modal
    if (uiState.isTechniqueSheetVisible && uiState.activeTechniqueSheetState != null) {
        TechniqueBottomSheet(
            sheetState = uiState.activeTechniqueSheetState!!,
            onDismiss = onDismissTechnique
        )
    }
}

/**
 * Exercise card rendering details, tempo, technique guide trigger, and sets checklist.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ExerciseCard(
    exercise: Exercise,
    dayId: String,
    onToggleSet: (dayId: String, exerciseId: String, setIndex: Int) -> Unit,
    onOpenTechnique: (Exercise) -> Unit,
    modifier: Modifier = Modifier
) {
    Card(
        shape = ExpressiveShapes.Medium,
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surfaceContainer
        ),
        modifier = modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // Header Row: Exercise Name and Technique Launcher
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = exercise.name,
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "Tempo: ${exercise.tempo.displayString}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.primary
                    )
                }

                IconButton(
                    onClick = { onOpenTechnique(exercise) },
                    modifier = Modifier
                        .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                        .minimumInteractiveComponentSize()
                ) {
                    Icon(
                        imageVector = Icons.Default.Info,
                        contentDescription = "Technique guide for ${exercise.name}",
                        tint = MaterialTheme.colorScheme.primary
                    )
                }
            }

            // Target Muscles Chips
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                exercise.targetMuscles.forEach { muscle ->
                    Surface(
                        shape = com.rebyld.app.ui.theme.ExpressiveShapes.FullPill,
                        color = MaterialTheme.colorScheme.surfaceContainerHigh
                    ) {
                        Text(
                            text = muscle,
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                        )
                    }
                }
            }

            // Sets Checklist
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                exercise.sets.forEachIndexed { index, set ->
                    WorkoutSetRow(
                        set = set,
                        onToggle = { onToggleSet(dayId, exercise.id, index) }
                    )
                }
            }
        }
    }
}

/**
 * Individual set row with accessible checkbox (>=48dp touch target) and TalkBack semantics.
 */
@Composable
fun WorkoutSetRow(
    set: WorkoutSet,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier
) {
    val setTypeLabel = when (set.type) {
        SetType.WARMUP -> "Warmup"
        SetType.WORKING -> "Working"
        SetType.DROP -> "Drop"
    }

    val statusDescription = if (set.isCompleted) "Completed" else "Not completed"

    Surface(
        shape = ExpressiveShapes.Small,
        color = if (set.isCompleted) {
            MaterialTheme.colorScheme.surfaceContainerHigh
        } else {
            MaterialTheme.colorScheme.surfaceContainerLow
        },
        modifier = modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 48.dp)
            .minimumInteractiveComponentSize()
            .toggleable(
                value = set.isCompleted,
                onValueChange = { onToggle() },
                role = Role.Checkbox
            )
            .semantics(mergeDescendants = true) {
                stateDescription = statusDescription
                contentDescription = "Set ${set.setNumber}: $setTypeLabel, ${set.targetReps} reps at ${set.weightKg} kg"
            }
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            // Set details
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = "Set ${set.setNumber}",
                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = setTypeLabel,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Text(
                    text = "${set.targetReps} reps · ${set.weightKg} kg",
                    style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                    color = MaterialTheme.colorScheme.onSurface
                )
            }

            // Checkbox indicator (touch bound >= 48dp)
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .clip(CircleShape)
                    .background(
                        if (set.isCompleted) ExpressivePaletteTokens.NeonLime
                        else MaterialTheme.colorScheme.surfaceContainerHighest
                    ),
                contentAlignment = Alignment.Center
            ) {
                if (set.isCompleted) {
                    Icon(
                        imageVector = Icons.Default.Check,
                        contentDescription = null,
                        tint = ExpressivePaletteTokens.TextOnLime,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }
        }
    }
}

/**
 * Rest day recovery guide card for Sunday.
 */
@Composable
fun RestDayRecoveryCard(
    dayPlan: WorkoutDayPlan,
    modifier: Modifier = Modifier
) {
    Card(
        shape = ExpressiveShapes.Large,
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surfaceContainerHigh
        ),
        modifier = modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(48.dp)
                        .clip(CircleShape)
                        .background(MaterialTheme.colorScheme.secondaryContainer),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.SelfImprovement,
                        contentDescription = "Rest & Recovery",
                        tint = MaterialTheme.colorScheme.onSecondaryContainer,
                        modifier = Modifier.size(28.dp)
                    )
                }
                Column {
                    Text(
                        text = "Parasympathetic Recovery Day",
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "Active tissue restoration & systemic reset",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }

            Text(
                text = "Rest is where adaptation happens. Prioritize 8+ hours of sleep, 3,000ml of hydration, and light soft-tissue mobilization.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurface
            )

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Recommended Recovery Protocols:",
                    style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.primary
                )
                RecoveryProtocolItem(title = "Thoracic & Hip Mobility", description = "15 minutes foam rolling & dynamic stretching")
                RecoveryProtocolItem(title = "Low-Intensity Zone 2 Walk", description = "30-45 minutes outdoor daylight pacing")
                RecoveryProtocolItem(title = "Hydration & Electrolytes", description = "Front-load 70% fluid before 8:00 PM curfew")
            }
        }
    }
}

@Composable
private fun RecoveryProtocolItem(
    title: String,
    description: String
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Text("•", color = MaterialTheme.colorScheme.primary)
        Column {
            Text(
                text = title,
                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = description,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

@ThemePreviews
@Composable
private fun WorkoutScreenPreview(
    @PreviewParameter(WorkoutUiStatePreviewParameterProvider::class) uiState: WorkoutUiState
) {
    RebyldTheme {
        WorkoutScreen(
            uiState = uiState,
            onSelectDay = {},
            onEquipmentFilterChanged = {},
            onIntensityModeChanged = {},
            onToggleSet = { _, _, _ -> },
            onOpenTechnique = {},
            onDismissTechnique = {},
            onPauseToggleTimer = {},
            onSkipTimer = {},
            onResetTimer = {},
            onDismissTimer = {}
        )
    }
}
