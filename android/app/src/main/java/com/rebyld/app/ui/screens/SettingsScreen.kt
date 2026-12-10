package com.rebyld.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.Vibration
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.PreviewParameter
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.rebyld.app.ui.previews.SettingsUiStatePreviewParameterProvider
import com.rebyld.app.ui.previews.ThemePreviews
import com.rebyld.app.ui.theme.ExpressiveShapes
import com.rebyld.app.ui.theme.RebyldTheme
import com.rebyld.app.ui.viewmodel.FitnessViewModel
import com.rebyld.app.ui.viewmodel.SettingsUiState

/**
 * Stateful container for SettingsScreen.
 */
@Composable
fun SettingsScreenContainer(
    viewModel: FitnessViewModel,
    modifier: Modifier = Modifier
) {
    val uiState by viewModel.settingsUiState.collectAsStateWithLifecycle()

    SettingsScreen(
        uiState = uiState,
        onToggleDarkMode = viewModel::setDarkMode,
        onToggleDynamicColor = viewModel::setDynamicColor,
        onToggleNotifications = viewModel::setNotificationsEnabled,
        onToggleRestAudio = viewModel::setRestTimerAudioEnabled,
        onToggleRestVibration = viewModel::setRestTimerVibrationEnabled,
        onToggleMetricUnits = viewModel::setUseMetricUnits,
        onToggleSectionVisibility = viewModel::setSectionVisibility,
        onResetDefaults = viewModel::resetToDefaults,
        modifier = modifier
    )
}

/**
 * Stateless presentational composable for SettingsScreen.
 */
@Composable
fun SettingsScreen(
    uiState: SettingsUiState,
    onToggleDarkMode: (Boolean) -> Unit,
    onToggleDynamicColor: (Boolean) -> Unit,
    onToggleNotifications: (Boolean) -> Unit,
    onToggleRestAudio: (Boolean) -> Unit,
    onToggleRestVibration: (Boolean) -> Unit,
    onToggleMetricUnits: (Boolean) -> Unit,
    onToggleSectionVisibility: (String, Boolean) -> Unit,
    onResetDefaults: () -> Unit,
    modifier: Modifier = Modifier
) {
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
                    text = "Settings & Appearance",
                    style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.semantics { heading() }
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "System appearance, audio feedback, haptics, and module configuration",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        // 2. Appearance Section
        item {
            SettingsCard(title = "Appearance & Theme") {
                SettingSwitchRow(
                    title = "Dark Theme",
                    subtitle = "High-contrast athletic palette with Neon Lime accents",
                    icon = Icons.Default.DarkMode,
                    isChecked = uiState.isDarkMode,
                    onCheckedChange = onToggleDarkMode
                )

                SettingSwitchRow(
                    title = "Dynamic Wallpaper Color",
                    subtitle = "Material You dynamic theming (Android 12+)",
                    icon = Icons.Default.Palette,
                    isChecked = uiState.useDynamicColor,
                    onCheckedChange = onToggleDynamicColor
                )
            }
        }

        // 3. Audio & Haptics Section
        item {
            SettingsCard(title = "Audio & Rest Haptics") {
                SettingSwitchRow(
                    title = "Rest Timer Audio",
                    subtitle = "Auditory chime when rest timer countdown completes",
                    icon = Icons.Default.VolumeUp,
                    isChecked = uiState.restTimerAudioEnabled,
                    onCheckedChange = onToggleRestAudio
                )

                SettingSwitchRow(
                    title = "Rest Timer Haptics",
                    subtitle = "Vibration alert when rest period ends",
                    icon = Icons.Default.Vibration,
                    isChecked = uiState.restTimerVibrationEnabled,
                    onCheckedChange = onToggleRestVibration
                )
            }
        }

        // 4. Notifications Section
        item {
            SettingsCard(title = "Notifications & Reminders") {
                SettingSwitchRow(
                    title = "Training & Hydration Alerts",
                    subtitle = "Daylight hydration pacing and scheduled workout alerts",
                    icon = Icons.Default.Notifications,
                    isChecked = uiState.notificationsEnabled,
                    onCheckedChange = onToggleNotifications
                )
            }
        }

        // 5. Section Visibility
        item {
            SettingsCard(title = "Section Display & Modules") {
                SettingSwitchRow(
                    title = "Workout Screen",
                    subtitle = "7-day routine and volume tracking",
                    icon = Icons.Default.Visibility,
                    isChecked = uiState.sectionWorkoutVisible,
                    onCheckedChange = { onToggleSectionVisibility("workout", it) }
                )

                SettingSwitchRow(
                    title = "Nutrition Screen",
                    subtitle = "Macro gauges and timed meal timeline",
                    icon = Icons.Default.Visibility,
                    isChecked = uiState.sectionNutritionVisible,
                    onCheckedChange = { onToggleSectionVisibility("nutrition", it) }
                )

                SettingSwitchRow(
                    title = "Hydration Screen",
                    subtitle = "Wave fluid tank and 8-slot interactive glasses",
                    icon = Icons.Default.Visibility,
                    isChecked = uiState.sectionHydrationVisible,
                    onCheckedChange = { onToggleSectionVisibility("hydration", it) }
                )

                SettingSwitchRow(
                    title = "Personalization Screen",
                    subtitle = "Biometric baselines and AI adaptation",
                    icon = Icons.Default.Visibility,
                    isChecked = uiState.sectionProfileVisible,
                    onCheckedChange = { onToggleSectionVisibility("profile", it) }
                )
            }
        }

        // 6. Reset Defaults & About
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
                        text = "rebyld native Android",
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "Version ${uiState.appVersion} (${uiState.buildNumber}) · Jetpack Compose & Material 3 Expressive",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )

                    OutlinedButton(
                        onClick = onResetDefaults,
                        shape = ExpressiveShapes.Small,
                        modifier = Modifier
                            .fillMaxWidth()
                            .defaultMinSize(minHeight = 48.dp)
                            .minimumInteractiveComponentSize()
                    ) {
                        Text("Reset Settings to Default")
                    }
                }
            }
        }

        item {
            Spacer(modifier = Modifier.height(24.dp))
        }
    }
}

@Composable
fun SettingsCard(
    title: String,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit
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
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                color = MaterialTheme.colorScheme.onSurface,
                modifier = Modifier.semantics { heading() }
            )
            content()
        }
    }
}

@Composable
fun SettingSwitchRow(
    title: String,
    subtitle: String,
    icon: ImageVector,
    isChecked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 48.dp)
            .minimumInteractiveComponentSize()
            .toggleable(
                value = isChecked,
                onValueChange = onCheckedChange,
                role = Role.Switch
            ),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(
            modifier = Modifier.weight(1f),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.primary
            )
            Column {
                Text(
                    text = title,
                    style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        Switch(
            checked = isChecked,
            onCheckedChange = null,
            modifier = Modifier.padding(start = 8.dp)
        )
    }
}

@ThemePreviews
@Composable
private fun SettingsScreenPreview(
    @PreviewParameter(SettingsUiStatePreviewParameterProvider::class) uiState: SettingsUiState
) {
    RebyldTheme {
        SettingsScreen(
            uiState = uiState,
            onToggleDarkMode = {},
            onToggleDynamicColor = {},
            onToggleNotifications = {},
            onToggleRestAudio = {},
            onToggleRestVibration = {},
            onToggleMetricUnits = {},
            onToggleSectionVisibility = { _, _ -> },
            onResetDefaults = {}
        )
    }
}
