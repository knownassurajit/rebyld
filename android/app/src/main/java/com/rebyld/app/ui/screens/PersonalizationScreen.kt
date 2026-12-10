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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.HealthAndSafety
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Psychology
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.tooling.preview.PreviewParameter
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.rebyld.app.data.model.AdaptationResult
import com.rebyld.app.data.model.BiologicalConstraints
import com.rebyld.app.data.model.UserProfile
import com.rebyld.app.ui.previews.ProfileUiStatePreviewParameterProvider
import com.rebyld.app.ui.previews.ThemePreviews
import com.rebyld.app.ui.theme.ExpressivePaletteTokens
import com.rebyld.app.ui.theme.ExpressiveShapes
import com.rebyld.app.ui.theme.RebyldTheme
import com.rebyld.app.ui.viewmodel.FitnessViewModel
import com.rebyld.app.ui.viewmodel.ProfileUiState

/**
 * Stateful container for PersonalizationScreen.
 */
@Composable
fun PersonalizationScreenContainer(
    viewModel: FitnessViewModel,
    modifier: Modifier = Modifier
) {
    val uiState by viewModel.profileUiState.collectAsStateWithLifecycle()

    PersonalizationScreen(
        uiState = uiState,
        onUpdateProfile = viewModel::updateUserProfile,
        onRequestAdaptation = { field -> viewModel.requestAiAdaptation(field) },
        modifier = modifier
    )
}

/**
 * Stateless presentational composable for PersonalizationScreen.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun PersonalizationScreen(
    uiState: ProfileUiState,
    onUpdateProfile: (UserProfile) -> Unit,
    onRequestAdaptation: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val profile = uiState.profile

    var weightInput by remember(profile.weightKg) { mutableStateOf(profile.weightKg.toString()) }
    var targetWeightInput by remember(profile.targetWeightKg) { mutableStateOf(profile.targetWeightKg.toString()) }
    var heightInput by remember(profile.heightCm) { mutableStateOf(profile.heightCm.toString()) }
    var ageInput by remember(profile.age) { mutableStateOf(profile.age.toString()) }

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
                    text = "Personalization & Biometrics",
                    style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.semantics { heading() }
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "Metabolic baseline, anatomical safety constraints, and adaptive AI protocols",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        // 2. BMI Hero Card
        item {
            BmiHeroCard(profile = profile)
        }

        // 3. Biometric Parameters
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
                        text = "Athlete Biometrics",
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onSurface,
                        modifier = Modifier.semantics { heading() }
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        OutlinedTextField(
                            value = weightInput,
                            onValueChange = { input ->
                                weightInput = input
                                val w = input.toDoubleOrNull()
                                if (w != null && w in 30.0..300.0) {
                                    onUpdateProfile(profile.copy(weightKg = w))
                                }
                            },
                            label = { Text("Weight (kg)") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            singleLine = true,
                            modifier = Modifier.weight(1f)
                        )

                        OutlinedTextField(
                            value = targetWeightInput,
                            onValueChange = { input ->
                                targetWeightInput = input
                                val tw = input.toDoubleOrNull()
                                if (tw != null && tw in 30.0..300.0) {
                                    onUpdateProfile(profile.copy(targetWeightKg = tw))
                                }
                            },
                            label = { Text("Target (kg)") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            singleLine = true,
                            modifier = Modifier.weight(1f)
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        OutlinedTextField(
                            value = heightInput,
                            onValueChange = { input ->
                                heightInput = input
                                val h = input.toDoubleOrNull()
                                if (h != null && h in 100.0..250.0) {
                                    onUpdateProfile(profile.copy(heightCm = h))
                                }
                            },
                            label = { Text("Height (cm)") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            singleLine = true,
                            modifier = Modifier.weight(1f)
                        )

                        OutlinedTextField(
                            value = ageInput,
                            onValueChange = { input ->
                                ageInput = input
                                val a = input.toIntOrNull()
                                if (a != null && a in 12..120) {
                                    onUpdateProfile(profile.copy(age = a))
                                }
                            },
                            label = { Text("Age (yrs)") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            singleLine = true,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }

        // 4. Goals & Experience Level Selectors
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
                        text = "Training Goal",
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onSurface
                    )

                    val goals = listOf(
                        "Fat Loss & Muscle Retention",
                        "Strength & Hypertrophy",
                        "Body Recomposition",
                        "Metabolic Conditioning"
                    )

                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.selectableGroup()
                    ) {
                        goals.forEach { goal ->
                            FilterChip(
                                selected = profile.fitnessGoal.equals(goal, ignoreCase = true),
                                onClick = { onUpdateProfile(profile.copy(fitnessGoal = goal)) },
                                label = { Text(goal) },
                                modifier = Modifier
                                    .defaultMinSize(minHeight = 48.dp)
                                    .minimumInteractiveComponentSize()
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(4.dp))

                    Text(
                        text = "Experience Level",
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onSurface
                    )

                    val levels = listOf("Beginner", "Intermediate", "Advanced")
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .selectableGroup(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        levels.forEach { level ->
                            FilterChip(
                                selected = profile.experienceLevel.equals(level, ignoreCase = true),
                                onClick = { onUpdateProfile(profile.copy(experienceLevel = level)) },
                                label = { Text(level) },
                                modifier = Modifier
                                    .weight(1f)
                                    .defaultMinSize(minHeight = 48.dp)
                                    .minimumInteractiveComponentSize()
                            )
                        }
                    }
                }
            }
        }

        // 5. Biological Constraints & Injury Safety
        item {
            BiologicalConstraintsCard(
                profile = profile,
                onUpdateProfile = onUpdateProfile
            )
        }

        // 6. Dynamic Adaptive AI Recommendation Card
        item {
            AdaptiveAiRecommendationCard(
                uiState = uiState,
                onRequestAdaptation = onRequestAdaptation
            )
        }

        item {
            Spacer(modifier = Modifier.height(24.dp))
        }
    }
}

/**
 * BMI summary hero card.
 */
@Composable
fun BmiHeroCard(
    profile: UserProfile,
    modifier: Modifier = Modifier
) {
    Card(
        shape = ExpressiveShapes.Large,
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surfaceContainerHigh
        ),
        modifier = modifier
            .fillMaxWidth()
            .semantics(mergeDescendants = true) {
                contentDescription = "Body Mass Index: ${profile.bmiFormatted} BMI, Healthy Athletic Baseline. Weight ${profile.weightKg} kilograms, height ${profile.heightCm} centimeters."
            }
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(20.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = "Body Mass Index (BMI)",
                    style = MaterialTheme.typography.titleSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Text(
                    text = "${profile.bmiFormatted} BMI",
                    style = MaterialTheme.typography.displaySmall.copy(fontWeight = FontWeight.ExtraBold),
                    color = MaterialTheme.colorScheme.primary
                )
                Text(
                    text = "Healthy Athletic Baseline",
                    style = MaterialTheme.typography.labelMedium,
                    color = ExpressivePaletteTokens.NeonLime
                )
            }

            Surface(
                shape = ExpressiveShapes.Small,
                color = MaterialTheme.colorScheme.surfaceContainerHighest,
                modifier = Modifier.padding(start = 12.dp)
            ) {
                Text(
                    text = "${profile.weightKg}kg · ${profile.heightCm}cm",
                    style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                )
            }
        }
    }
}

/**
 * Biological constraints & injury contraindications safety card.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun BiologicalConstraintsCard(
    profile: UserProfile,
    onUpdateProfile: (UserProfile) -> Unit,
    modifier: Modifier = Modifier
) {
    val constraints = profile.constraints
    val commonInjuries = listOf(
        "Knee issue",
        "Lower back disc strain",
        "Rotator cuff tendinitis"
    )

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
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.HealthAndSafety,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.size(24.dp)
                )
                Text(
                    text = "Biological Constraints & Injury Safety",
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.semantics { heading() }
                )
            }

            Text(
                text = "Active injuries dynamically filter contraindicated exercises in routines (e.g. knee injuries replace barbell squats):",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                commonInjuries.forEach { injury ->
                    val hasInjury = constraints.injuries.any { it.contains(injury, ignoreCase = true) }
                    FilterChip(
                        selected = hasInjury,
                        onClick = {
                            val nextInjuries = if (hasInjury) {
                                constraints.injuries.filterNot { it.contains(injury, ignoreCase = true) }
                            } else {
                                constraints.injuries + injury
                            }
                            onUpdateProfile(
                                profile.copy(
                                    constraints = constraints.copy(injuries = nextInjuries)
                                )
                            )
                        },
                        label = { Text(injury) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = MaterialTheme.colorScheme.errorContainer,
                            selectedLabelColor = MaterialTheme.colorScheme.onErrorContainer
                        ),
                        modifier = Modifier
                            .defaultMinSize(minHeight = 48.dp)
                            .minimumInteractiveComponentSize()
                    )
                }
            }

            Text(
                text = "Sleep target: ${constraints.sleepTargetHours} hrs/night · Max Heart Rate: ${constraints.maxHeartRateBpm ?: 185} bpm",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.primary
            )
        }
    }
}

/**
 * Dynamic Adaptive AI recommendation protocol card.
 */
@Composable
fun AdaptiveAiRecommendationCard(
    uiState: ProfileUiState,
    onRequestAdaptation: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val result = uiState.adaptationResult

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
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.AutoAwesome,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(24.dp)
                    )
                    Text(
                        text = "Adaptive AI Protocol",
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }

                if (result != null) {
                    Surface(
                        shape = ExpressiveShapes.FullPill,
                        color = MaterialTheme.colorScheme.surfaceContainerHighest
                    ) {
                        Text(
                            text = if (result.isOfflineFallback) "Heuristic Engine"
                            else "Neural Engine",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                        )
                    }
                }
            }

            if (result != null) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = result.rationale,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )

                    Surface(
                        shape = ExpressiveShapes.Small,
                        color = MaterialTheme.colorScheme.surfaceContainerHighest,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Text(
                                text = "Workout: ${result.workoutAdjustment.recommendation}",
                                style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = "Nutrition: ${result.dietAdjustment.targetKcal} kcal · ${result.dietAdjustment.targetProteinG}g Protein · ${result.dietAdjustment.targetWaterL}L Fluid",
                                style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                                color = MaterialTheme.colorScheme.primary
                            )
                            Text(
                                text = "Focus: ${result.dietAdjustment.foodFocus}",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            } else {
                Text(
                    text = "Request AI analysis to adjust workout intensity, volume, and macronutrient partitioning based on your latest biometric profile.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            Button(
                onClick = { onRequestAdaptation("profile") },
                shape = ExpressiveShapes.Medium,
                enabled = !uiState.isAdapting,
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 48.dp)
                    .minimumInteractiveComponentSize()
            ) {
                if (uiState.isAdapting) {
                    CircularProgressIndicator(
                        strokeWidth = 2.dp,
                        modifier = Modifier.size(20.dp),
                        color = MaterialTheme.colorScheme.onPrimary
                    )
                    Spacer(modifier = Modifier.size(8.dp))
                    Text("Adapting Plan...")
                } else {
                    Icon(
                        imageVector = Icons.Default.Psychology,
                        contentDescription = null,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.size(8.dp))
                    Text("Request AI Adaptation", fontWeight = FontWeight.Bold)
                }
            }

            if (uiState.adaptationError != null) {
                Text(
                    text = uiState.adaptationError,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.error
                )
            }
        }
    }
}

@ThemePreviews
@Composable
private fun PersonalizationScreenPreview(
    @PreviewParameter(ProfileUiStatePreviewParameterProvider::class) uiState: ProfileUiState
) {
    RebyldTheme {
        PersonalizationScreen(
            uiState = uiState,
            onUpdateProfile = {},
            onRequestAdaptation = {}
        )
    }
}
