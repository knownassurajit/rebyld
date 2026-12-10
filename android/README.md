# REBYLD Native Android Application & Interactive Widgets

A native Android athlete training dashboard and home screen widget suite engineered with **Jetpack Compose**, **Material 3 Expressive**, and **Jetpack Glance**. REBYLD provides workout routine tracking, split management, macronutrient/nutrition planning, hydration telemetry with wave visualizer, local DataStore persistence, adaptive AI recommendations, and interactive home screen widgets with zero-latency optimistic updates.

---

## Architecture Overview

REBYLD adopts Clean Architecture with Unidirectional Data Flow (UDF) across three principal layers:

### 1. Presentation Layer (`com.rebyld.app.ui`)

- **Single-Activity Architecture**: Hosted by `MainActivity.kt` providing edge-to-edge rendering, hosting `RebyldNavHost` and `RebyldBottomNavigationBar` (`androidx.navigation.compose`).
- **Material 3 Expressive Theme Engine (`ui.theme`)**:
  - Energetic dark-first color scheme: Neon Lime (`#CCFF00`), Electric Cyan (`#00E5FF`), Energetic Coral (`#FF5252`), with a 5-tier surface elevation container hierarchy (`#0D0E11` to `#2C313E`).
  - 35-shape Expressive scale (`Shape.kt`) and responsive typography (`Type.kt`).
  - Physics-based motion kinetics (`Motion.kt`): `MotionScheme.expressive()`, damped spring physics (`DampingRatioLowBouncy`, `StiffnessMedium`).
- **Accessible UI Components (`ui.components`)**:
  - `MetricProgressCard`: High-contrast stat cards with animated spring progress indicators and merged TalkBack semantics.
  - `WaterWaveCanvas`: Real-time sinusoidal wave tank driven by dynamic phase displacement math.
  - `RestTimerDialog`: Circular animated countdown timer with skip and +30s adjustment controls.
  - `TechniqueBottomSheet`: Exercise form and cue guidance modal.
  - `DaySelectorRow`: 7-day routine split selector pill row (`Modifier.selectableGroup`).
- **Screens (`ui.screens`)**:
  - `WorkoutScreen`: 7-day split (Mon-Sun), equipment filtering (All, Barbell, Dumbbell, Cables, Bodyweight), intensity modes, set checkboxes with auto rest-timer trigger.
  - `NutritionScreen`: Plans A/B toggle, weekday/weekend splits, macro gauges (Calories, Protein, Carbs, Fat), meal timeline.
  - `HydrationScreen`: Daily fluid intake, +250ml/+500ml quick logging, custom ml input, 8-slot interactive glasses, sleep arc gauge.
  - `PersonalizationScreen`: User metrics (weight, height, age, BMI), biological constraints (injuries, allergies), fitness goals, dynamic adaptive recommendation card.
  - `SettingsScreen`: Appearance modes, notification switches, unit preferences.
- **MultiPreviews (`ui.previews`)**: `@PreviewLightDark`, `@ThemePreviews`, and `FitnessPreviewData` providers for error-free Compose Previews in Android Studio.

### 2. Widget Layer (`com.rebyld.app.widget`)

- **Glance AppWidget Core**: `RebyldFitnessWidget` implementing `GlanceAppWidget` with `PreferencesGlanceStateDefinition`.
- **Responsive Layouts**: `SizeMode.Responsive` supporting:
  - Small (2x2, `130dp x 130dp`): Quick water progress and +250ml action button.
  - Medium (4x2, `270dp x 130dp`): 3-panel fitness hub (Hydration, Workout sets, Nutrition kcal).
  - Large (4x4, `270dp x 280dp`): Athlete hub with active plan, workout LazyColumn, and dual quick-actions.
- **ActionCallbacks (`widget.action`)**: `WaterQuickLogAction` and `WorkoutSetCompleteAction` executing zero-latency optimistic state updates.
- **Glance Theming (`widget.RebyldGlanceTheme`)**: Light and Dark color providers adhering to WCAG 2.1 AA contrast (>= 4.5:1).

### 3. Data & Domain Layer (`com.rebyld.app.data`)

- **Domain Models (`data.model`)**: Immutable data classes for Workouts, Nutrition, Hydration, Profile, and Targets.
- **Repository (`data.repository.FitnessRepository`)**: Single source of truth coordinating reactive `StateFlow` streams, DataStore persistence, widget synchronization, and debounced AI requests.
- **Remote Client (`data.remote.AdaptApiClient`)**: HTTP client for `POST /api/adapt` backend with graceful offline fallback heuristics.

---

## Project Directory Layout

```text
android/
├── app/
│   ├── src/
│   │   ├── main/
│   │   │   ├── AndroidManifest.xml
│   │   │   ├── java/com/rebyld/app/
│   │   │   │   ├── MainActivity.kt
│   │   │   │   ├── data/
│   │   │   │   │   ├── model/ (WorkoutModels, NutritionModels, HydrationModels, ProfileModels)
│   │   │   │   │   ├── repository/ (FitnessRepository)
│   │   │   │   │   └── remote/ (AdaptApiClient)
│   │   │   │   ├── ui/
│   │   │   │   │   ├── theme/ (Color, Type, Shape, Motion, Theme)
│   │   │   │   │   ├── components/ (MetricProgressCard, WaterWaveCanvas, RestTimerDialog, TechniqueBottomSheet, DaySelectorRow)
│   │   │   │   │   ├── screens/ (WorkoutScreen, NutritionScreen, HydrationScreen, PersonalizationScreen, SettingsScreen)
│   │   │   │   │   ├── viewmodel/ (FitnessViewModel)
│   │   │   │   │   ├── navigation/ (RebyldNavHost, RebyldBottomNavigationBar, Screen)
│   │   │   │   │   └── previews/ (ThemePreviews, FitnessPreviewData)
│   │   │   │   └── widget/
│   │   │   │       ├── RebyldFitnessWidget.kt
│   │   │   │       ├── RebyldFitnessWidgetReceiver.kt
│   │   │   │       ├── RebyldGlanceTheme.kt
│   │   │   │       ├── RebyldWidgetPreferences.kt
│   │   │   │       └── action/ (WaterQuickLogAction, WorkoutSetCompleteAction)
│   │   │   └── res/
│   │   │       ├── xml/ (rebyld_fitness_widget_info.xml, network_security_config.xml)
│   │   │       └── values/ (strings.xml, colors.xml)
│   │   └── test/java/com/rebyld/app/
│   │       ├── data/ (FitnessRepositoryTest)
│   │       ├── ui/ (ScreensLogicTest, ThemeAndMotionTest)
│   │       ├── widget/ (RebyldFitnessWidgetUnitTest)
│   │       └── e2e/ (tiers 1-4 tests covering Features 01-21)
│   └── build.gradle.kts
├── gradle/libs.versions.toml
├── build.gradle.kts
└── settings.gradle.kts
```

---

## Build, Run & Test Instructions

### Prerequisites

- JDK 21 (configured in `JAVA_HOME`)
- Android SDK Platform 36 (Build Tools 36.0.0)
- Android Studio Ladybug (2024.2+) or command-line SDK

### 1. Build Debug APK

```bash
cd android
./gradlew assembleDebug
```

Output artifact: `app/build/outputs/apk/debug/app-debug.apk`

### 2. Run All Automated Unit & Glance Tests

```bash
cd android
./gradlew test
# Or target debug unit tests specifically:
./gradlew testDebugUnitTest
```

HTML test execution report generated at:
`app/build/reports/tests/testDebugUnitTest/index.html`

### 3. Install on Connected Device / Emulator

```bash
cd android
./gradlew installDebug
```

---

## Interactive Glance Home Screen Widgets Guide

### Adding Widgets

1. Long-press on the Android Home Screen launcher.
2. Select **Widgets** and scroll to **REBYLD**.
3. Drag the **REBYLD Athlete Widget** to your home screen.
4. Resize the widget horizontally and vertically to cycle across **Small (2x2)**, **Medium (4x2)**, and **Large (4x4)** responsive layouts.

### Interactive Actions

- Tap **+250ml** or **+500ml** to log hydration directly from the home screen.
- Tap **+SET** to increment workout set completion.
- Optimistic state updates reflect instantly on the widget surface and synchronize to the main application's DataStore preferences.

### Testing Widgets on JVM

Widget composition and interactions are tested headless without an emulator using the Glance Testing API:

```bash
cd android
./gradlew testDebugUnitTest --tests "com.rebyld.app.widget.RebyldFitnessWidgetUnitTest"
```

---

## Troubleshooting Guide

### 1. Gradle Daemon & Configuration Cache

- If tasks report outdated configuration cache entries:

  ```bash
  ./gradlew --no-configuration-cache <task>
  ```

- To kill background Gradle daemons:

  ```bash
  ./gradlew --stop
  ```

### 2. Kotlin Compiler & Compose Plugin

- REBYLD uses AGP 9.0.1 with Kotlin 2.3.20 and the official Compose Compiler Gradle Plugin (`alias(libs.plugins.compose.compiler)`).
- Ensure JDK 21 is set: `java -version` should show `openjdk 21.*`.

### 3. Compose Previews in Android Studio

- If previews fail to render, ensure Android Studio is using JDK 21 in **Settings → Build, Execution, Deployment → Build Tools → Gradle → Gradle JDK**.
- Ensure preview composables are annotated with `@ThemePreviews` or `@PreviewLightDark` and provide valid fixtures from `FitnessPreviewData`.

### 4. Emulator Network & Backend Connectivity

- The Android emulator accesses your host development machine at `10.0.2.2` (not `localhost`).
- Start the adaptation server on your host machine:

  ```bash
  cd server && npm start
  ```

- Cleartext HTTP traffic to `10.0.2.2:3001` is pre-configured in `app/src/main/res/xml/network_security_config.xml`.

### 5. Accessibility Verification

- Minimum touch targets (>=48dp x 48dp) are enforced via `Modifier.minimumInteractiveComponentSize()` and `Modifier.defaultMinSize(48.dp)`.
- Verify with Android Accessibility Scanner app on emulator to confirm 0 contrast, touch-target, or label defects.
