# Compass reading

## Intent

Work out where the phone is, which way it faces and which way to turn to reach the chosen park, and print that as live JSON. The JSON is the contract the real compass screen will be built on, so it gets proved on real phones before any design work.

## Goals

- One live reading holding everything the compass screen will need.
- Works in the native apps, and in a phone's browser so it can be tried before native projects exist.
- Clear states for waiting, refused permission and missing sensors.

## Non-goals

- Any compass design, or a park picker.
- Correcting Android's magnetic north to true north. The reading says which north it uses so this can come later.

## The reading

Example: in London, facing east, with "nearest" selected.

```json
{
  "status": "ready",
  "location": { "latitude": 51.5074, "longitude": -0.1278, "accuracyMetres": 12 },
  "heading": { "degrees": 90, "north": "true" },
  "selection": "nearest",
  "target": { "id": "paris", "name": "Paris", "distanceKm": 358, "bearingDegrees": 144 },
  "pointerDegrees": 54
}
```

- `pointerDegrees` drives the needle: 0 is straight ahead, and angles go clockwise up to 359.
- Unknown parts are `null`, never missing. Distance needs only a location, so `target` is filled in even without a heading.
- `status` is one of `idle`, `waiting`, `ready`, `location-denied`, `location-unavailable`, `heading-denied` or `heading-unavailable`. A problem outranks `waiting`, and a location problem outranks a heading problem because nothing works without a location.

## Approaches

- **Two plugins plus a browser fallback (chosen).** `@capacitor/geolocation` for location, `@capgo/capacitor-compass` for the native heading, and browser orientation events on the web.
- **Browser APIs only.** One fewer plugin, but iPhones need a tap to allow it and the iOS and Android events differ. Weaker for the real app.
- **`@capawesome/capacitor-compass`.** A tidier API, but version 0.2.0 scored 75 for supply chain on Socket, below our limit of 80.
- **The location plugin's own heading.** It comes as part of a location reading, not as a live compass feed.

## Design

- **Approximate location is enough.** The app shows whole kilometres to places usually far away. It also avoids Google Play's extra policy for precise location. The needle is less reliable within a couple of kilometres of a castle.
- **Nothing starts until the user taps Start.** iPhone browsers only offer the heading after a tap, and it explains why the permission prompts appear.
- **Missing compass.** Devices without one often just stay silent, so the heading counts as unavailable if none arrives within 5 seconds of the first location. The wait starts there so time spent on permission prompts doesn't count. A late heading still recovers.
- **Losing location later** keeps the last known position, because a distant park's direction barely changes.
- **The starter tabs go.** One page shows a Start button and the JSON.

## Limits

- Hold the phone upright (portrait). Screen rotation isn't corrected for in the browser fallback.
- Android headings, and all browser headings, are from magnetic north. The error is about 1° in the UK but over 10° in some places.
- On iOS, once location permission has been granted, the compass plugin uses location and the compass whenever the app is open, before Start and after stopping. Its API has no way to turn that off.
- On an Android phone without a magnetometer, the plugin may report a constant, wrong heading instead of an error.

## When the native projects are added

- **iOS sensors:** decide whether to patch the compass plugin, or get it fixed upstream, so it only runs while the compass does.
- **iOS:** add `NSLocationWhenInUseUsageDescription` and `NSLocationAlwaysAndWhenInUseUsageDescription` to `Info.plist`.
- **Android:** declare only `ACCESS_COARSE_LOCATION`.
