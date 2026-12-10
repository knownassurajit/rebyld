package com.rebyld.app.ui.screens

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Restaurant
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.PreviewParameter
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.rebyld.app.data.model.MealItem
import com.rebyld.app.data.model.NutritionPlanType
import com.rebyld.app.ui.components.MetricProgressCard
import com.rebyld.app.ui.previews.NutritionUiStatePreviewParameterProvider
import com.rebyld.app.ui.previews.ThemePreviews
import com.rebyld.app.ui.theme.RebyldTheme
import com.rebyld.app.ui.theme.ExpressivePaletteTokens
import com.rebyld.app.ui.theme.ExpressiveShapes
import com.rebyld.app.ui.theme.RebyldMotion
import com.rebyld.app.ui.viewmodel.FitnessViewModel
import com.rebyld.app.ui.viewmodel.NutritionUiState

/**
 * Stateful container for NutritionScreen.
 */
@Composable
fun NutritionScreenContainer(
    viewModel: FitnessViewModel,
    modifier: Modifier = Modifier
) {
    val uiState by viewModel.nutritionUiState.collectAsStateWithLifecycle()

    NutritionScreen(
        uiState = uiState,
        onSelectPlan = viewModel::selectNutritionPlan,
        onToggleMeal = viewModel::toggleMealCompleted,
        modifier = modifier
    )
}

/**
 * Stateless presentational composable for NutritionScreen.
 */
@Composable
fun NutritionScreen(
    uiState: NutritionUiState,
    onSelectPlan: (NutritionPlanType) -> Unit,
    onToggleMeal: (String) -> Unit,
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
                    text = "Nutrition & Fuel Pacing",
                    style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.semantics { heading() }
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "Timed macronutrient partitioning and anabolic fuel distribution",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        // 2. Plan A / Plan B Selector
        item {
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = "Dietary Strategy",
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .selectableGroup(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    FilterChip(
                        selected = uiState.selectedPlan == NutritionPlanType.PLAN_A_HIGH_CARB,
                        onClick = { onSelectPlan(NutritionPlanType.PLAN_A_HIGH_CARB) },
                        label = { Text("Plan A: High Carb (2,450 kcal)") },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = MaterialTheme.colorScheme.primaryContainer,
                            selectedLabelColor = MaterialTheme.colorScheme.onPrimaryContainer
                        ),
                        modifier = Modifier
                            .weight(1f)
                            .defaultMinSize(minHeight = 48.dp)
                            .minimumInteractiveComponentSize()
                    )

                    FilterChip(
                        selected = uiState.selectedPlan == NutritionPlanType.PLAN_B_BALANCED,
                        onClick = { onSelectPlan(NutritionPlanType.PLAN_B_BALANCED) },
                        label = { Text("Plan B: Balanced (2,150 kcal)") },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = MaterialTheme.colorScheme.secondaryContainer,
                            selectedLabelColor = MaterialTheme.colorScheme.onSecondaryContainer
                        ),
                        modifier = Modifier
                            .weight(1f)
                            .defaultMinSize(minHeight = 48.dp)
                            .minimumInteractiveComponentSize()
                    )
                }
            }
        }

        // 3. Calorie Hero Gauge Card
        item {
            CalorieHeroCard(uiState = uiState)
        }

        // 4. Macronutrient Breakdown Cards
        item {
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = "Macronutrient Targets",
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.semantics { heading() }
                )

                MetricProgressCard(
                    state = uiState.proteinCardState,
                    accentColor = ExpressivePaletteTokens.EnergeticCoral,
                    modifier = Modifier.fillMaxWidth()
                )

                MetricProgressCard(
                    state = uiState.carbsCardState,
                    accentColor = ExpressivePaletteTokens.ElectricCyan,
                    modifier = Modifier.fillMaxWidth()
                )

                MetricProgressCard(
                    state = uiState.fatCardState,
                    accentColor = ExpressivePaletteTokens.NeonLime,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        // 5. Scheduled Meal Timeline
        item {
            Text(
                text = "Chronological Meal Timeline (${uiState.completedMealsCount}/${uiState.totalMealsCount})",
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                color = MaterialTheme.colorScheme.onSurface,
                modifier = Modifier.semantics { heading() }
            )
        }

        items(uiState.meals, key = { it.id }) { meal ->
            MealCard(
                meal = meal,
                onToggle = { onToggleMeal(meal.id) }
            )
        }

        item {
            Spacer(modifier = Modifier.height(24.dp))
        }
    }
}

/**
 * Calorie Hero progress gauge card.
 */
@Composable
fun CalorieHeroCard(
    uiState: NutritionUiState,
    modifier: Modifier = Modifier
) {
    val animatedProgress by animateFloatAsState(
        targetValue = uiState.calorieProgressFraction.coerceIn(0f, 1f),
        animationSpec = RebyldMotion.noBouncy(),
        label = "calorieProgressAnimation"
    )

    Card(
        shape = ExpressiveShapes.Large,
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surfaceContainerHigh
        ),
        modifier = modifier
            .fillMaxWidth()
            .semantics(mergeDescendants = true) {
                contentDescription = "Energy balance: ${uiState.loggedMacros.caloriesKcal} of ${uiState.targetMacros.caloriesKcal} kcal consumed, ${if (uiState.caloriesRemaining >= 0) "${uiState.caloriesRemaining} kcal remaining" else "${-uiState.caloriesRemaining} kcal over budget"}."
            }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = "Energy Balance",
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = if (uiState.caloriesRemaining >= 0)
                            "${uiState.caloriesRemaining} kcal remaining"
                        else
                            "${-uiState.caloriesRemaining} kcal over budget",
                        style = MaterialTheme.typography.bodySmall,
                        color = if (uiState.caloriesRemaining >= 0)
                            MaterialTheme.colorScheme.onSurfaceVariant
                        else
                            ExpressivePaletteTokens.EnergeticCoral
                    )
                }

                Text(
                    text = "${uiState.loggedMacros.caloriesKcal} / ${uiState.targetMacros.caloriesKcal} kcal",
                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.ExtraBold),
                    color = MaterialTheme.colorScheme.primary
                )
            }

            LinearProgressIndicator(
                progress = { animatedProgress },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(10.dp)
                    .clip(ExpressiveShapes.FullPill),
                color = MaterialTheme.colorScheme.primary,
                trackColor = MaterialTheme.colorScheme.surfaceContainerHighest
            )
        }
    }
}

/**
 * Individual Meal checklist card with macro pill and accessible completion checkbox.
 */
@Composable
fun MealCard(
    meal: MealItem,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier
) {
    val statusText = if (meal.isCompleted) "Eaten" else "Not eaten"

    Surface(
        shape = ExpressiveShapes.Medium,
        color = if (meal.isCompleted)
            MaterialTheme.colorScheme.surfaceContainerHigh
        else
            MaterialTheme.colorScheme.surfaceContainer,
        modifier = modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 48.dp)
            .minimumInteractiveComponentSize()
            .toggleable(
                value = meal.isCompleted,
                onValueChange = { onToggle() },
                role = Role.Checkbox
            )
            .semantics(mergeDescendants = true) {
                stateDescription = statusText
                contentDescription = "${meal.title}, ${meal.scheduledTime}, ${meal.caloriesKcal} kcal"
            }
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Surface(
                        shape = com.rebyld.app.ui.theme.ExpressiveShapes.FullPill,
                        color = MaterialTheme.colorScheme.surfaceContainerHigh
                    ) {
                        Text(
                            text = meal.scheduledTime,
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                        )
                    }
                    Text(
                        text = meal.title,
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }

                Text(
                    text = meal.description,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                Text(
                    text = "${meal.caloriesKcal} kcal · ${meal.proteinGrams}g P · ${meal.carbsGrams}g C · ${meal.fatGrams}g F",
                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                    color = MaterialTheme.colorScheme.primary
                )
            }

            Spacer(modifier = Modifier.width(12.dp))

            // Checkbox Indicator
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .clip(CircleShape)
                    .background(
                        if (meal.isCompleted) ExpressivePaletteTokens.NeonLime
                        else MaterialTheme.colorScheme.surfaceContainerHighest
                    ),
                contentAlignment = Alignment.Center
            ) {
                if (meal.isCompleted) {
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

@ThemePreviews
@Composable
private fun NutritionScreenPreview(
    @PreviewParameter(NutritionUiStatePreviewParameterProvider::class) uiState: NutritionUiState
) {
    RebyldTheme {
        NutritionScreen(
            uiState = uiState,
            onSelectPlan = {},
            onToggleMeal = {}
        )
    }
}
