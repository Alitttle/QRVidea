# kingsway-front AI Guide

## Project Summary

`kingsway-front` is the public Nuxt 3 site for Kingsway video pages, channel catalogs, and related viewer flows.

## Runtime Shape

- Nuxt 3 app (pages under `views/`, components under `components/`)
- Stack: Vue 3, TypeScript, Pinia, Element Plus, Swiper
- Catalog SSOT: `@kingsway/video-catalog`. Local is `file:../kingsway-video-catalog` (sibling clone required). CI must pin a private-npm version.

## What Lives Where

- `views`: route-level pages (home, category, video)
- `components`: shared UI; catalog public renderer lives in `components/catalog/`
- `hooks`: composition utilities, including `hooks/business/use-video-catalog-public`
- `utils/vue-utils/props-utils.ts`: `PropUtils`
- `stores`: Pinia

## Vue And Props Convention

- Vue SFC files use kebab-case (`catalog-public-renderer.vue`). Template tags use kebab-case.
- New or edited SFCs use `defineProps({ ... })` with `PropUtils` from `~/utils/vue-utils/props-utils`. See `components/catalog/catalog-public-renderer.vue`.
- `PropUtils.bool` defaults to `true`. Use `.def(false)` when the default is false.

## Catalog Rendering

Public catalog pages import SSOT views from `@kingsway/video-catalog/render` and types from `@kingsway/video-catalog`. Local `nuxt dev` aliases to sibling source if present; CI uses `node_modules` dist. Video hits go to the existing video route via `#video` slot, not a local player. Player still uses `NUXT_PUBLIC_PLAYER_SCRIPT_URL` + `loadScript`; catalog does not.

When catalog schema or slot contracts change, keep admin preview and this public renderer aligned.

## Working Rules For AI

- Prefer changing the route-level view or `components/catalog/` before touching unrelated shared UI.
- Reuse existing player, routing, and contact widgets; catalog is a document renderer, not a second player.
- Preserve public route names and query contracts unless a breaking change is requested.

## Common Commands

- Dev: `npm run dev`
- Catalog local: `npm run dev:videocatalog`
- Type check: `npm run type-check`
- Lint: `npm run lint`
