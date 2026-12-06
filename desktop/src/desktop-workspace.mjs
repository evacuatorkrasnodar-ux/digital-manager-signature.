// Desktop layout and capability contracts. No DOM or native driver dependency.
export const DESKTOP_CONTRACT_VERSION = 1;

export function resolveDesktopWorkspace({width,height}) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width<=0 || height<=0) {
    throw new RangeError('Expected positive viewport dimensions in logical pixels');
  }
  const layout = width>=1440 && height>=860 ? 'studio' : width>=960 ? 'compact' : 'single';
  return Object.freeze({
    layout,
    columns: layout==='studio' ? 3 : layout==='compact' ? 2 : 1,
    overflow: layout==='studio' ? 'fit-or-workspace-scroll' : 'workspace-scroll',
    transport: 'fixed',
    scale: 1
  });
}

// Names of prospective host capabilities, not claims about current implementation.
export const DESKTOP_CAPABILITIES=Object.freeze([
  'localLibrary','systemMediaKeys','audioDeviceSelection','wasapiShared',
  'wasapiExclusive','asio','nativeDsp','hardwareRendering','secureCredentialStorage'
]);

export function unavailableDesktopCapabilities() {
  return Object.freeze(Object.fromEntries(DESKTOP_CAPABILITIES.map(key=>[key,false])));
}
