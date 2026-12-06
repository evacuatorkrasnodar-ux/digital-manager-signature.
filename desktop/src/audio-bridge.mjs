// A transport must be supplied by an installed, trusted desktop host.
// This module does not open a socket, discover a native service, or mock a connection.
export function createAudioBridge(transport) {
  if (typeof transport !== 'function') throw new TypeError('Native host transport required');
  async function send(command, fields = {}) {
    const response = await transport({protocol:1, command, ...fields});
    if (!response || response.protocol !== 1 || response.ok !== true ||
        !['experimental-route','direct-playback'].includes(response.mode) || typeof response.eqEnabled !== 'boolean' ||
        !Number.isSafeInteger(response.requestedRevision) || !Number.isSafeInteger(response.appliedRevision) ||
        response.appliedRevision > response.requestedRevision || !Array.isArray(response.availableBands) ||
        !response.gains || typeof response.gains !== 'object' ||
        response.capabilities?.eq !== true) throw new Error('Audio engine rejected command or returned invalid status');
    return response;
  }
  return Object.freeze({
    status: () => send('status'),
    setEnabled: enabled => {
      if (typeof enabled !== 'boolean') throw new TypeError('Boolean required');
      return send('setEnabled', {enabled});
    },
    setStage: ({width,balance,space}) => {
      if (![width,balance,space].every(Number.isFinite) || width<0 || width>150 || balance< -100 || balance>100 || space<0 || space>100) throw new RangeError('Invalid stereo stage');
      return send('setStage',{width,balance,space});
    },
    setEffects: ({bassDb,compressor,thresholdDb,ratio}) => {
      if (typeof compressor !== 'boolean' || ![bassDb,thresholdDb,ratio].every(Number.isFinite) || bassDb< -6 || bassDb>6 || thresholdDb< -36 || thresholdDb> -12 || ratio<2 || ratio>6) throw new RangeError('Invalid effects');
      return send('setEffects',{bassDb,compressor,thresholdDb,ratio});
    },
    setProfile: gains => {
      if (!gains || typeof gains !== 'object' || Array.isArray(gains)) throw new TypeError('Gain map required');
      const entries = Object.entries(gains);
      if (entries.length > 31 || entries.some(([hz, db]) => !/^[1-9][0-9]*$/.test(hz) || !Number.isFinite(db) || db < -6 || db > 6)) throw new RangeError('Invalid gain map');
      return send('setProfile', {gains:Object.fromEntries(entries)});
    }
  });
}
