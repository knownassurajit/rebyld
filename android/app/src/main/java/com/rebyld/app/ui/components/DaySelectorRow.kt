package com.rebyld.app.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.sizeIn
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.rebyld.app.ui.previews.FitnessPreviewData
import com.rebyld.app.ui.previews.ThemePreviews
import com.rebyld.app.ui.theme.ExpressiveShapes
import com.rebyld.app.ui.theme.RebyldMotion
import com.rebyld.app.ui.theme.RebyldTheme

/**
 * State model for DaySelector pill items.
 */
data class DaySelectorPillState(
    val dayId: String,
    val dayLabel: String,
    val isSelected: Boolean
)

/**
 * Horizontal 7-day selector row with spring-bounce selection kinetics,
 * minimum 48dp touch targets, and full TalkBack tab semantics.
 */
@Composable
fun DaySelectorRow(
    days: List<DaySelectorPillState>,
    onDaySelected: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .selectableGroup()
            .padding(horizontal = 8.dp, vertical = 4.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        days.forEach { day ->
            DayPill(
                day = day,
                onClick = { onDaySelected(day.dayId) }
            )
        }
    }
}

/**
 * Single day pill item with spring bounce indicator and >=48dp touch bounds.
 */
@Composable
fun DayPill(
    day: DaySelectorPillState,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val scale by animateFloatAsState(
        targetValue = if (day.isSelected) 1.08f else 1.0f,
        animationSpec = RebyldMotion.mediumBouncy(),
        label = "dayPillBounce"
    )

    val containerColor by animateColorAsState(
        targetValue = if (day.isSelected) {
            MaterialTheme.colorScheme.primary
        } else {
            MaterialTheme.colorScheme.surfaceContainerHigh
        },
        animationSpec = RebyldMotion.fastEffectsSpec(),
        label = "dayPillContainerColor"
    )

    val textColor by animateColorAsState(
        targetValue = if (day.isSelected) {
            MaterialTheme.colorScheme.onPrimary
        } else {
            MaterialTheme.colorScheme.onSurfaceVariant
        },
        animationSpec = RebyldMotion.fastEffectsSpec(),
        label = "dayPillTextColor"
    )

    val fullDayName = when (day.dayId.lowercase()) {
        "mon" -> "Monday"
        "tue" -> "Tuesday"
        "wed" -> "Wednesday"
        "thu" -> "Thursday"
        "fri" -> "Friday"
        "sat" -> "Saturday"
        "sun" -> "Sunday"
        else -> day.dayLabel
    }
    val semanticDescription =
        "$fullDayName, ${if (day.isSelected) "Selected" else "Not selected"}"

    Surface(
        modifier = modifier
            .scale(scale)
            .sizeIn(minWidth = 48.dp, minHeight = 48.dp)
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .minimumInteractiveComponentSize()
            .selectable(
                selected = day.isSelected,
                onClick = onClick,
                role = Role.Tab
            )
            .semantics {
                this.contentDescription = semanticDescription
            },
        shape = ExpressiveShapes.FullPill,
        color = containerColor
    ) {
        Box(
            modifier = Modifier
                .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                .padding(horizontal = 8.dp, vertical = 12.dp),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = day.dayLabel,
                style = MaterialTheme.typography.labelLarge,
                color = textColor
            )
        }
    }
}

@ThemePreviews
@Composable
private fun DaySelectorRowPreview() {
    RebyldTheme {
        Surface {
            DaySelectorRow(
                days = FitnessPreviewData.dayPills,
                onDaySelected = {}
            )
        }
    }
}
