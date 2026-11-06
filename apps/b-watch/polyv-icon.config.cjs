/**
 * 文档地址：https://npm-registry.polyv.net/-/web/detail/@polyv/icons-cli
 */

/** @type {import('@polyv/icons-cli').IconLibraryCliConfig[]} */
module.exports = [
  {
    resourcesDir: './.icon-svgs',
    outDir: './components/component-icons',
    libraryType: 'vue-next',
    iconMap: './components/component-icons/map.ts',
    convertColorMode: 'all',
    mapExportPrefix: 'KvIcon',
    demoHtml: './.icon-svgs/demo/icon-demo.html',
    libraryName: 'Kingsway 页面图标',
    endOfLine: 'lf',
  },
];
