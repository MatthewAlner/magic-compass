# Compass screen

## Intent

Replace the JSON page with the thing the app is for: a realistic brass compass you hold in your hand, whose needle points to a park. It borrows its setting from the compass rose in the plaza in Paris, where a slate ring in the paving carries a brass medallion for each park.

A throwaway version was tried on a phone first. The choices below about feel come from that.

## Goals

- A photorealistic 3D compass that leans as the phone tilts, with a needle that points to the selected park.
- Medallions that act as the park picker, swiped around an arc.
- Clear loading, waiting and problem states.

## Non-goals

- Showing direction with the medallions. Only the needle does that.
- Correcting magnetic north, landscape layout, sound, or adding the native projects.

## Anti-goals

- Anything that looks like Disney's own artwork. The medallions show our own star, the place name and the distance, and never copy the plaques.
- A compass that looks good but is hard to read or drains the battery.

## Approaches

- **Ready-made model, our own medallions (chosen).** Photorealism comes mostly from an artist's worn textures, which are hard to match in code. The medallions have to be ours because the real ones carry logos.
- **Ready-made model with our own dial.** Closer to the plaza, but the chosen model already has a star dial.
- **Everything drawn in code.** The smallest download and fully ours, but the least realistic.

Models considered:

- **Fantasy Compass (chosen).** Star dial, separate needle, and a licence (CC BY 4.0) that allows this use with a credit.
- **Seadogs Compass, Poly Haven.** Needs no credit, but has a plainer dial.
- **Pirate Compass, Sketchfab.** Ruled out: it's based on a Disney film prop.
- **Compass by kyan0s, Sketchfab.** Ruled out: it's a paid model, and this repo is public.

## Design

### Compass and needle

- Use the brass version of the model. The red tip points to the park, driven by `pointerDegrees`.
- The model's cables, their fittings and a side knob are left out, because they made it look steampunk rather than like an old pocket compass. The steel plates on the rim stay, because the brass under them is painted black.
- The needle moves on a light spring, so it swings past and settles, and always takes the short way round.
- The printed N is part of the casing. It doesn't point north.

### Tilt

- The compass leans as the phone tilts away from a neutral pose, in the direction called "Tilt B" in the trial: tipping the top of the phone up leans the top of the compass towards you.
- Tilt is measured from gravity, so the same pose always gives the same lean. Following the phone's recent movement was tried and dropped, because the result depended on how the phone was held when the app opened.
- Neutral starts at 45° back, the natural holding angle found in the trial.
- Dragging the compass leans it with the thumb. Letting go springs it back to centre and makes the phone's current pose the new neutral. A tap does the same.
- Neutral isn't saved, because people hold the phone differently each time.
- The compass lifts as it leans, so no part of it goes through the paving.

### Medallions

- Seven sit evenly around the slate ring: Nearest, then the six parks in list order. Nearest also names the park it has found.
- Swiping anywhere off the compass turns the whole ring. It settles with one medallion enlarged at the bottom, and that one is selected and saved with `SettingsService.selectPark`. Tapping a neighbour moves to it.
- They stay upright all the way round and lie flat in the stone.
- Before there's a location, they show names without distances.

### Plaza

- The slabs, setts and medallion stars keep the plaza's proportions to each other, because that is what makes the floor look right. The slate ring is far smaller than the real one, or the medallions would be too small to read and tap.
- The slabs are a patchwork of large and small ones. Even rows look like a brick wall, and a plain grid of large squares looks like bathroom tiles.
- Joints are pale, like the plaza's mortar, and the slabs vary only a little in colour, so the floor doesn't compete with the medallions.
- The plaza's large star lies in the middle, although the compass hides most of it.

### States

- **Loading:** a progress bar, and a "Try again" button if a file fails to load.
- **Idle:** a dark cover over the whole scene with the "Open the compass" button, because the compass can't point anywhere yet and a scene that looks ready invites people to play with it. The tap stays because iPhones only allow motion access after one. The credits stay reachable. If the scene failed to load, there's nothing to cover, so the button shows on its own.
- **Waiting or a problem:** a short message over the scene, with "Try again" when `canStart()` is true. The needle rests until there's a reading.
- **No tilt reading:** the compass still works and only leans with the thumb.

### Credits

A small information button opens a credits sheet with the line below, a note that the model was changed (one colour version kept, cables and a side knob removed, textures shrunk), and a mention of Poly Haven for the lighting image.

> "Fantasy Compass" (https://skfb.ly/oU9Hv) by Mikołaj Michalak (Nillusion) is licensed under Creative Commons Attribution (http://creativecommons.org/licenses/by/4.0/).

### Accessibility

- The canvas is hidden from screen readers. Next to it, the picker is a real, visually hidden radio group, and the park, distance and direction to turn are available as text.
- With reduced motion turned on, the needle and compass settle without wobbling, and the phone's tilt doesn't move the scene.

## How it's built

- **three.js**, loaded with the compass page rather than at startup. It scored 97 for supply chain and 100 for vulnerability on Socket at 0.188.0.
- **Tilt comes from browser orientation events on every platform**, because the compass plugin only reports heading. It's a new `SensorSource`, next to the heading and location ones. On iPhone this brings a motion permission prompt, which must be requested directly from the opening tap.
- **The moving parts are plain functions** (tilt from gravity, springs, ring position), tested without 3D. The drawing sits behind a small class, because the unit tests have no WebGL.
- **A script prepares the model:** it keeps the brass version, leaves out the unwanted parts, re-centres its parts, leaves the needle separate, and shrinks the textures. The 191 MB original is over GitHub's file limit, so it stays in `reference_images/` and only the result is committed.
- **Everything ships inside the app**, so it works offline. The model and lighting together should stay under 10 MB.
- **Drawing pauses** when the app is in the background.
- The e2e tests read the JSON on the page today. They'll check the accessible text instead.

## Parts

Four parts, each with its own plan and PR, and each leaving the app working. They build on each other in this order, so they can be stacked or landed one by one. Accessibility and tests belong to each part rather than coming at the end.

1. **Model and credits.** The preparation script, the app-sized model and lighting image, and the credits sheet with its button. The main screen still shows the JSON. Credits come first because this repo is public, so the credit has to arrive with the model.
2. **Compass.** The 3D compass on its paving replaces the JSON, with the needle, loading bar, opening button and problem messages. The park and distance show as plain text until the medallions arrive.
3. **Tilt.** The tilt sensor, the thumb gesture, the spring back to centre and the neutral pose.
4. **Medallions.** The slate ring and picker, saving the selected park, and the hidden radio group. The plain text goes.

## Left to the builder

- Texture size and format, within the 10 MB limit and as long as the dial stays sharp.
- The engraving font: a serif with an open licence, shipped in the app, because Android has no Georgia.
- Spring strengths, starting from the trial's.

## Still to check on phones

- A smooth frame rate, ideally 60 a second, on an ordinary phone as well as a new one.
- Motion access inside the iOS app, once there is an iOS project.
