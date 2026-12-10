package com.rebyld.app.data.model

import java.util.UUID

/**
 * Type of set performed in an exercise.
 */
enum class SetType {
    WARMUP,
    WORKING,
    DROP
}

/**
 * Intensity mode for adjusting volume, load, and rest periods.
 */
enum class IntensityMode {
    STANDARD,
    OVERLOAD,
    DELOAD
}

/**
 * Available equipment environment filtering for exercises.
 */
enum class EquipmentMode {
    FULL_GYM,
    DUMBBELL_ONLY,
    BODYWEIGHT
}

/**
 * Exercise cadence defined as eccentric-pause-concentric-hold phases in seconds.
 */
data class Tempo(
    val eccentric: Int = 2,
    val pause: Int = 1,
    val concentric: Int = 2,
    val hold: Int = 0
) {
    val displayString: String get() = "$eccentric-$pause-$concentric-$hold"
}

/**
 * Single set of an exercise.
 */
data class WorkoutSet(
    val id: String = UUID.randomUUID().toString(),
    val setNumber: Int,
    val type: SetType = SetType.WORKING,
    val targetReps: Int = 10,
    val actualReps: Int? = null,
    val weightKg: Double = 0.0,
    val isCompleted: Boolean = false,
    val restSeconds: Int = 90,
    val baseWeightKg: Double = weightKg,
    val baseTargetReps: Int = targetReps
)

/**
 * Exercise model containing technique cues, tempo, equipment requirement, and sets.
 */
data class Exercise(
    val id: String,
    val name: String,
    val targetMuscles: List<String> = emptyList(),
    val equipment: EquipmentMode = EquipmentMode.FULL_GYM,
    val tempo: Tempo = Tempo(),
    val sets: List<WorkoutSet> = emptyList(),
    val cues: String = "",
    val mistakesToAvoid: String = "",
    val videoUrl: String? = null,
    val notes: String = ""
) {
    val isCompleted: Boolean get() = sets.isNotEmpty() && sets.all { it.isCompleted }
    val completedSetsCount: Int get() = sets.count { it.isCompleted }
    val totalSetsCount: Int get() = sets.size
}

/**
 * Plan for a specific training or rest day within a 7-day weekly split.
 */
data class WorkoutDayPlan(
    val dayId: String,
    val dayName: String,
    val splitTitle: String,
    val focus: String,
    val isRestDay: Boolean = false,
    val exercises: List<Exercise> = emptyList(),
    val equipmentFilter: EquipmentMode = EquipmentMode.FULL_GYM,
    val intensityMode: IntensityMode = IntensityMode.STANDARD,
    val injuryFilter: List<String> = emptyList()
) {
    /**
     * Exercises filtered by equipment mode and injury constraints.
     */
    val filteredExercises: List<Exercise>
        get() = exercises.filter { exercise ->
            val matchesEquipment = when (equipmentFilter) {
                EquipmentMode.FULL_GYM -> true
                EquipmentMode.DUMBBELL_ONLY -> exercise.equipment == EquipmentMode.DUMBBELL_ONLY || exercise.equipment == EquipmentMode.BODYWEIGHT
                EquipmentMode.BODYWEIGHT -> exercise.equipment == EquipmentMode.BODYWEIGHT
            }
            if (!matchesEquipment) return@filter false

            if (injuryFilter.isEmpty()) return@filter true

            val hasKneeInjury = injuryFilter.any { it.contains("knee", ignoreCase = true) }
            val hasBackInjury = injuryFilter.any { it.contains("back", ignoreCase = true) }
            val hasShoulderInjury = injuryFilter.any { it.contains("shoulder", ignoreCase = true) }

            val nameLower = exercise.name.lowercase()

            if (hasKneeInjury) {
                if (nameLower.contains("squat") || nameLower.contains("lunge") || nameLower.contains("leg extension")) {
                    return@filter false
                }
            }
            if (hasBackInjury) {
                if (nameLower.contains("deadlift") || nameLower.contains("barbell row") || nameLower.contains("good morning")) {
                    return@filter false
                }
            }
            if (hasShoulderInjury) {
                if (nameLower.contains("overhead press") || nameLower.contains("military press") || nameLower.contains("shoulder press")) {
                    return@filter false
                }
            }

            true
        }

    val totalSets: Int get() = filteredExercises.sumOf { it.totalSetsCount }
    val completedSets: Int get() = filteredExercises.sumOf { it.completedSetsCount }
    val progressFraction: Float get() = if (totalSets > 0) completedSets.toFloat() / totalSets else 0f
    val isFullyCompleted: Boolean get() = totalSets > 0 && completedSets == totalSets
}

/**
 * 7-day routine split containing Monday through Sunday plans.
 */
data class WorkoutRoutine(
    val id: String = "rebyld_weekly_split",
    val name: String = "Rebyld 7-Day Performance Split",
    val activeDayId: String = "mon",
    val days: List<WorkoutDayPlan> = emptyList()
) {
    val activeDayPlan: WorkoutDayPlan?
        get() = days.find { it.dayId.equals(activeDayId, ignoreCase = true) } ?: days.firstOrNull()
}

/**
 * Default 7-day split data based on Rebyld performance & hypertrophy curriculum.
 */
object WorkoutDefaults {

    private fun createStandardSets(
        count: Int,
        reps: Int,
        weightKg: Double,
        restSec: Int = 90,
        warmup: Boolean = false
    ): List<WorkoutSet> {
        val list = mutableListOf<WorkoutSet>()
        var index = 1
        if (warmup) {
            list.add(
                WorkoutSet(
                    setNumber = index++,
                    type = SetType.WARMUP,
                    targetReps = reps,
                    weightKg = (weightKg * 0.5).coerceAtLeast(0.0),
                    restSeconds = 60
                )
            )
        }
        for (i in 0 until count) {
            list.add(
                WorkoutSet(
                    setNumber = index++,
                    type = SetType.WORKING,
                    targetReps = reps,
                    weightKg = weightKg,
                    restSeconds = restSec
                )
            )
        }
        return list
    }

    fun createDefaultRoutine(): WorkoutRoutine {
        val days = listOf(
            // Monday - Push (Chest, Shoulders, Triceps)
            WorkoutDayPlan(
                dayId = "mon",
                dayName = "Monday",
                splitTitle = "Chest & Triceps Hypertrophy (Push)",
                focus = "Upper body pushing power, pec clavicular fibers, and tricep lockouts",
                isRestDay = false,
                exercises = listOf(
                    Exercise(
                        id = "ex_incline_bench",
                        name = "Incline Dumbbell Press",
                        targetMuscles = listOf("Upper Pecs", "Anterior Deltoids", "Triceps"),
                        equipment = EquipmentMode.DUMBBELL_ONLY,
                        tempo = Tempo(3, 1, 1, 0),
                        sets = createStandardSets(3, 10, 24.0, 90, warmup = true),
                        cues = "Set bench to 30-45 degrees. Retract scapulae, press dumbbells in slight arc without banging at top.",
                        mistakesToAvoid = "Flaring elbows out 90 degrees or bouncing weight off chest."
                    ),
                    Exercise(
                        id = "ex_flat_db_press",
                        name = "Flat Dumbbell Bench Press",
                        targetMuscles = listOf("Pectoralis Major", "Triceps Brachii"),
                        equipment = EquipmentMode.DUMBBELL_ONLY,
                        tempo = Tempo(2, 1, 1, 0),
                        sets = createStandardSets(3, 10, 26.0, 90),
                        cues = "Plant feet firmly, maintain slight lumbar arch, drive dumbbells up vertically.",
                        mistakesToAvoid = "Lifting hips off bench during heavy reps."
                    ),
                    Exercise(
                        id = "ex_pushups_strict",
                        name = "Deficit Push-Ups",
                        targetMuscles = listOf("Pectorals", "Serratus Anterior", "Core"),
                        equipment = EquipmentMode.BODYWEIGHT,
                        tempo = Tempo(2, 0, 1, 1),
                        sets = createStandardSets(3, 15, 0.0, 60),
                        cues = "Hands on parallettes or books for deeper stretch. Full scapular protraction at lockout.",
                        mistakesToAvoid = "Sagging lumbar spine or drooping head."
                    ),
                    Exercise(
                        id = "ex_overhead_tri_ext",
                        name = "Overhead Dumbbell Triceps Extension",
                        targetMuscles = listOf("Triceps Long Head"),
                        equipment = EquipmentMode.DUMBBELL_ONLY,
                        tempo = Tempo(3, 1, 1, 0),
                        sets = createStandardSets(3, 12, 18.0, 60),
                        cues = "Keep upper arms close to ears, lower dumbbell smoothly behind neck, extend fully.",
                        mistakesToAvoid = "Flaring elbows excessively wide."
                    ),
                    Exercise(
                        id = "ex_mcgill_curlup",
                        name = "McGill Curl-Up",
                        targetMuscles = listOf("Rectus Abdominis", "Transverse Abdominis"),
                        equipment = EquipmentMode.BODYWEIGHT,
                        tempo = Tempo(2, 2, 1, 0),
                        sets = createStandardSets(3, 10, 0.0, 45),
                        cues = "Hands under lumbar curve for spinal support, lift head and shoulders only 2 inches.",
                        mistakesToAvoid = "Craning neck forward or flattening lumbar spine."
                    )
                )
            ),

            // Tuesday - Pull (Back, Rear Delts, Biceps)
            WorkoutDayPlan(
                dayId = "tue",
                dayName = "Tuesday",
                splitTitle = "Back & Biceps Thickness (Pull)",
                focus = "Lat width, rhomboid density, scapular retraction & forearm durability",
                isRestDay = false,
                exercises = listOf(
                    Exercise(
                        id = "ex_db_row",
                        name = "Chest-Supported Dumbbell Row",
                        targetMuscles = listOf("Latissimus Dorsi", "Rhomboids", "Biceps"),
                        equipment = EquipmentMode.DUMBBELL_ONLY,
                        tempo = Tempo(2, 1, 1, 1),
                        sets = createStandardSets(3, 10, 22.0, 90, warmup = true),
                        cues = "Lie face-down on 45-degree incline. Pull elbows towards hips, squeeze shoulder blades.",
                        mistakesToAvoid = "Yanking weights with lower back momentum."
                    ),
                    Exercise(
                        id = "ex_door_pull",
                        name = "Door Frame / Towel Row",
                        targetMuscles = listOf("Lats", "Upper Back", "Core"),
                        equipment = EquipmentMode.BODYWEIGHT,
                        tempo = Tempo(2, 1, 1, 1),
                        sets = createStandardSets(3, 12, 0.0, 60),
                        cues = "Lean back with heels anchored, pull chest straight to frame with rigid plank body.",
                        mistakesToAvoid = "Bending knees or sagging hips."
                    ),
                    Exercise(
                        id = "ex_db_pullover",
                        name = "DB Incline Pullover",
                        targetMuscles = listOf("Lats", "Serratus Anterior", "Intercostals"),
                        equipment = EquipmentMode.DUMBBELL_ONLY,
                        tempo = Tempo(3, 1, 1, 0),
                        sets = createStandardSets(3, 12, 16.0, 75),
                        cues = "Slight bend in elbows, lower dumbbell behind head in deep smooth arc.",
                        mistakesToAvoid = "Turning the movement into a triceps extension."
                    ),
                    Exercise(
                        id = "ex_db_hammer",
                        name = "DB Hammer Curl",
                        targetMuscles = listOf("Brachioradialis", "Biceps Brachii", "Forearms"),
                        equipment = EquipmentMode.DUMBBELL_ONLY,
                        tempo = Tempo(2, 1, 1, 0),
                        sets = createStandardSets(3, 12, 14.0, 60),
                        cues = "Neutral grip with palms facing each other throughout the full range of motion.",
                        mistakesToAvoid = "Swinging torso or using momentum."
                    ),
                    Exercise(
                        id = "ex_birddog",
                        name = "Bird Dog Strict Iso-Holds",
                        targetMuscles = listOf("Multifidus", "Erector Spinae", "Glutes", "Deep Core"),
                        equipment = EquipmentMode.BODYWEIGHT,
                        tempo = Tempo(1, 8, 1, 0),
                        sets = createStandardSets(3, 8, 0.0, 45),
                        cues = "From quadruped stance, extend opposite arm and leg parallel to floor. Hold 8-10 seconds.",
                        mistakesToAvoid = "Arching lower back or tilting hips to the side."
                    )
                )
            ),

            // Wednesday - Legs & Core (Quad Sweep, Posterior Chain)
            WorkoutDayPlan(
                dayId = "wed",
                dayName = "Wednesday",
                splitTitle = "Legs & Core Power",
                focus = "Quad sweep, hamstring loading, glute activation & functional core bracing",
                isRestDay = false,
                exercises = listOf(
                    Exercise(
                        id = "ex_goblet_squat",
                        name = "Dumbbell Goblet Squat",
                        targetMuscles = listOf("Quadriceps", "Glutes", "Core Bracing"),
                        equipment = EquipmentMode.DUMBBELL_ONLY,
                        tempo = Tempo(3, 1, 1, 0),
                        sets = createStandardSets(4, 10, 28.0, 90, warmup = true),
                        cues = "Hold dumbbell vertically against upper chest, sit between hips with knees tracking toes.",
                        mistakesToAvoid = "Letting heels leave the floor or knees caving inward."
                    ),
                    Exercise(
                        id = "ex_db_rdl",
                        name = "Dumbbell Romanian Deadlift",
                        targetMuscles = listOf("Hamstrings", "Gluteus Maximus", "Spinal Erectors"),
                        equipment = EquipmentMode.DUMBBELL_ONLY,
                        tempo = Tempo(3, 1, 1, 0),
                        sets = createStandardSets(3, 10, 24.0, 90),
                        cues = "Hinge deeply at hips while keeping shins vertical. Feel deep stretch in hamstrings.",
                        mistakesToAvoid = "Rounding lumbar spine or squatting down with knees forward."
                    ),
                    Exercise(
                        id = "ex_bulgarian_split",
                        name = "Bulgarian Split Squats",
                        targetMuscles = listOf("Quadriceps", "Gluteus Medius", "Adductors"),
                        equipment = EquipmentMode.BODYWEIGHT,
                        tempo = Tempo(2, 1, 1, 0),
                        sets = createStandardSets(3, 12, 0.0, 75),
                        cues = "Back foot on bench/chair, drive through front heel, descend until back knee touches cushion.",
                        mistakesToAvoid = "Front knee shifting too far ahead of toes without ankle dorsiflexion."
                    ),
                    Exercise(
                        id = "ex_calf_raises",
                        name = "Single-Leg Calf Raises",
                        targetMuscles = listOf("Gastrocnemius", "Soleus"),
                        equipment = EquipmentMode.BODYWEIGHT,
                        tempo = Tempo(2, 2, 1, 1),
                        sets = createStandardSets(3, 15, 0.0, 45),
                        cues = "Elevate ball of foot on ledge, descend into deep stretch, pause 2 seconds at peak.",
                        mistakesToAvoid = "Bouncing fast off the Achilles tendon."
                    ),
                    Exercise(
                        id = "ex_reverse_crunch",
                        name = "Lying Reverse Crunches",
                        targetMuscles = listOf("Lower Rectus Abdominis", "Obliques"),
                        equipment = EquipmentMode.BODYWEIGHT,
                        tempo = Tempo(2, 1, 1, 0),
                        sets = createStandardSets(3, 15, 0.0, 45),
                        cues = "Lie supine, curl knees towards chest by posterior pelvic tilt, lower slowly.",
                        mistakesToAvoid = "Swinging legs with momentum."
                    )
                )
            ),

            // Thursday - Active Recovery & Mobility
            WorkoutDayPlan(
                dayId = "thu",
                dayName = "Thursday",
                splitTitle = "Active Recovery & Mobility Flow",
                focus = "Joint decompression, thoracic mobility, hip capsule opening & tissue rejuvenation",
                isRestDay = true,
                exercises = listOf(
                    Exercise(
                        id = "ex_hip_flow",
                        name = "90/90 Hip Mobility Flow",
                        targetMuscles = listOf("Hip Rotators", "Gluteus Medius", "Piriformis"),
                        equipment = EquipmentMode.BODYWEIGHT,
                        tempo = Tempo(2, 3, 2, 0),
                        sets = createStandardSets(3, 8, 0.0, 30),
                        cues = "Seated 90/90 legs, pivot hips smoothly side to side while maintaining tall posture.",
                        mistakesToAvoid = "Slouching lower back."
                    ),
                    Exercise(
                        id = "ex_catcow",
                        name = "Cat-Cow Lumbar Flow",
                        targetMuscles = listOf("Spinal Erector", "Multifidus", "Abdominals"),
                        equipment = EquipmentMode.BODYWEIGHT,
                        tempo = Tempo(3, 2, 3, 1),
                        sets = createStandardSets(3, 10, 0.0, 30),
                        cues = "Arch and round spine rhythmically in sync with deep diaphragmatic breathing.",
                        mistakesToAvoid = "Forcing painful ranges of motion."
                    ),
                    Exercise(
                        id = "ex_pullaparts",
                        name = "Band / Towel Pull-Aparts",
                        targetMuscles = listOf("Rear Deltoids", "Rhomboids", "Scapular Retractors"),
                        equipment = EquipmentMode.BODYWEIGHT,
                        tempo = Tempo(2, 1, 1, 1),
                        sets = createStandardSets(3, 15, 0.0, 30),
                        cues = "Keep elbows locked straight, draw towel or band across chest, squeeze upper back.",
                        mistakesToAvoid = "Shrugging shoulders upward to ears."
                    )
                )
            ),

            // Friday - Upper Body & Weak Points
            WorkoutDayPlan(
                dayId = "fri",
                dayName = "Friday",
                splitTitle = "Shoulders, Arms & Weak Points (Push/Pull)",
                focus = "Deltoid roundness, arm hypertrophy, thoracic posture & rotational power",
                isRestDay = false,
                exercises = listOf(
                    Exercise(
                        id = "ex_db_ohp",
                        name = "Standing Dumbbell Overhead Press",
                        targetMuscles = listOf("Anterior Deltoids", "Lateral Deltoids", "Triceps"),
                        equipment = EquipmentMode.DUMBBELL_ONLY,
                        tempo = Tempo(2, 1, 1, 0),
                        sets = createStandardSets(3, 10, 18.0, 90, warmup = true),
                        cues = "Brace glutes and abs, press overhead into full lockout, keep forearms vertical.",
                        mistakesToAvoid = "Excessive backward leaning arch in lumbar spine."
                    ),
                    Exercise(
                        id = "ex_lateral_raise",
                        name = "Dumbbell Lateral Raise",
                        targetMuscles = listOf("Lateral Deltoids"),
                        equipment = EquipmentMode.DUMBBELL_ONLY,
                        tempo = Tempo(2, 1, 1, 1),
                        sets = createStandardSets(4, 15, 8.0, 60),
                        cues = "Lead with elbows, raise to shoulder height in scapular plane (30 deg forward).",
                        mistakesToAvoid = "Shrugging traps or using momentum swing."
                    ),
                    Exercise(
                        id = "ex_incline_bicep",
                        name = "Incline Dumbbell Bicep Curl",
                        targetMuscles = listOf("Biceps Brachii Long Head"),
                        equipment = EquipmentMode.DUMBBELL_ONLY,
                        tempo = Tempo(3, 1, 1, 0),
                        sets = createStandardSets(3, 12, 12.0, 60),
                        cues = "Incline bench at 60 deg, supinate wrists at top of curl, deep stretch at bottom.",
                        mistakesToAvoid = "Moving elbows forward to cheat the top range."
                    ),
                    Exercise(
                        id = "ex_dips_bench",
                        name = "Bench Dips / Parallel Dips",
                        targetMuscles = listOf("Triceps", "Lower Pectorals"),
                        equipment = EquipmentMode.BODYWEIGHT,
                        tempo = Tempo(2, 1, 1, 0),
                        sets = createStandardSets(3, 12, 0.0, 60),
                        cues = "Lower torso until upper arms are parallel to floor, push through palms to lockout.",
                        mistakesToAvoid = "Flaring elbows backward excessively beyond shoulder comfort."
                    ),
                    Exercise(
                        id = "ex_hollow_body",
                        name = "Hollow Body Core Hold",
                        targetMuscles = listOf("Transverse Abdominis", "Rectus Abdominis"),
                        equipment = EquipmentMode.BODYWEIGHT,
                        tempo = Tempo(1, 30, 1, 0),
                        sets = createStandardSets(3, 1, 0.0, 45),
                        cues = "Press lower back completely flat into floor, arms overhead, hold bananas shape for 30s.",
                        mistakesToAvoid = "Allowing lower back to peel off floor."
                    )
                )
            ),

            // Saturday - Conditioning & Work Capacity
            WorkoutDayPlan(
                dayId = "sat",
                dayName = "Saturday",
                splitTitle = "Metabolic Conditioning & 5K Pacing",
                focus = "Aerobic threshold, sprint durability, lactate clearance & high-intensity work capacity",
                isRestDay = false,
                exercises = listOf(
                    Exercise(
                        id = "ex_kb_swings",
                        name = "Kettlebell / DB Hip Swings",
                        targetMuscles = listOf("Hamstrings", "Glutes", "Spinal Erectors", "Core"),
                        equipment = EquipmentMode.DUMBBELL_ONLY,
                        tempo = Tempo(1, 0, 1, 0),
                        sets = createStandardSets(4, 20, 20.0, 60),
                        cues = "Explosive hip hinge drive, bell floats to shoulder height, inhale on descent.",
                        mistakesToAvoid = "Squatting instead of hinging, using arms to lift."
                    ),
                    Exercise(
                        id = "ex_jump_squats",
                        name = "Plyometric Jump Squats",
                        targetMuscles = listOf("Quadriceps", "Calves", "Cardiovascular Endurance"),
                        equipment = EquipmentMode.BODYWEIGHT,
                        tempo = Tempo(1, 0, 1, 0),
                        sets = createStandardSets(3, 15, 0.0, 45),
                        cues = "Descend half squat, explode vertically, land softly through midfoot to heel.",
                        mistakesToAvoid = "Loud or stiff-legged landings."
                    ),
                    Exercise(
                        id = "ex_interval_sprints",
                        name = "5K High-Cadence Strides (10 x 100m)",
                        targetMuscles = listOf("Full Body", "Aerobic Engine", "Ankle Durability"),
                        equipment = EquipmentMode.BODYWEIGHT,
                        tempo = Tempo(1, 0, 1, 0),
                        sets = createStandardSets(10, 1, 0.0, 45),
                        cues = "Maintain 180 spm turnover, upright torso posture, relaxed shoulders.",
                        mistakesToAvoid = "Overstriding heel strike."
                    )
                )
            ),

            // Sunday - Rest & Recovery
            WorkoutDayPlan(
                dayId = "sun",
                dayName = "Sunday",
                splitTitle = "Rest, Parasympathetic Recovery & Prep",
                focus = "Central nervous system recovery, meal staging, sleep optimization & mental readiness",
                isRestDay = true,
                exercises = listOf(
                    Exercise(
                        id = "ex_diaphragmatic_breath",
                        name = "Diaphragmatic Box Breathing (4-4-4-4)",
                        targetMuscles = listOf("Diaphragm", "Vagus Nerve", "Parasympathetic System"),
                        equipment = EquipmentMode.BODYWEIGHT,
                        tempo = Tempo(4, 4, 4, 4),
                        sets = createStandardSets(5, 1, 0.0, 15),
                        cues = "Inhale 4s, hold 4s, exhale 4s, hold 4s. Feel belly expansion rather than chest heave.",
                        mistakesToAvoid = "Tensing shoulders during inhalation."
                    ),
                    Exercise(
                        id = "ex_legs_up_wall",
                        name = "Viparita Karani (Legs-Up-The-Wall)",
                        targetMuscles = listOf("Hamstrings", "Lymphatic Drainage"),
                        equipment = EquipmentMode.BODYWEIGHT,
                        tempo = Tempo(1, 300, 1, 0),
                        sets = createStandardSets(1, 1, 0.0, 60),
                        cues = "Hips close to wall, legs extended upward, breathe softly for 5 full minutes.",
                        mistakesToAvoid = "Fidgeting or checking phone screens."
                    )
                )
            )
        )
        return WorkoutRoutine(days = days)
    }
}
