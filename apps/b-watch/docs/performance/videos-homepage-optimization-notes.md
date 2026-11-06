# /videos Homepage Performance Notes

## Background

Target page:

- `https://dev-qa-kingsway-2.igeeker.org/videos`

Primary goal:

- improve mobile Lighthouse / PageSpeed performance without changing the page's existing visual style or desktop interaction behavior

## Stable findings

These points were confirmed repeatedly across local Lighthouse runs and PageSpeed Insights:

1. The current LCP is not an image.
2. The LCP element is the hero description text:
   - `div.mce-content-body > div.c-hero-box__description > ol > li`
3. Mobile is the main battlefield.
4. Desktop can already reach about `90+`, while mobile often stays around `60`.
5. Mobile score loss is mainly on:
   - `FCP`
   - `LCP`
   - `SI`
6. `TBT` is usually not the main bottleneck on mobile for this page.

## What actually hurt performance

### 1. Hero text became the LCP

This changed the optimization direction.

It means:

- improving image priority alone cannot solve the main LCP problem
- the browser is waiting too long before that hero text is considered fully rendered

### 2. Render-blocking CSS is the main visible bottleneck

The recurring CSS chunks on the critical path were:

- `channel-header.*.css`
- `channel-box-list.*.css`
- `navigation.*.css`
- `grid-video-card.*.css`
- multiple `index.*.css`
- earlier also `mobile-popup.*.css`

This repeatedly showed up in Lighthouse render-blocking requests and network dependency tree.

### 3. Earlier SSR scope was too large

At one point the homepage SSR output included too much below-the-fold content, including many cards and slides.

That caused:

- more CSS in `<head>`
- more SSR HTML volume
- more hydration work
- more delay before hero text visually stabilized

### 4. TTFB matters, but it is not the only problem

Homepage SSR originally had repeated `checkCname()` and avoidable request serialization.

That affected:

- document response
- FCP
- LCP

But even after some TTFB improvement, hero text render delay was still the larger remaining issue.

## Changes that were useful

### 1. SSR request parallelization

Useful changes:

- remove repeated `checkCname()`
- fetch channel setting and homepage data in parallel
- let homepage data and navigation loading overlap more

Effect:

- helps TTFB and document response
- worth keeping

### 2. Shrinking SSR scope

Useful direction:

- keep header + first visible content region in SSR
- delay more below-the-fold content

Effect:

- reduced SSR output size
- reduced non-critical content in initial HTML

### 3. Removing `mobile-popup` from the homepage critical path

Making channel-info dialogs async was effective.

Result:

- `mobile-popup.*.css` disappeared from the homepage `<head>`
- render-blocking CSS list became shorter

This was one of the clearest wins.

### 4. Removing desktop navigation dependency on Element Plus popover CSS

Replacing desktop navigation popover implementation with a lighter CSS-driven dropdown removed unnecessary dependency pressure from that path.

### 5. Splitting non-Hero box components out of the first channel-box-list dependency graph was not a clean win

`channel-box-list` originally imported every box type synchronously:

- `HeroBox`
- `MagicBox`
- `CategoryBox`
- `OriginBox`

This made it easier for category/origin/video-column related styles to join the homepage critical path even when the first visible box mainly needed Hero rendering.

Tested split:

- keep `HeroBox` synchronous because it is frequently the LCP area
- lazy-load `MagicBox`, `CategoryBox`, and `OriginBox`

Observed result:

- `channel-box-list.*.css` became slightly smaller
- initial request/script/style counts increased
- desktop Lighthouse became unstable in one local run
- mobile did not get a clear enough gain to justify the added resource shape risk

Decision:

- do not keep this split by default
- prefer synchronous box imports here unless we can split by actual first visible box type without increasing early request count

## Pitfalls / regressions we hit

### 1. Optimizing mobile by replacing a shared card can break desktop behavior

We replaced hero additional video cards with a lightweight component.

This improved the mobile card path, but introduced regressions:

- desktop hover autoplay stopped working
- blurred background disappeared

Lesson:

- when desktop and mobile share one component slot, do not assume a mobile optimization is safe for desktop interaction
- keep desktop behavior if it is part of the product expectation

### 2. Async component splitting is not always a free win

Some async imports initially increased request count and chunk count instead of helping.

Lesson:

- do not assume `defineAsyncComponent()` automatically improves Lighthouse
- always verify real HTML head output, request count, and CSS chain after deployment

### 3. “Looks smaller in code” does not equal “LCP improves”

Several changes reduced SSR volume or removed chunks, but LCP still stayed bad because the LCP element was text and its render delay remained high.

Lesson:

- always confirm what the actual LCP element is before optimizing
- optimize for the real LCP element, not the assumed one

### 4. Lighthouse and PSI fluctuate

Different runs produced different absolute scores.

Lesson:

- compare both score and structure
- trust repeated structural signals more than a single absolute number
- examples of stable structural signals:
  - same LCP element
  - same blocking CSS families
  - same critical request chain shape

## Current optimization principles for this page

1. Preserve desktop interaction behavior.
2. Be more aggressive on mobile than desktop.
3. Prefer removing non-essential CSS from the critical path over micro-tuning images.
4. Treat hero text render delay as the real LCP problem.
5. Verify each optimization with:
   - Lighthouse JSON
   - actual SSR HTML `<head>`
   - request/script/stylesheet counts

## Current remaining bottlenecks

At this stage, the biggest remaining suspects are still:

- hero description text render delay
- `channel-header.*.css`
- `channel-box-list.*.css`
- `navigation.*.css`
- `grid-video-card.*.css`
- several `index.*.css`

## Practical checklist for future work

Before making another homepage performance change, check:

1. What is the current LCP element?
2. Did the number of initial stylesheets change?
3. Did a new async split accidentally add more requests?
4. Did mobile improve without breaking desktop behavior?
5. Did the page style stay visually consistent?

## Recommendation going forward

For this page, the safest strategy is:

1. keep desktop behavior stable
2. keep mobile-specific simplification isolated to mobile
3. keep validating the homepage `<head>` after each deploy
4. keep focusing on render-blocking CSS and hero text render timing
