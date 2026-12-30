# Magic Compass

A free novelty phone app: a realistic compass that points to the nearest Disney theme park, or one the user picks, instead of north, and shows how many kilometres away it is. It's built with Ionic, Angular and Capacitor, and is meant for the app stores.

## Product constraints

- **Stay clear of Disney's trademarks.** The app is called Magic Compass, not Disney Compass, to avoid legal trouble. Don't use Disney logos, fonts, characters or artwork, and don't put Disney in the app's name, icon or ID. Refer to parks by place name only, such as "Paris" or "Anaheim", in both the UI and the store listing.
- **It's free.** Don't add payments.
- **`reference_images/` is local only.** The photos belong to other people and this repo is public. Use them for inspiration, and never commit them or ship them in the app.

## Working in this repo

- Use Bun, never npm or npx. The commands are the scripts in `package.json`.
- Run unit tests with `ng test --watch false`, adding `--include=<spec file>` for one file. `bun test` starts Bun's own test runner, which can't run these specs.
- If the e2e tests can't find a browser, run `bunx playwright install chromium`.
- Prettier owns formatting and ESLint owns code quality. Don't add formatting rules to ESLint.
- Git hooks are in `lefthook.yml`, which lists when the push checks run.
  - If a hook fails, fix the cause.
  - Never use `--no-verify`, even to delete a branch. Deleting one already skips the checks.
- Import Ionic components from `@ionic/angular`, as the existing pages do.

## Angular conventions

Read [docs/angular-conventions.md](docs/angular-conventions.md) before writing or changing any Angular code, including templates and styles.
