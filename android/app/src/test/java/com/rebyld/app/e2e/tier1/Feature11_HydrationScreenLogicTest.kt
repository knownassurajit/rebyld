package com.rebyld.app.e2e.tier1

import com.rebyld.app.data.repository.FitnessRepository
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.TestScope
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

/**
 * Tier 1 - Feature 11: Hydration Screen & Fluid Tracking Test
 * Requirement: ORIGINAL_REQUEST §R1; PROJECT.md §Feature 11; TEST_INFRA.md §Feature 11
 */
@OptIn(ExperimentalCoroutinesApi::class)
class Feature11_HydrationScreenLogicTest {

    private lateinit var repository: FitnessRepository
    private val testDispatcher = StandardTestDispatcher()
    private val testScope = TestScope(testDispatcher)

    @Before
    fun setup() {
        repository = FitnessRepository(dataStore = null, scope = testScope)
    }

    @Test
    fun testT1_F11_01_QuickAdd250ml() {
        assertEquals(0, repository.getHydrationState().value.loggedMl)
        repository.logWater(250)
        assertEquals(250, repository.getHydrationState().value.loggedMl)
        assertEquals(2750, repository.getHydrationState().value.remainingMl)
    }

    @Test
    fun testT1_F11_02_QuickAdd500ml() {
        assertEquals(0, repository.getHydrationState().value.loggedMl)
        repository.logWater(500)
        assertEquals(500, repository.getHydrationState().value.loggedMl)
        assertEquals(2500, repository.getHydrationState().value.remainingMl)
    }

    @Test
    fun testT1_F11_03_CustomMlLogging() {
        assertEquals(0, repository.getHydrationState().value.loggedMl)
        val customAmount = 350
        repository.logWater(customAmount)
        assertEquals(350, repository.getHydrationState().value.loggedMl)
        assertEquals(2650, repository.getHydrationState().value.remainingMl)
    }

    @Test
    fun testT1_F11_04_Interactive8SlotGlasses() {
        val state = repository.getHydrationState().value
        assertEquals(8, state.slots.size)

        // Toggle each slot on then off
        for (i in 0 until 8) {
            assertFalse(repository.getHydrationState().value.slots[i].isFilled)
            repository.toggleWaterSlot(i)
            assertTrue("Slot $i should be filled", repository.getHydrationState().value.slots[i].isFilled)
            repository.toggleWaterSlot(i)
            assertFalse("Slot $i should be unfilled", repository.getHydrationState().value.slots[i].isFilled)
        }
    }

    @Test
    fun testT1_F11_05_HydrationSleepArcMetric() {
        // Sleep arc pacing: front-load 70% before evening, 30% remainder
        val initial = repository.getHydrationState().value
        val daylightTarget = (initial.targetMl * 0.70).toInt()
        repository.logWater(1500)
        val updated = repository.getHydrationState().value
        val remainingToDaylight = (daylightTarget - updated.loggedMl).coerceAtLeast(0)
        assertEquals(600, remainingToDaylight)
        assertTrue("Logged volume must be tracked accurately against daylight goal", updated.loggedMl < daylightTarget)

        // Verify out-of-order slot preservation
        repository.toggleWaterSlot(6)
        assertTrue(repository.getHydrationState().value.slots[6].isFilled)
        repository.logWater(250)
        assertTrue("Manually filled slot 6 must be preserved after quick log", repository.getHydrationState().value.slots[6].isFilled)
    }
}
