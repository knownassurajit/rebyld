package com.rebyld.app.data.model

import java.util.UUID

/**
 * Individual interactive glass / hydration slot representing a portion of the daily water target.
 */
data class WaterSlot(
    val index: Int,
    val volumeMl: Int = 375,
    val isFilled: Boolean = false,
    val loggedTimestamp: Long? = null
)

/**
 * Historical timestamped record of fluid intake.
 */
data class HydrationLogEntry(
    val id: String = UUID.randomUUID().toString(),
    val amountMl: Int,
    val timestamp: Long = System.currentTimeMillis()
)

/**
 * Complete daily hydration state with progress calculations and 8 interactive slots.
 */
data class HydrationState(
    val targetMl: Int = 3000,
    val loggedMl: Int = 0,
    val slots: List<WaterSlot> = createDefaultSlots(3000, 8),
    val history: List<HydrationLogEntry> = emptyList()
) {
    val progressFraction: Float
        get() = if (targetMl > 0) (loggedMl.toFloat() / targetMl).coerceIn(0f, 1f) else 0f

    val remainingMl: Int get() = (targetMl - loggedMl).coerceAtLeast(0)
    val percentageInt: Int get() = (progressFraction * 100).toInt()
    val filledSlotsCount: Int get() = slots.count { it.isFilled }
    val totalSlotsCount: Int get() = slots.size

    companion object {
        const val DEFAULT_TARGET_ML = 3000
        const val DEFAULT_SLOT_COUNT = 8

        fun createDefaultSlots(targetMl: Int = DEFAULT_TARGET_ML, count: Int = DEFAULT_SLOT_COUNT): List<WaterSlot> {
            val volumePerSlot = if (count > 0) targetMl / count else 375
            return List(count) { i ->
                WaterSlot(
                    index = i,
                    volumeMl = volumePerSlot,
                    isFilled = false
                )
            }
        }
    }
}
