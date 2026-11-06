# Custom Page Editor

Glossary for the custom-page visual editor and its published standalone HTML pages.

## Language

**Custom Page**:
The editable page entity and editor domain; routes and APIs use `custom-page`.
_Avoid_: treating route slug as the product name

**Super QR**:
The user-facing product name for Custom Page (zh: 超级二维码; en: Super QR).
_Avoid_: 图文二维码, Image & Text QR, 超级图文二维码, 超级视频图文二维码 (product-shell copy)

**Carousel**:
A multi-image preset block under the Image sidebar tab; root marked with `data-cp-carousel`.
_Avoid_: Banner slider, swiper, polyv-carousel

**Slide**:
One page inside a Carousel that holds a replaceable image and optional route link (`.cp-carousel__slide`).
_Avoid_: Frame, page, item

**Dot**:
A pagination control that selects the current Slide; count stays in sync with Slides.
_Avoid_: Bullet, indicator alone (prefer Dot)

**Carousel Toolbar**:
Editor-only floating controls shown when the Carousel root is selected; used to add/remove Slides (+ / −).
_Avoid_: Config dialog, trait panel

**Video Widget**:
An interactive multi-Clip preset under the Video sidebar tab (Stories, Video Carousel, Grid Wall, or Floating Video); root marked with `data-cp-video-widget`.
_Avoid_: Kingsway widget, polyv-video-widget, video block (prefer Video Widget for this family)

**Video Carousel**:
A Video Widget that shows Clips as a horizontal strip of portrait cards.
_Avoid_: Carousel (that term is Image-tab only), filmstrip, swiper

**Stories**:
A Video Widget that shows Clips as a horizontal row of circular covers.
_Avoid_: Instagram stories, story ring alone

**Stories Toolbar**:
Editor-only +/- controls on the Stories root when the Stories block or a Clip inside it is selected. Stories Clips do not show the corner route action bar (circles are too small).
_Avoid_: Clip action bar / route hover toolbar on Stories Circles

**Grid Wall**:
A Video Widget that shows Clips in a responsive grid of portrait cards.
_Avoid_: Video grid, masonry

**Floating Video**:
A Video Widget with a single Clip shown as a fixed circular control at the bottom-left of the page viewport (editor canvas iframe and published page; at most one per page; lifts above bottom-nav).
_Avoid_: PiP, float ball, sticky video

**Clip**:
One replaceable Polyv video slot inside a Video Widget (cover image + video id).
_Avoid_: Slide, Item, Frame

**Feed**:
The fullscreen vertical playback surface opened from a Video Widget; its sequence is only that widget’s Clips that have a video id.
_Avoid_: Modal player, TikTok layer, lightbox

**List Preview**:
Muted lowest-definition playback of one Clip at a time on the published page list surface (not in the editor canvas).
_Avoid_: Hover mp4, inline player per card
