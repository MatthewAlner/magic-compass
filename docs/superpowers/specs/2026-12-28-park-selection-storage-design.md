# Park selection storage

## Intent

The app remembers which park the compass should point to, so people don't have to pick it again each time they open the app. Until they choose one, it points to the nearest.

## Goals

- Ship the list of parks in the app.
- Save the choice, either "nearest" or one park, between launches.
- Have the saved choice ready before the first screen appears, so the compass never flashes the wrong park.

## Non-goals

- A picker screen, or any other setting.
- Working out the nearest park. That will come from the phone's live location and never be saved.

## Constraints

- Parks are named by place only (see `AGENTS.md`).
- The iOS app will need a privacy manifest entry for `NSPrivacyAccessedAPICategoryUserDefaults`, reason `CA92.1`. There's no iOS project yet, so add it when one is created.

## Approaches

Where to save:

- **Capacitor Preferences (chosen).** The official plugin for small settings, using the phone's native storage. It stores only strings, and reads are async.
- **`@ionic/storage-angular`.** Uses IndexedDB by default, and its last release was in May 2023.
- **SQLite.** Meant for many records that need querying, which is far more than this needs.

How to save:

- **One key per setting (chosen).** The park choice is already a plain string, and a later setting is just another key.
- **One JSON object for all settings.** Needs parsing, merging with defaults and eventually migrating.

## Design

- **Parks:** six entries, one per destination: Anaheim, Orlando, Paris, Tokyo, Hong Kong and Shanghai. Individual parks aren't listed because place names can't tell Orlando's four apart.
- **Coordinates:** each entry points to its castle, a recognisable centre point. In Orlando, that means the compass points to the castle rather than the closest gate. Positions come from OpenStreetMap.
- **Saved value:** only the park's ID or `nearest`, so names and coordinates can be corrected without touching saved data.
- **`SettingsService`:** the only code that uses Preferences. It exposes the choice as a read-only signal and loads it during app startup.
- **Bad or missing data:** an unknown ID, nothing saved, or a failed read all give `nearest`. A failed read must never stop the app from opening.
- **Failed save:** the new choice still applies until the app closes, and the caller gets the error so a future picker can show it.

## Left to the builder

File layout and test structure, following the existing project conventions.
