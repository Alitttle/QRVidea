# Custom Page Editor Left Sidebar Design

**Background:** The custom page editor currently exposes only the GrapesJS canvas plus the existing top material toolbar. The new requirement is a left-side preset toolbar that lets users switch between content categories and add prebuilt sections directly into the page.

**Goal:** Add a visual preset sidebar to `src/pages/custom-page/editor.vue` with tabs for `标题`、`正文`、`图片`、`导航`、`分割线`、`主题`, and support one-click insertion of preset components into the end of the GrapesJS page.

## UI Design

- Add a custom sidebar on the left side of the editor canvas area.
- Keep the current center canvas layout and right AI sidebar behavior unchanged.
- Use a compact tab strip and a scrollable preset card list, visually aligned with the provided screenshot and `test/tools-example/style.css`.
- Show a live selected state for the active tab and active theme.

## Preset Model

- Define a local preset source grouped by category.
- Each preset includes:
  - `id`
  - `category`
  - `name`
  - `previewText` or preview metadata for the sidebar card
  - `html`
  - optional `themeId`
- The preset source will be stored outside the Vue template logic so the editor view stays maintainable.

## Insertion Behavior

- Clicking a preset appends its HTML to the end of the GrapesJS page.
- After insertion, select the new component so the user gets immediate feedback.
- The insertion path should go through a small helper so it is testable without mounting the full editor.

## Theme System

- Introduce a page-level theme token model instead of hard-coded component colors.
- Themes will be represented with CSS variables on the page wrapper, for example:
  - `--cp-theme-primary`
  - `--cp-theme-primary-soft`
  - `--cp-theme-text-strong`
  - `--cp-theme-border`
- Presets that need theme linkage will use these variables in their inline styles or theme classes.
- Choosing a `主题` preset updates the page wrapper variables and makes existing themed sections change together.

## HTML Adaptation Strategy

- The example files in `test/tools-example/*.html` are source inspiration, not direct drop-in payloads.
- For each category, extract a small curated set of representative layouts.
- Rewrite hard-coded accent colors in these curated layouts to CSS variables so title, navigation, separator, and related blocks react to theme changes.
- Keep the HTML output compatible with the existing `buildFullHtml()` export flow.

## File Changes

- Modify `src/pages/custom-page/editor.vue`
  - render the sidebar
  - manage active tab/theme state
  - call insertion and theme helpers
- Add a preset helper module under `src/pages/custom-page/`
  - preset definitions
  - theme definitions
  - append/theme helper functions
- Add Node-based unit tests under `tests/`
  - validate grouped preset data
  - validate wrapper/theme CSS generation
  - validate append behavior contract

## Risks And Mitigations

- `loadProjectData()` may restore pages without the new theme wrapper styles.
  - Mitigation: normalize the wrapper/theme variables after editor load and after project restore.
- Hard-coded colors inside old content will not automatically react to theme switching.
  - Mitigation: ensure all new curated presets use variables; old content remains backward compatible.
- Sidebar card previews should not depend on full canvas rendering.
  - Mitigation: keep sidebar preview metadata lightweight and independent from GrapesJS internals.

## Validation Plan

- Unit test the preset/theme helper module first.
- Run targeted tests for the helper module.
- Start the local project and verify the editor page manually.
- Use browser devtools to log in, open the editor page, click each tab, insert sample presets, switch themes, and inspect console errors.
