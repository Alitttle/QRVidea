# Video Widgets are Video-tab HTML presets with Clip covers and publish-time SDK

Custom-page Stories / Video Carousel / Grid Wall / Floating Video ship as HTML presets under the Video tab (root `data-cp-video-widget`), not as GrapesJS `polyv-*` component types or a layout trait panel. Each Clip stores a cover plus Polyv `data-vid`; the editor supports double-click material replace and +/− (except Floating Video’s single Clip). Published pages get layout behavior, a singleton muted List Preview (`df: 1`), and a fullscreen Feed from `buildVideoWidgetRuntimeScript` in `buildFullHtml`.

We rejected embedding Kingsway widget codes, raw `mp4_link*` `<video>` previews, and per-card Polyv players: material select already binds by `vid`, direct MP4 paths are relative/unsafe for secure video, and a singleton List Preview plus Feed keeps publish UX close to the marketing demo without overloading the canvas (editor stays cover-only).
