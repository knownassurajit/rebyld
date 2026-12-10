package com.rebyld.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bedtime
import androidx.compose.material.icons.filled.LocalDrink
import androidx.compose.material.icons.filled.WaterDrop
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.error
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.tooling.preview.PreviewParameter
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.rebyld.app.data.model.WaterSlot
import com.rebyld.app.ui.components.WaterWaveCanvas
import com.rebyld.app.ui.previews.HydrationUiStatePreviewParameterProvider
import com.rebyld.app.ui.previews.ThemePreviews
import com.rebyld.app.ui.theme.ExpressivePaletteTokens
import com.rebyld.app.ui.theme.ExpressiveShapes
import com.rebyld.app.ui.theme.RebyldTheme
import com.rebyld.app.ui.viewmodel.FitnessViewModel
import com.rebyld.app.ui.viewmodel.HydrationUiState

/**
 * Stateful container for HydrationScreen.
 */
@Composable
fun HydrationScreenContainer(
    viewModel: FitnessViewModel,
    modifier: Modifier = Modifier
) {
    val uiState by viewModel.hydrationUiState.collectAsStateWithLifecycle()

    HydrationScreen(
        uiState = uiState,
        onQuickAddWater = viewModel::quickAddWater,
        onCustomInputChange = viewModel::onCustomMlInputChange,
        onSubmitCustomWater = viewModel::submitCustomMl,
        onToggleSlot = viewModel::toggleWaterSlot,
        modifier = modifier
    )
}

/**
 * Stateless presentational composable for HydrationScreen.
 */
@Composable
fun HydrationScreen(
    uiState: HydrationUiState,
    onQuickAddWater: (Int) -> Unit,
    onCustomInputChange: (String) -> Unit,
    onSubmitCustomWater: () -> Unit,
    onToggleSlot: (Int) -> Unit,
    modifier: Modifier = Modifier
) {
    val focusManager = LocalFocusManager.current

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // 1. Header
        item {
            Spacer(modifier = Modifier.height(8.dp))
            Column(modifier = Modifier.fillMaxWidth()) {
                Text(
                    text = "Hydration & Fluid Balance",
                    style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.semantics { heading() }
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "Cellular hydration pacing, electrolyte delivery, and circadian curfew",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        // 2. WaterWaveCanvas Hero Tank
        item {
            HydrationWaveHeroTank(uiState = uiState)
        }

        // 3. Quick Log Buttons (+250ml / +500ml)
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Button(
                    onClick = { onQuickAddWater(250) },
                    shape = ExpressiveShapes.Medium,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MaterialTheme.colorScheme.primaryContainer,
                        contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                    ),
                    modifier = Modifier
                        .weight(1f)
                        .defaultMinSize(minHeight = 48.dp)
                        .minimumInteractiveComponentSize()
                ) {
                    Icon(
                        imageVector = Icons.Default.LocalDrink,
                        contentDescription = null,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.size(8.dp))
                    Text("+250 ml (Glass)", fontWeight = FontWeight.Bold)
                }

                Button(
                    onClick = { onQuickAddWater(500) },
                    shape = ExpressiveShapes.Medium,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MaterialTheme.colorScheme.secondaryContainer,
                        contentColor = MaterialTheme.colorScheme.onSecondaryContainer
                    ),
                    modifier = Modifier
                        .weight(1f)
                        .defaultMinSize(minHeight = 48.dp)
                        .minimumInteractiveComponentSize()
                ) {
                    Icon(
                        imageVector = Icons.Default.WaterDrop,
                        contentDescription = null,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.size(8.dp))
                    Text("+500 ml (Bottle)", fontWeight = FontWeight.Bold)
                }
            }
        }

        // 4. Custom mL Logger with validation (1..3000ml)
        item {
            Card(
                shape = ExpressiveShapes.Medium,
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.surfaceContainer
                ),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(
                        text = "Custom Volume Logging",
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onSurface
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        OutlinedTextField(
                            value = uiState.customMlInput,
                            onValueChange = onCustomInputChange,
                            label = { Text("Milliliters (1..3000)") },
                            singleLine = true,
                            isError = uiState.customMlError != null,
                            keyboardOptions = KeyboardOptions(
                                keyboardType = KeyboardType.Number,
                                imeAction = ImeAction.Done
                            ),
                            keyboardActions = KeyboardActions(
                                onDone = {
                                    focusManager.clearFocus()
                                    onSubmitCustomWater()
                                }
                            ),
                            modifier = Modifier
                                .weight(1f)
                                .semantics {
                                    if (uiState.customMlError != null) error(uiState.customMlError)
                                }
                        )

                        Button(
                            onClick = {
                                focusManager.clearFocus()
                                onSubmitCustomWater()
                            },
                            shape = ExpressiveShapes.Small,
                            enabled = uiState.customMlError == null && uiState.customMlInput.isNotBlank(),
                            modifier = Modifier
                                .defaultMinSize(minHeight = 48.dp)
                                .minimumInteractiveComponentSize()
                        ) {
                            Text("Log")
                        }
                    }

                    if (uiState.customMlError != null) {
                        Text(
                            text = uiState.customMlError,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.error
                        )
                    }
                }
            }
        }

        // 5. 8-Slot Interactive Glasses Matrix (supports out-of-order slots)
        item {
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Interactive Glasses Matrix (${uiState.filledSlotsCount}/${uiState.totalSlotsCount})",
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onSurface,
                        modifier = Modifier.semantics { heading() }
                    )
                    Text(
                        text = "375 ml each",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.primary
                    )
                }

                // Render 8 slots in 2 rows of 4
                val slots = uiState.slots
                val chunkedSlots = slots.chunked(4)
                chunkedSlots.forEach { rowSlots ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        rowSlots.forEach { slot ->
                            WaterSlotPill(
                                slot = slot,
                                onToggle = { onToggleSlot(slot.index) },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            }
        }

        // 6. Sleep Arc Gauge (70% daylight pacing & 8h curfew)
        item {
            SleepArcRecoveryCard(uiState = uiState)
        }

        item {
            Spacer(modifier = Modifier.height(24.dp))
        }
    }
}

/**
 * Hero tank embedding WaterWaveCanvas with dynamic fluid metrics.
 */
@Composable
fun HydrationWaveHeroTank(
    uiState: HydrationUiState,
    modifier: Modifier = Modifier
) {
    Card(
        shape = ExpressiveShapes.Large,
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surfaceContainerLowest
        ),
        modifier = modifier
            .fillMaxWidth()
            .height(240.dp)
            .semantics(mergeDescendants = true) {
                contentDescription = "Hydration progress: ${uiState.loggedMl} of ${uiState.targetMl} ml, ${uiState.percentageInt} percent daily target. ${if (uiState.isGoalReached) "Daily Hydration Goal Completed!" else "${uiState.remainingMl} ml remaining"}."
            }
    ) {
        Box(modifier = Modifier.fillMaxSize()) {
            // Wave animation in background
            WaterWaveCanvas(
                progressFraction = uiState.progressFraction,
                modifier = Modifier.fillMaxSize(),
                amplitude = 18f,
                waveLength = 340f,
                animated = true
            )

            // Centered metric typography
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(16.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
            ) {
                Text(
                    text = "${uiState.loggedMl} ml",
                    style = MaterialTheme.typography.displayMedium.copy(fontWeight = FontWeight.ExtraBold),
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "of ${uiState.targetMl} ml daily target (${uiState.percentageInt}%)",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = if (uiState.isGoalReached)
                        "Daily Hydration Goal Completed!"
                    else
                        "${uiState.remainingMl} ml remaining",
                    style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold),
                    color = if (uiState.isGoalReached)
                        ExpressivePaletteTokens.NeonLime
                    else
                        ExpressivePaletteTokens.ElectricCyan
                )
            }
        }
    }
}

/**
 * Individual water slot interactive pill supporting out-of-order slots.
 */
@Composable
fun WaterSlotPill(
    slot: WaterSlot,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier
) {
    val statusDesc = if (slot.isFilled) "Filled" else "Empty"

    Surface(
        shape = ExpressiveShapes.Medium,
        color = if (slot.isFilled)
            MaterialTheme.colorScheme.primaryContainer
        else
            MaterialTheme.colorScheme.surfaceContainerLow,
        modifier = modifier
            .defaultMinSize(minWidth = 48.dp, minHeight = 56.dp)
            .minimumInteractiveComponentSize()
            .toggleable(
                value = slot.isFilled,
                onValueChange = { onToggle() },
                role = Role.Checkbox
            )
            .semantics(mergeDescendants = true) {
                stateDescription = statusDesc
                contentDescription = "Glass ${slot.index + 1} of 8, ${slot.volumeMl} ml"
            }
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(vertical = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Icon(
                imageVector = Icons.Default.WaterDrop,
                contentDescription = null,
                tint = if (slot.isFilled)
                    MaterialTheme.colorScheme.onPrimaryContainer
                else
                    MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.size(24.dp)
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = "${slot.index + 1}",
                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                color = if (slot.isFilled)
                    MaterialTheme.colorScheme.onPrimaryContainer
                else
                    MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

/**
 * Sleep Arc recovery guidance card (70% daylight pacing & 8h curfew).
 */
@Composable
fun SleepArcRecoveryCard(
    uiState: HydrationUiState,
    modifier: Modifier = Modifier
) {
    Card(
        shape = ExpressiveShapes.Medium,
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surfaceContainerHigh
        ),
        modifier = modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(CircleShape)
                        .background(MaterialTheme.colorScheme.tertiaryContainer),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.Bedtime,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onTertiaryContainer,
                        modifier = Modifier.size(22.dp)
                    )
                }

                Column {
                    Text(
                        text = "Daylight Pacing & 8:00 PM Curfew",
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = if (uiState.isDaylightTargetReached)
                            "Daylight pacing goal met! Maintain minimal sips."
                        else
                            "${uiState.remainingToDaylightMl} ml to daylight target (${uiState.daylightTargetMl} ml)",
                        style = MaterialTheme.typography.bodySmall,
                        color = if (uiState.isDaylightTargetReached)
                            ExpressivePaletteTokens.NeonLime
                        else
                            MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }

            Text(
                text = "Front-load 70% of fluid intake during active daylight hours. Taper hydration after 8:00 PM to eliminate nocturnal sleep disruptions.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurface
            )

            Surface(
                shape = ExpressiveShapes.Small,
                color = MaterialTheme.colorScheme.surfaceContainerHighest,
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = "Stack: Electrolytes with morning fluid · Magnesium Bisglycinate (300mg) 45m before sleep.",
                    style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                    color = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.padding(10.dp)
                )
            }
        }
    }
}

@ThemePreviews
@Composable
private fun HydrationScreenPreview(
    @PreviewParameter(HydrationUiStatePreviewParameterProvider::class) uiState: HydrationUiState
) {
    RebyldTheme {
        HydrationScreen(
            uiState = uiState,
            onQuickAddWater = {},
            onCustomInputChange = {},
            onSubmitCustomWater = {},
            onToggleSlot = {}
        )
    }
}
