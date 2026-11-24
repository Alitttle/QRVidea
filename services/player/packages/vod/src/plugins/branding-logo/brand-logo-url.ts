/** The original artwork stays outside the player JavaScript bundle. */
export function resolveBrandLogoUrl(scriptUrl: string | undefined, moduleUrl: string): string {
  if (scriptUrl) return new URL('qrvidea.svg', scriptUrl).href;
  const devSource = moduleUrl.indexOf('/src/');
  if (devSource !== -1) return new URL(moduleUrl.slice(0, devSource) + '/qrvidea.svg').href;
  // ESM output lives in dist/esm; the public asset is in dist.
  return new URL(moduleUrl.includes('/esm/') ? '../qrvidea.svg' : 'qrvidea.svg', moduleUrl).href;
}
