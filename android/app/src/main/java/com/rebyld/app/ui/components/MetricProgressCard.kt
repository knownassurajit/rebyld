package com.rebyld.app.ui.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.tooling.preview.PreviewParameter
import androidx.compose.ui.unit.dp
import com.rebyld.app.ui.previews.MetricProgressCardPreviewParameterProvider
import com.rebyld.app.ui.previews.ThemePreviews
import com.rebyld.app.ui.theme.ExpressiveShapes
import com.rebyld.app.ui.theme.RebyldMotion
import com.rebyld.app.ui.theme.RebyldTheme

/**
 * State model for MetricProgressCard.
 * Encapsulates metric value, target, unit, fractional progress, and display formatting.
 */
data class MetricProgressCardState(
    val title: String,
    val currentValue: Int,
    val targetValue: Int,
    val unit: String
) {
    val progressFraction: Float
        get() = if (targetValue > 0) (currentValue.toFloat() / targetValue).coerceIn(0f, 1f) else 0f

    val percentageInt: Int
        get() = (progressFraction * 100).toInt()

    val displayString: String
        get() = "$currentValue / $targetValue $unit"
}

/**
 * Accessible, reusable fitness metric card with spring-animated progress,
 * >=48dp touch bounds, and TalkBack merged semantic descriptions.
 */
@Composable
fun MetricProgressCard(
    state: MetricProgressCardState,
    modifier: Modifier = Modifier,
    accentColor: Color = MaterialTheme.colorScheme.primary,
    onClick: (() -> Unit)? = null,
    icon: @Composable (() -> Unit)? = null
) {
    val animatedProgress by animateFloatAsState(
        targetValue = state.progressFraction,
        animationSpec = RebyldMotion.noBouncy(),
        label = "metricProgressAnimation"
    )

    val talkBackAnnouncement =
        "${state.title}, ${state.currentValue} of ${state.targetValue} completed, ${state.percentageInt}%"

    val clickableModifier = if (onClick != null) {
        Modifier.clickable(role = Role.Button, onClick = onClick)
    } else {
        Modifier
    }

    Card(
        modifier = modifier
            .fillMaxWidth()
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .minimumInteractiveComponentSize()
            .then(clickableModifier)
            .semantics(mergeDescendants = true) {
                contentDescription = talkBackAnnouncement
            },
        shape = ExpressiveShapes.Medium,
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surfaceContainer
        )
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = state.title,
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = state.displayString,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                if (icon != null) {
                    icon()
                } else {
                    Text(
                        text = "${state.percentageInt}%",
                        style = MaterialTheme.typography.labelLarge,
                        color = accentColor
                    )
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            LinearProgressIndicator(
                progress = { animatedProgress },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(8.dp)
                    .clip(ExpressiveShapes.FullPill),
                color = accentColor,
                trackColor = MaterialTheme.colorScheme.surfaceVariant,
                strokeCap = StrokeCap.Round
            )
        }
    }
}

@ThemePreviews
@Composable
private fun MetricProgressCardPreview(
    @PreviewParameter(MetricProgressCardPreviewParameterProvider::class) state: MetricProgressCardState
) {
    RebyldTheme {
        Surface {
            MetricProgressCard(
                state = state,
                modifier = Modifier.padding(16.dp),
                onClick = {}
            )
        }
    }
}
