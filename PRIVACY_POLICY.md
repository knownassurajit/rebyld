# rebyld. Privacy Policy

**Application:** rebyld.<br>
**Developer:** Surajit Das<br>
**Effective and last updated:** December 18, 2026

## Overview

rebyld. is a browser-based fitness and nutrition planning app. It does not require an account. In the current static app, profile and tracking information is stored in browser storage on your device and is not sent to the developer.

## Information stored locally

If you use onboarding and tracking features, the app may store a name, age, sex, height, current and target weight, fitness goals, equipment and schedule preferences, dietary preferences and intolerances, calorie/protein/water targets, weigh-ins, workout activity, habits, hydration logs, and layout settings. These values are stored in the browser's `localStorage`; some temporary session values use `sessionStorage`.

The app includes a user-initiated JSON export/import feature. An exported file can contain profile and tracking information. You choose where to save or share that file and are responsible for protecting or deleting it.

## Network requests and third parties

The current static frontend does not send profile, workout, diet, or measurement data to a backend. Its plan-adaptation network call is disabled. The repository contains optional server code, but it is not contacted by the current static frontend. A separately deployed or modified version that enables that backend may send profile and metric fields to its configured server and language-model service; the operator of that deployment must provide its own applicable privacy notice.

The app loads font resources from Google Fonts, which may receive ordinary technical request information such as your IP address and browser details. If you choose an exercise link, your browser opens the selected third-party site (such as YouTube or Pinterest), which is governed by that provider's terms and privacy policy. The static app and this policy are hosted on GitHub Pages; GitHub may process technical request information under its own privacy practices.

## Analytics and advertising

The current static app does not include advertising, analytics, tracking, or crash-reporting SDKs.

## Storage, retention, and deletion

Persistent app data remains in browser storage until you clear the site's data using your browser controls. Session-only data is removed when the browser session ends. You can delete exported backup files separately. If installed as a PWA, removing the installation alone may not clear the browser's site data; use browser settings to clear it.

## Children

rebyld. is not directed to children under 13, and the developer does not knowingly collect personal information from children. Information entered into the app remains in the browser on the device.

## Public repository

rebyld.'s source code and this policy are published in a public GitHub repository. Do not post names, body measurements, health or fitness information, or other personal data in public issues or pull requests.

## Changes and contact

We may update this policy when app features or data practices change. Questions or privacy requests: **isurajit123@gmail.com**.

Hosted policy path: [`/legal/privacy/`](https://knownassurajit.github.io/rebyld/legal/privacy/)

Repository: [github.com/knownassurajit/rebyld](https://github.com/knownassurajit/rebyld)
