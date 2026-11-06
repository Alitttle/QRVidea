import {buildCarouselRuntimeScript} from './reference/pages/custom-page/plugins/carousel';
import {buildVideoWidgetRuntimeScript} from './reference/pages/custom-page/plugins/video-widgets';
import {buildBottomNavRuntimeScript} from './reference/pages/custom-page/plugins/buttom-nav-templates';
import {buildPresetRouteRuntimeScript} from './reference/pages/custom-page/plugins/preset-route-link';
export const scripts=[buildCarouselRuntimeScript(),buildVideoWidgetRuntimeScript(),buildBottomNavRuntimeScript(),buildPresetRouteRuntimeScript()];
