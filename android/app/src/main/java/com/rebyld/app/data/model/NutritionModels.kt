package com.rebyld.app.data.model

import java.util.UUID

/**
 * Supported dietary plans in Rebyld.
 */
enum class NutritionPlanType(val displayName: String, val description: String) {
    PLAN_A_HIGH_CARB(
        displayName = "Plan A: High Carb Performance",
        description = "Higher carbohydrate allocation for high-volume training days to saturate muscle glycogen and sustain heavy lifts."
    ),
    PLAN_B_BALANCED(
        displayName = "Plan B: Balanced Recomposition",
        description = "Even macronutrient distribution with elevated healthy fats and sustained protein for steady fat loss and satiety."
    )
}

/**
 * Macronutrient target profile.
 */
data class MacroTargets(
    val caloriesKcal: Int,
    val proteinGrams: Int,
    val carbsGrams: Int,
    val fatGrams: Int
) {
    operator fun plus(other: MacroTargets): MacroTargets = MacroTargets(
        caloriesKcal = this.caloriesKcal + other.caloriesKcal,
        proteinGrams = this.proteinGrams + other.proteinGrams,
        carbsGrams = this.carbsGrams + other.carbsGrams,
        fatGrams = this.fatGrams + other.fatGrams
    )
}

/**
 * Scheduled meal timeline entry.
 */
data class MealItem(
    val id: String = UUID.randomUUID().toString(),
    val title: String,
    val scheduledTime: String,
    val caloriesKcal: Int,
    val proteinGrams: Int,
    val carbsGrams: Int,
    val fatGrams: Int,
    val isCompleted: Boolean = false,
    val description: String = ""
)

/**
 * Complete daily nutrition state including active plan, macro goals, logged intake, and meals.
 */
data class NutritionState(
    val selectedPlan: NutritionPlanType = NutritionPlanType.PLAN_B_BALANCED,
    val targetMacros: MacroTargets = NutritionDefaults.PLAN_B_TARGETS,
    val loggedMacros: MacroTargets = MacroTargets(0, 0, 0, 0),
    val meals: List<MealItem> = emptyList()
) {
    val caloriesRemaining: Int get() = (targetMacros.caloriesKcal - loggedMacros.caloriesKcal).coerceAtLeast(0)
    val proteinRemaining: Int get() = (targetMacros.proteinGrams - loggedMacros.proteinGrams).coerceAtLeast(0)
    val carbsRemaining: Int get() = (targetMacros.carbsGrams - loggedMacros.carbsGrams).coerceAtLeast(0)
    val fatRemaining: Int get() = (targetMacros.fatGrams - loggedMacros.fatGrams).coerceAtLeast(0)

    val calorieProgressFraction: Float
        get() = if (targetMacros.caloriesKcal > 0) (loggedMacros.caloriesKcal.toFloat() / targetMacros.caloriesKcal).coerceIn(0f, 1f) else 0f

    val proteinProgressFraction: Float
        get() = if (targetMacros.proteinGrams > 0) (loggedMacros.proteinGrams.toFloat() / targetMacros.proteinGrams).coerceIn(0f, 1f) else 0f

    val carbsProgressFraction: Float
        get() = if (targetMacros.carbsGrams > 0) (loggedMacros.carbsGrams.toFloat() / targetMacros.carbsGrams).coerceIn(0f, 1f) else 0f

    val fatProgressFraction: Float
        get() = if (targetMacros.fatGrams > 0) (loggedMacros.fatGrams.toFloat() / targetMacros.fatGrams).coerceIn(0f, 1f) else 0f

    val completedMealsCount: Int get() = meals.count { it.isCompleted }
    val totalMealsCount: Int get() = meals.size
}

/**
 * Default nutrition targets and meal plans for Rebyld.
 */
object NutritionDefaults {

    val PLAN_A_TARGETS = MacroTargets(
        caloriesKcal = 2450,
        proteinGrams = 175,
        carbsGrams = 310,
        fatGrams = 55
    )

    val PLAN_B_TARGETS = MacroTargets(
        caloriesKcal = 2150,
        proteinGrams = 180,
        carbsGrams = 195,
        fatGrams = 72
    )

    fun createDefaultMeals(plan: NutritionPlanType): List<MealItem> {
        return when (plan) {
            NutritionPlanType.PLAN_A_HIGH_CARB -> listOf(
                MealItem(
                    id = "meal_1",
                    title = "Pre-Workout Rolled Oats & Whey",
                    scheduledTime = "07:30 AM",
                    caloriesKcal = 550,
                    proteinGrams = 42,
                    carbsGrams = 75,
                    fatGrams = 10,
                    description = "Rolled oats, 1 scoop whey isolate, blueberries, honey and cinnamon."
                ),
                MealItem(
                    id = "meal_2",
                    title = "Post-Lift Jasmine Rice & Chicken",
                    scheduledTime = "11:30 AM",
                    caloriesKcal = 650,
                    proteinGrams = 52,
                    carbsGrams = 85,
                    fatGrams = 12,
                    description = "200g grilled chicken breast, 1.5 cups jasmine rice, steamed asparagus."
                ),
                MealItem(
                    id = "meal_3",
                    title = "Afternoon Rice Cakes & Protein Shake",
                    scheduledTime = "03:30 PM",
                    caloriesKcal = 350,
                    proteinGrams = 32,
                    carbsGrams = 45,
                    fatGrams = 5,
                    description = "4 plain rice cakes with banana slices and 1 scoop protein in water."
                ),
                MealItem(
                    id = "meal_4",
                    title = "Dinner: Sweet Potato & Lean Flank Steak",
                    scheduledTime = "07:30 PM",
                    caloriesKcal = 650,
                    proteinGrams = 42,
                    carbsGrams = 80,
                    fatGrams = 18,
                    description = "Roasted sweet potato, 180g lean flank steak, baby spinach & olive oil drizzle."
                ),
                MealItem(
                    id = "meal_5",
                    title = "Night Casein / Greek Yogurt Pudding",
                    scheduledTime = "09:45 PM",
                    caloriesKcal = 250,
                    proteinGrams = 28,
                    carbsGrams = 25,
                    fatGrams = 4,
                    description = "0% non-fat Greek yogurt whipped with casein and mixed strawberries."
                )
            )

            NutritionPlanType.PLAN_B_BALANCED -> listOf(
                MealItem(
                    id = "meal_1",
                    title = "Pastured Eggs, Avocado & Sourdough",
                    scheduledTime = "08:00 AM",
                    caloriesKcal = 520,
                    proteinGrams = 36,
                    carbsGrams = 40,
                    fatGrams = 24,
                    description = "3 whole eggs scrambled, 1 slice artisanal sourdough, 1/2 sliced avocado."
                ),
                MealItem(
                    id = "meal_2",
                    title = "Wild Salmon & Quinoa Bowl",
                    scheduledTime = "12:30 PM",
                    caloriesKcal = 580,
                    proteinGrams = 46,
                    carbsGrams = 48,
                    fatGrams = 22,
                    description = "180g pan-seared wild salmon fillet, 1 cup cooked quinoa, broccoli florets."
                ),
                MealItem(
                    id = "meal_3",
                    title = "Cottage Cheese, Almonds & Berries",
                    scheduledTime = "04:00 PM",
                    caloriesKcal = 320,
                    proteinGrams = 30,
                    carbsGrams = 22,
                    fatGrams = 12,
                    description = "Low-fat cottage cheese cup with raw almonds and organic blueberries."
                ),
                MealItem(
                    id = "meal_4",
                    title = "Grass-Fed Beef Sirloin & Roasted Veggies",
                    scheduledTime = "07:45 PM",
                    caloriesKcal = 560,
                    proteinGrams = 48,
                    carbsGrams = 45,
                    fatGrams = 18,
                    description = "Lean sirloin steak, roasted zucchini, bell peppers and small baked potato."
                ),
                MealItem(
                    id = "meal_5",
                    title = "Night Magnesium Herbal Tea & Whey",
                    scheduledTime = "10:00 PM",
                    caloriesKcal = 170,
                    proteinGrams = 25,
                    carbsGrams = 5,
                    fatGrams = 2,
                    description = "Chamomile tea, 1 scoop micellar casein or whey with magnesium bisglycinate."
                )
            )
        }
    }

    fun createInitialState(plan: NutritionPlanType = NutritionPlanType.PLAN_B_BALANCED): NutritionState {
        val targets = if (plan == NutritionPlanType.PLAN_A_HIGH_CARB) PLAN_A_TARGETS else PLAN_B_TARGETS
        return NutritionState(
            selectedPlan = plan,
            targetMacros = targets,
            loggedMacros = MacroTargets(0, 0, 0, 0),
            meals = createDefaultMeals(plan)
        )
    }
}
