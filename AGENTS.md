# Magic Compass

A free novelty phone app: a realistic compass that points to the nearest Disney theme park, or one the user picks, instead of north, and shows how many kilometres away it is. It's built with Ionic, Angular and Capacitor, and is meant for the app stores.

## Product constraints

- **Stay clear of Disney's trademarks.** The app is called Magic Compass, not Disney Compass, to avoid legal trouble. Don't use Disney logos, fonts, characters or artwork, and don't put Disney in the app's name, icon or ID. How to refer to the parks in the app is still undecided, so ask before adding park names to the UI or store listing.
- **It's free.** Don't add payments.
- **`reference_images/` is local only.** The photos belong to other people and this repo is public. Use them for inspiration, and never commit them or ship them in the app.

## Working in this repo

- Use Bun, never npm or npx. The commands are the scripts in `package.json`.
- Run unit tests with `ng test --watch false`, adding `--include=<spec file>` for one file. `bun test` starts Bun's own test runner, which can't run these specs.
- If the e2e tests can't find a browser, run `bunx playwright install chromium`.
- Prettier owns formatting and ESLint owns code quality. Don't add formatting rules to ESLint.
- Git hooks are in `lefthook.yml`. If one fails, fix the cause. Don't skip it with `--no-verify`.
- Import Ionic components from `@ionic/angular`, as the existing pages do.

## Angular conventions

From `ng generate ai-config`. Regenerate this section after a major Angular upgrade.

### TypeScript Best Practices

- Use strict type checking
- Prefer type inference when the type is obvious
- Avoid the `any` type; use `unknown` when type is uncertain

### Angular Best Practices

- Always use standalone components over NgModules
- Must NOT set `standalone: true` inside Angular decorators. It's the default in Angular v20+.
- Do NOT set `changeDetection: ChangeDetectionStrategy.OnPush` explicitly. `OnPush` is the default in Angular v22+.
- Use signals for state management
- Implement lazy loading for feature routes
- Do NOT use the `@HostBinding` and `@HostListener` decorators. Put host bindings inside the `host` object of the `@Component` or `@Directive` decorator instead
- Use `NgOptimizedImage` for all static images.
  - `NgOptimizedImage` does not work for inline base64 images.

### Accessibility Requirements

- It MUST pass all AXE checks.
- It MUST follow all WCAG AA minimums, including focus management, color contrast, and ARIA attributes.

### Components

- Keep components small and focused on a single responsibility
- Use `input()` and `output()` functions instead of decorators
- Use `model()` for two-way bound properties with `[(prop)]` syntax instead of pairing `input()` with `output()`
- Use `computed()` for derived state
- Use `linkedSignal()` for state derived from multiple reactive sources that must stay synchronized
- Prefer inline templates for small components
- Prefer Signal Forms (`@angular/forms/signals`) for new forms. They are stable in Angular v22+ and provide signal-based state, type-safe field access, and schema-based validation
- When not using Signal Forms, prefer Reactive forms instead of Template-driven ones
- Do NOT use `ngClass`, use `class` bindings instead
- Do NOT use `ngStyle`, use `style` bindings instead
- Do NOT import `CommonModule`, import only the directives and pipes the template uses, such as `AsyncPipe` or `DatePipe`
- When using external templates/styles, use paths relative to the component TS file.

### State Management

- Use signals for local component state
- Use `computed()` for derived state
- Keep state transformations pure and predictable
- Do NOT use `mutate` on signals, use `update` or `set` instead

### Templates

- Keep templates simple and avoid complex logic
- Use native control flow (`@if`, `@for`, `@switch`) instead of `*ngIf`, `*ngFor`, `*ngSwitch`
- Use the async pipe to handle observables
- Do not assume globals like (`new Date()`) are available.

### Services

- Design services around a single responsibility
- Prefer the `@Service` decorator over `@Injectable({providedIn: 'root'})` for new singleton services (Angular v22+)
- Use the `inject()` function instead of constructor injection
