# Custom Page Editor Left Sidebar Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a left preset sidebar for the custom page GrapesJS editor so users can switch categories, append curated preset sections, and apply a page-wide theme.

**Architecture:** Keep the UI entry point inside `src/pages/custom-page/editor.vue`, but move preset data and theme logic into a dedicated helper module. Test the helper module first with Node's built-in test runner, then wire the Vue page to the tested helpers and verify the full flow in the browser.

**Tech Stack:** Vue 2.7 SFC with TypeScript setup script, GrapesJS, SCSS, Node `node:test`

---

### Task 1: Create the preset/theme helper module

**Files:**

- Create: `src/pages/custom-page/editor-presets.js`
- Test: `tests/custom-page-editor-presets.test.mjs`

**Step 1: Write the failing test**

```js
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PRESET_TABS,
  PRESET_GROUPS,
  THEMES,
  createThemeStyle,
  wrapPresetHtml
} from '../src/pages/custom-page/editor-presets.js';

test('preset tabs expose the six required categories', () => {
  assert.deepEqual(
    PRESET_TABS.map((item) => item.key),
    ['title', 'content', 'image', 'route', 'line', 'theme']
  );
});
```

**Step 2: Run test to verify it fails**

Run: `node --test tests/custom-page-editor-presets.test.mjs`
Expected: FAIL because `src/pages/custom-page/editor-presets.js` does not exist yet.

**Step 3: Write minimal implementation**

```js
export const PRESET_TABS = [
  { key: 'title', label: '标题' },
  { key: 'content', label: '正文' },
  { key: 'image', label: '图片' },
  { key: 'route', label: '导航' },
  { key: 'line', label: '分割线' },
  { key: 'theme', label: '主题' }
];
```

**Step 4: Run test to verify it passes**

Run: `node --test tests/custom-page-editor-presets.test.mjs`
Expected: PASS for the first test.

**Step 5: Extend the same test file for the next helper behaviors**

- Add tests for:
  - each non-theme category exposes at least two presets
  - `THEMES` contains named themes and color tokens
  - `createThemeStyle(theme)` returns CSS custom properties
  - `wrapPresetHtml(html)` returns a section wrapper for safe appending

### Task 2: Implement the full helper contract

**Files:**

- Modify: `src/pages/custom-page/editor-presets.js`
- Test: `tests/custom-page-editor-presets.test.mjs`

**Step 1: Write/extend failing tests**

```js
test('createThemeStyle serializes theme tokens to css variables', () => {
  const style = createThemeStyle(THEMES[0]);
  assert.match(style, /--cp-theme-primary:/);
  assert.match(style, /--cp-theme-primary-soft:/);
});

test('wrapPresetHtml keeps html inside a themed section wrapper', () => {
  const result = wrapPresetHtml('<div>demo</div>');
  assert.match(result, /custom-page-preset-section/);
  assert.match(result, /<div>demo<\/div>/);
});
```

**Step 2: Run tests to verify they fail**

Run: `node --test tests/custom-page-editor-presets.test.mjs`
Expected: FAIL because helper functions are incomplete.

**Step 3: Write minimal implementation**

- Export:
  - `PRESET_TABS`
  - `PRESET_GROUPS`
  - `THEMES`
  - `DEFAULT_THEME_ID`
  - `createThemeStyle(theme)`
  - `getThemeById(themeId)`
  - `wrapPresetHtml(html)`
- Curate a small preset set per category based on the provided example files.
- Rewrite accent colors inside curated preset HTML to use CSS variables.

**Step 4: Run tests to verify they pass**

Run: `node --test tests/custom-page-editor-presets.test.mjs`
Expected: PASS

### Task 3: Wire the sidebar UI into the editor page

**Files:**

- Modify: `src/pages/custom-page/editor.vue`
- Reference: `test/tools-example/style.css`

**Step 1: Add the failing page-level test surrogate**

Since this repo does not have a Vue component test harness for this page, treat the helper test coverage as the automated red step and add the UI wiring only after helper tests are green.

**Step 2: Implement the Vue state and layout**

- Add reactive state for:
  - active tab
  - active theme id
  - preset groups
  - theme list
- Update the template so `editor-main` contains:
  - left custom sidebar
  - existing editor content
  - existing AI sidebar

**Step 3: Implement insertion and theme application**

- Add helpers in `editor.vue` to:
  - append preset HTML to the end of the GrapesJS page
  - select the inserted component
  - apply CSS variables to the page wrapper / canvas body
  - re-apply theme styles after `loadProjectData()`

**Step 4: Run the helper tests again**

Run: `node --test tests/custom-page-editor-presets.test.mjs`
Expected: PASS and no regression in the helper contract.

### Task 4: Style the sidebar and preserve canvas behavior

**Files:**

- Modify: `src/pages/custom-page/editor.vue`

**Step 1: Implement scoped SCSS**

- Add sidebar shell, tab button, card list, preview card, and theme swatch styles.
- Ensure the canvas remains centered and the new sidebar does not overlap the existing right AI sidebar.
- Keep fullscreen mode usable.

**Step 2: Run lint checks for the edited file**

Run: `pnpm eslint src/pages/custom-page/editor.vue`
Expected: PASS

### Task 5: Verify in the browser and fix runtime issues

**Files:**

- Modify if needed: `src/pages/custom-page/editor.vue`
- Modify if needed: `src/pages/custom-page/editor-presets.js`

**Step 1: Start the local app**

Run: `pnpm dev`
Expected: local dev server starts successfully.

**Step 2: Verify manually with browser devtools**

- Log in with the provided test account.
- Open the custom page editor.
- Check that:
  - all six tabs render
  - cards switch with tabs
  - clicking a non-theme preset appends content to the end of the page
  - clicking a theme preset changes existing themed blocks
  - console has no new errors

**Step 3: Fix any discovered issues**

- If console or runtime errors appear, fix them and re-run:
  - `node --test tests/custom-page-editor-presets.test.mjs`
  - `pnpm eslint src/pages/custom-page/editor.vue`
  - browser verification

### Task 6: Final verification

**Files:**

- Verify: `src/pages/custom-page/editor.vue`
- Verify: `src/pages/custom-page/editor-presets.js`
- Verify: `tests/custom-page-editor-presets.test.mjs`

**Step 1: Run automated verification**

Run: `node --test tests/custom-page-editor-presets.test.mjs`
Expected: PASS

Run: `pnpm eslint src/pages/custom-page/editor.vue src/pages/custom-page/editor-presets.js`
Expected: PASS

**Step 2: Perform browser verification**

- Re-check insertion, theme switching, and console health.

**Step 3: Prepare summary**

- Summarize changed behavior, mention validation commands, and note any residual gaps if present.
