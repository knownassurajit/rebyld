package com.rebyld.app.ui.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.tooling.preview.PreviewParameter
import androidx.compose.ui.unit.dp
import com.rebyld.app.ui.previews.RestTimerPreviewParameterProvider
import com.rebyld.app.ui.previews.ThemePreviews
import com.rebyld.app.ui.theme.ExpressiveShapes
import com.rebyld.app.ui.theme.ExpressiveTypographyTokens
import com.rebyld.app.ui.theme.RebyldMotion
import com.rebyld.app.ui.theme.RebyldTheme

/**
 * State model for RestTimer.
 * Formats time as MM:SS and calculates elapsed seconds and remaining fraction.
 */
data class RestTimerState(
    val totalSeconds: Int = 90,
    val remainingSeconds: Int = 90,
    val isRunning: Boolean = false
) {
    val elapsedSeconds: Int get() = (totalSeconds - remainingSeconds).coerceAtLeast(0)

    val progressFraction: Float
        get() = if (totalSeconds > 0) (remainingSeconds.toFloat() / totalSeconds).coerceIn(0f, 1f) else 0f

    val formattedTime: String
        get() = String.format("%02d:%02d", remainingSeconds / 60, remainingSeconds % 60)
}

/**
 * Visual content for the rest timer, featuring circular spring progress
 * and large athletic typography.
 */
@Composable
fun RestTimerContent(
    state: RestTimerState,
    onPauseToggle: () -> Unit,
    onSkip: () -> Unit,
    onReset: () -> Unit,
    modifier: Modifier = Modifier,
    onHapticFeedback: (() -> Unit)? = null
) {
    val animatedProgress by animateFloatAsState(
        targetValue = state.progressFraction,
        animationSpec = RebyldMotion.noBouncy(),
        label = "restTimerProgress"
    )

    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Text(
            text = "Rest Interval",
            style = MaterialTheme.typography.titleLarge,
            color = MaterialTheme.colorScheme.onSurface
        )

        Spacer(modifier = Modifier.height(24.dp))

        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .size(180.dp)
                .semantics(mergeDescendants = true) {
                    contentDescription = "Rest timer: ${state.formattedTime} remaining"
                }
        ) {
            // Background track
            CircularProgressIndicator(
                progress = { 1f },
                modifier = Modifier.size(180.dp),
                color = MaterialTheme.colorScheme.surfaceVariant,
                strokeWidth = 10.dp,
                trackColor = MaterialTheme.colorScheme.surfaceVariant
            )

            // Animated progress ring
            CircularProgressIndicator(
                progress = { animatedProgress },
                modifier = Modifier.size(180.dp),
                color = MaterialTheme.colorScheme.primary,
                strokeWidth = 10.dp,
                strokeCap = StrokeCap.Round
            )

            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    text = state.formattedTime,
                    style = ExpressiveTypographyTokens.TimerDisplay,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = if (state.isRunning) "RECOVER" else if (state.remainingSeconds == 0) "GO!" else "PAUSED",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.primary
                )
            }
        }

        Spacer(modifier = Modifier.height(24.dp))

        // Action buttons with minimum 48dp touch bounds
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceEvenly,
            verticalAlignment = Alignment.CenterVertically
        ) {
            FilledTonalButton(
                onClick = {
                    onHapticFeedback?.invoke()
                    onReset()
                },
                modifier = Modifier
                    .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                    .minimumInteractiveComponentSize(),
                shape = ExpressiveShapes.Small
            ) {
                Icon(Icons.Default.Refresh, contentDescription = null)
                Spacer(modifier = Modifier.width(4.dp))
                Text("Reset")
            }

            Button(
                onClick = {
                    onHapticFeedback?.invoke()
                    onPauseToggle()
                },
                modifier = Modifier
                    .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                    .minimumInteractiveComponentSize(),
                shape = ExpressiveShapes.Small,
                colors = ButtonDefaults.buttonColors(
                    containerColor = MaterialTheme.colorScheme.primary,
                    contentColor = MaterialTheme.colorScheme.onPrimary
                )
            ) {
                Icon(
                    imageVector = if (state.isRunning) Icons.Default.Pause else Icons.Default.PlayArrow,
                    contentDescription = null
                )
                Spacer(modifier = Modifier.width(4.dp))
                Text(if (state.isRunning) "Pause" else "Start")
            }

            OutlinedButton(
                onClick = {
                    onHapticFeedback?.invoke()
                    onSkip()
                },
                modifier = Modifier
                    .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                    .minimumInteractiveComponentSize(),
                shape = ExpressiveShapes.Small
            ) {
                Icon(Icons.Default.SkipNext, contentDescription = null)
                Spacer(modifier = Modifier.width(4.dp))
                Text("Skip")
            }
        }
    }
}

/**
 * Modal Rest Timer Dialog.
 */
@Composable
fun RestTimerDialog(
    state: RestTimerState,
    onDismiss: () -> Unit,
    onPauseToggle: () -> Unit,
    onSkip: () -> Unit,
    onReset: () -> Unit,
    modifier: Modifier = Modifier,
    onHapticFeedback: (() -> Unit)? = null
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            TextButton(
                onClick = onDismiss,
                modifier = Modifier
                    .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                    .minimumInteractiveComponentSize()
            ) {
                Text("Close")
            }
        },
        text = {
            RestTimerContent(
                state = state,
                onPauseToggle = onPauseToggle,
                onSkip = onSkip,
                onReset = onReset,
                onHapticFeedback = onHapticFeedback
            )
        },
        shape = ExpressiveShapes.Large,
        containerColor = MaterialTheme.colorScheme.surfaceContainer,
        modifier = modifier
    )
}

@ThemePreviews
@Composable
private fun RestTimerContentPreview(
    @PreviewParameter(RestTimerPreviewParameterProvider::class) state: RestTimerState
) {
    RebyldTheme {
        Surface {
            RestTimerContent(
                state = state,
                onPauseToggle = {},
                onSkip = {},
                onReset = {}
            )
        }
    }
}
