# SEYVEO V600 — Sound Intelligence Foundation

## Baseline
Production sound runtime and UI are unchanged from V599 (V598 adaptive runtime). Baseline commit: `17eb7c8926fa0b9949ebdfb746a5107073cbbc91`. V600 adds a repeatable regression entry point only; it is not a new DSP algorithm or a trained neural model.

## Existing capabilities covered
- Local music-context and digital signal policies, with five separate environments: car, Hi-Fi, cinema, headphones, Reference.
- Scoped user preference and recording memory; explicit feedback, bounded learning and vetoes.
- Coordinated optional EQ, spatial and dynamics authority; preservation budget; digital overload forecast, confidence and independent protection.
- Final publication gate and observational diagnostic intent; explicit permission remains required for existing recovery actions.

## Acceptance evidence
V590–V599: ten suites exercised on the pinned baseline using the JavaScript execution harness (Node API imports adapted; V590 isolated context simulated). V591–V599 reported 2500 checks/assertions in aggregate, including 2072 assertions across 140 synthetic combinations in V599; V590 separately passed 16 cases (21 assertions). These are not 2521 independent hardware measurements. Native Node runner execution, browser playback, acoustic calibration, listening quality and device performance remain unverified in this review.

## Repeatable check
From repository root, with Node.js installed:

```sh
node scripts/soundlab-v600-foundation.mjs
````

All ten suites must exit successfully; a failing or unlaunchable suite makes the runner exit nonzero. No background jobs or CI schedule added. Older V550–V575 suites are outside this baseline rerun.

## Release gate before acoustic claims
- Compare playback with director off/on at matched perceived loudness, check bass, vocals, treble and transients.
- Confirm switching profiles, manual pause, track changes and A/B on desktop and iPhone Safari/PWA.
- Check CPU, frame timing, memory, audio interruptions and controls on actual devices.
- Measure actual supported output channels and acoustic response with calibrated equipment; never infer a physical channel or room response solely from digital telemetry.

Keep the current interface and saved preferences. Further functional changes should be driven by a reproduced defect or measured benefit rather than version increments alone.
