# rebyld.

A personal performance dashboard for a 12-week recomposition and 5K-focused training block. The app combines nutrition timing, a 7-day training split, hydration tracking, and recovery guidance in a single-page browser experience.

This project is a client-side PWA with an optional Node.js adaptation backend. The current frontend uses built-in weigh-in decision rules; its network adaptation call is disabled. Core UI state is stored locally in the browser.

---

## Current status

The shipped application already includes the following working behaviors:

- Three nutrition plans: Plan C (1,450 Fast, primary), Plan A (Chrono), and Plan B (AM Cook)
- Day-by-day plan switching across training and rest schedules
- Seven-day workout split with bodyweight, dumbbell, and CrossFit filtering
- First-launch onboarding wizard for profile, goals, equipment, and diet
- Standard and Marathon Burn intensity modes
- Exercise completion tracking with per-day progress badges
- Exercise detail modal with posture, tempo, breathing, mistakes, and link-outs
- Drag-and-drop section ordering and visibility toggles in the settings modal
- Custom target inputs for weight, calories, protein, and water
- Built-in 2–3 week weigh-in decision rules; the separate backend exposes `POST /api/adapt`, but the current frontend does not call it
- Hydration logging and sleep/recovery UI
- Service worker registration for an offline shell

This README reflects the current implementation, not a conceptual roadmap.

---

## Core features

- Nutrition planner with day-specific macro blocks and timing windows
- 7-day workout interface for Monday through Sunday
- Equipment filter: All, Bodyweight Only, or CrossFit
- Intensity filter: Standard or Marathon Burn
- CrossFit days: MetCon (Mon), conditioning (Wed), strength (Fri)
- First-launch onboarding stored under `rebyld_user_profile`
- Exercise modal with extension data such as cues, mistakes, benefits, and demo links
- Per-date exercise and workout completion that persists across reloads
- Persistent dashboard layout and section visibility options
- User-initiated JSON export and restore for selected settings and tracking data
- Custom user metrics that update key UI targets after changes
- Water logging and hydration fill visualization
- Recovery/sleep block with sleep arc behavior
- Installable PWA shell for offline access

---

## Project structure

```text
rebyld/
├── index.html                 Main app shell, onboarding dialog, workout/nutrition UI
├── style.css                  Visual system, layouts, cards, modal, and onboarding
├── app.js                     Storage, filters, tracking, onboarding, and local decision rules
├── sw.js                      Service worker for offline shell caching
├── manifest.webmanifest       PWA install metadata
├── .htmlhintrc                HTMLHint rules used in CI
├── .env.example               Backend env template (LLM URL, model, CORS origin)
├── PRIVACY_POLICY.md          Privacy policy for the static app
├── docs/MANUAL_TESTS.md        Real-device testing protocol and checklist
├── icons/                     App icons (192 / 512)
├── server/
│   ├── package.json           Express backend dependencies
│   ├── server.js              HTTP server, CORS, /health, /api/adapt
│   ├── llm.js                 LightweightLLM chat-completions client
│   └── routes/adapt.js        Metric-change adaptation endpoint
└── .github/
    ├── workflows/             CI and GitHub Pages deployment workflows
    └── scripts/run-checks.sh  HTMLHint, syntax, manifest, server dry-run, Lighthouse
```

See [the real-device testing protocol](docs/MANUAL_TESTS.md) and the [privacy policy](PRIVACY_POLICY.md) for additional project documentation.

---

## Browser storage model

The app uses browser storage to persist user-specific state. Legacy keys are still migrated automatically from the older `das_*` naming scheme.

| Data | Storage | Persistence |
|---|---|---|
| Layout order and section visibility | `localStorage` | Yes |
| Nutrition plan selection and Plan B/Plan C day mode | `localStorage` | Yes |
| Equipment mode, intensity mode, user targets | `localStorage` | Yes |
| Per-date workout completion and water logs | `localStorage` | Yes |
| Temporary water-entry mirrors and legacy values | `sessionStorage` | Temporary; durable logs are stored in `localStorage` |

Key examples:

- `rebyld_layout_sequence_v2`
- `rebyld_hide_v2_<section_id>`
- `rebyld_nutrition_plan`
- `rebyld_plan_b_day`
- `rebyld_plan_c_day`
- `rebyld_equip_mode`
- `rebyld_intensity_level`
- `rebyld_user_targets`
- `rebyld_user_profile`
- `rebyld_workout_completed_v1`
- `rebyld_water_v1`

---

## Running locally

Serve over HTTP so the service worker and install flow work correctly:

```bash
python3 -m http.server 8080
# or
npx serve .
```

Optional standalone adaptation backend (LightweightLLM must already be running):

```bash
cp .env.example .env
cd server && npm install && npm start
```

The backend exposes `/health` and `POST /api/adapt` on port 3001. It is not connected to the current static frontend, so running it is not required for the dashboard.

Then open:

```text
http://localhost:8080
```

---

## Install as a desktop/mobile app

In Chromium-based browsers:

1. Open the app from a local server
2. Use the browser’s install action or Chrome menu → Install page as app
3. The app launches like a standalone app after the first load

The service worker registers on load and caches the app shell for offline-first use.

---

## Browser requirements

- Recent Chrome / Edge / Firefox / Safari versions
- Modern CSS and HTML features such as `dialog`, CSS transitions, and JS modules-like browser APIs
- HTTP serving is required for the PWA install and caching flow

---

## App behavior notes

### Nutrition

The app exposes three selectable nutrition plans:

- Plan C — 1,450 Fast: the primary plan, with Mon–Sat and Sunday-fast views
- Plan A — Chrono: training-day and rest-day timelines
- Plan B — AM Cook: Mon–Fri, Saturday, and Sunday variants

Each plan has its own structured timeline, and the active selection is persisted in browser storage. Plan C is selected by default.

### Workouts

The workout section is organized as a 7-day tabbed split with exercise tables and filter buttons. Each day can be marked complete by completing exercise rows, and the corresponding tab shows a completion badge when progress is recorded.

### Exercise modal

Each exercise row or warm-up item can open a demo overlay that includes:

- exercise title and equipment tag
- target muscle list
- cues and mistakes
- breathing / posture / tempo guidance
- 5K and abs benefit notes
- YouTube and Pinterest links

### Hydration and recovery

- Water logging includes preset slots plus custom additions
- The app updates hydration percentage against a user-defined goal
- Recovery and sleep sections are displayed in the main dashboard layout

---

## References

- Form demos: [@officialdemic/shorts](https://www.youtube.com/@officialdemic/shorts)
- Visual inspiration board: [demicofficial/youcan](https://in.pinterest.com/demicofficial/youcan/)

---

## Notes for maintainers

- The dashboard works as a static front end and uses browser storage for persistence. The optional Node backend is separate and is not called by the current UI.
- It is suitable for small personal-use dashboards and quick iteration without a backend.
- If new features are added, they should preserve the current storage compatibility and migration patterns already in place.

## Privacy

Read the [rebyld. Privacy Policy](https://knownassurajit.github.io/rebyld/legal/privacy/).
