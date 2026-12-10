package com.rebyld.app.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Shapes
import androidx.compose.ui.unit.dp

/**
 * Shape scale tokens adhering to Material 3 Expressive guidelines.
 * Spans from ExtraSmall (4dp) up to Full Pill (percent 50 / 999dp).
 */
val Shapes = Shapes(
    extraSmall = RoundedCornerShape(4.dp),
    small = RoundedCornerShape(8.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(24.dp),
    extraLarge = RoundedCornerShape(32.dp)
)

/**
 * Expressive Shape Tokens with discrete radii and pill/sharp variations.
 */
object ExpressiveShapes {
    val SharpRadius = 0.dp
    val ExtraSmallRadius = 4.dp
    val SmallRadius = 8.dp
    val MediumRadius = 16.dp
    val LargeRadius = 24.dp
    val ExtraLargeRadius = 32.dp
    val FullPillRadius = 999.dp

    val Sharp = RoundedCornerShape(SharpRadius)
    val ExtraSmall = RoundedCornerShape(ExtraSmallRadius)
    val Small = RoundedCornerShape(SmallRadius)
    val Medium = RoundedCornerShape(MediumRadius)
    val Large = RoundedCornerShape(LargeRadius)
    val ExtraLarge = RoundedCornerShape(ExtraLargeRadius)
    val FullPill = RoundedCornerShape(percent = 50)
    val FullPillDp = RoundedCornerShape(FullPillRadius)
}
