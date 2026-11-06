# Carousel is an image preset with canvas toolbar and export runtime

Custom-page carousels ship as HTML presets under the Image tab (not a GrapesJS `polyv-*` component type or full config dialog). Editing uses canvas dots plus a +/− toolbar; published pages get behavior from `buildCarouselRuntimeScript` in `buildFullHtml`, matching bottom-nav/category export runtimes.

We rejected a `polyv-carousel` type and a slide-list dialog to stay consistent with other image presets (double-click material replace, `nav-list` route binding) and avoid a heavier editor surface for a head-banner use case.
