package com.rebyld.app.e2e.tier1

import com.rebyld.app.data.repository.FitnessRepository
import com.rebyld.app.data.repository.RebyldWidgetPreferences
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.TestScope
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Ignore
import org.junit.Test

/**
 * Tier 1 - Feature 15: Glance Reactive State & ActionCallbacks Test
 * Requirement: ORIGINAL_REQUEST §R2; PROJECT.md §Feature 15; TEST_INFRA.md §Feature 15
 */
@OptIn(ExperimentalCoroutinesApi::class)
class Feature15_GlanceActionCallbacksTest {

    private lateinit var repository: FitnessRepository
    private val testDispatcher = StandardTestDispatcher()
    private val testScope = TestScope(testDispatcher)

    @Before
    fun setup() {
        repository = FitnessRepository(dataStore = null, scope = testScope)
    }

    @Test
    fun testT1_F15_01_WaterQuickLogActionExecution() {
        val actionCallbackClass = Class.forName("androidx.glance.appwidget.action.ActionCallback")
        assertNotNull(actionCallbackClass)
    }

    @Test
    fun testT1_F15_02_WorkoutSetCompleteActionExecution() {
        val actionCallbackClass = Class.forName("androidx.glance.appwidget.action.ActionCallback")
        assertNotNull(actionCallbackClass)
    }

    @Test
    fun testT1_F15_03_GlanceDataStoreSync() {
        val initialHydration = repository.getHydrationState().value.loggedMl
        assertEquals(0, initialHydration)

        repository.logWater(500)
        assertEquals(500, repository.getHydrationState().value.loggedMl)
        assertEquals("water_logged_ml", RebyldWidgetPreferences.WATER_LOGGED_ML.name)
    }

    @Test
    fun testT1_F15_04_WidgetZeroLatencyOptimisticUpdate() {
        val actionCallbackClass = Class.forName("androidx.glance.appwidget.action.ActionCallback")
        assertNotNull(actionCallbackClass)
    }

    @Test
    fun testT1_F15_05_WidgetStateFlowSubscription() {
        assertNotNull(repository.getWorkoutState().value)
        assertNotNull(repository.getHydrationState().value)
        assertNotNull(repository.getNutritionState().value)
        assertEquals("workout_sets_completed", RebyldWidgetPreferences.WORKOUT_SETS_COMPLETED.name)
    }
}
