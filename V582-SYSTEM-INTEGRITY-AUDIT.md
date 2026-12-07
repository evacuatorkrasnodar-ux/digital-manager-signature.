# V582 — System Integrity Audit

Date: 2026-12-07. Baseline: V581, commit e7f193035b54cb14f1cc3bb434816065cab718fb (main).

## Executed checks

- JavaScript compilation via Function constructor: 7/7 modules passed (syntax only): seyveo-soundlab-runtime.js, seyveo-music.js, seyveo-home-music.js, seyveo-adaptive-sound.js, seyveo-music-smart.js, seyveo-sound-lab.js, seyveo-intelligence-core.js.
- HTML source inspection: index.html (208 script src references), sayvi-chat-new.html (29). No duplicate script paths after removing query strings, and no duplicates among quoted ID attributes matched by the source scan. This is not a DOM/rendered-page validation.
- Executed isolated functions extracted from the actual Sound Lab runtime and Intelligence Core: 18/18 checks passed:
  1. Silence excludes harmonic evidence.
  2. Synthetic harmonic family detected.
  3. Invalid FFT resolution rejected.
  4. V579/V580 harmonic evidence parity across 100 deterministic synthetic spectra.
  5. V579/V580 music observation summary parity across 100 deterministic synthetic windows.
  6. Stable signal recognized.
  7. Insufficient sample count rejected.
  8. Discontinuous observation window rejected.
  9. Nonfinite measurement rejected.
  10. Silence resets observation.
  11. Rolling observation history capped at 40.
  12. Natural Sound restraint rejects unready data.
  13. Natural Sound restraint limits high-risk correction.
  14. Harmonic protection reduces correction.
  15. Intelligence Core rejects unknown workspace.
  16. Intelligence Core rejects blank request.
  17. Intelligence Core rejects cross-workspace proposal.
  18. Intelligence Core requires review for write proposals.

Comparison reference: 508bbfc8baadf30e44b29eaada23c5b0678860b5 (V579). Seed: 1234567; LCG multiplier 1664525 and increment 1013904223; unsigned 32-bit state.

## Source observations (not runtime tests)

- Sound Lab close path contains cancellation of rendering, measurement, microphone and garage resources and saves profile when closing an open session.
- V581 Home and music module cache identifiers are present in index.html; Sound Lab lazy loader references V580.
- Shared signature-r162 and intelligence-core scripts have different cache query versions between Home and chat. This can cause independently cached copies; no regression was reproduced. Verify compatibility before harmonizing versions.
- No production code, styles, audio parameters, or user data were modified in this audit.

## Release limitations

Browser integration, PWA service worker behavior, profile restoration, real DSP routing/overload, listening tests, 3D rendering, actual FPS, memory usage and iPhone/desktop UI behavior are not verified by these tests. The audit is a partial source-level and isolated-function check, not a full release certification. Keep V581 as the runtime baseline until device-level verification.

