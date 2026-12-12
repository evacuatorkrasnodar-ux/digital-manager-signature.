# SEYVEO Watch Collection
Settings → Устройства → Часы и браслеты opens the seven-face local gallery.
- Harmony: daily goals from Care; approved ring renderer.
- Live: original Signature canvas; approved clock voice for explicit tap.
- Digital Hi-Fi: thin digits and continuous 31-band bars, no sphere.
- Pixel Sound: pixel digits and 31-band segmented bars, no sphere.
Shared analogue SVG definitions, rendering and styles live here. Care keeps its existing interaction state, storage, voice and journal code and imports the shared renderer. The gallery choice is stored locally (separate from Care's interaction state). Digital displays use the existing passive output analyser only, never request mic or create a second audio graph. If the routed output is unavailable, the spectrum stays at rest. 31 visual bands are estimates from the existing 4096-point FFT; low adjacent bands can share a bin. No calibrated measurements or native wearable installation/sync yet. Browser and watch-size visual verification still required.

The gallery includes round and softly rounded rectangular preview formats, with the same seven faces in both. Classic has 12 numerals and center-pivot hands; its round version uses a true circular numeral layout. Shape and face preferences are local; rectangular previews are not installed watchOS faces. No watchOS device or browser visual test has been performed.

Night collection follows the resolved document theme automatically, including existing Graphite, Emerald, Sapphire and Copper palettes. SVG gradient stops, metal, numerals, progress and spectra are themed without changing the existing light theme, geometry or live Signature canvas. Applies to gallery and existing Care clock modes only. Native watch installation remains out of scope.

Visible seven-option palette below the preview (Auto, White Velvet, Classic Graphite, Emerald Royale, Midnight Sapphire, Copper Dune, Signature Red). Explicit colors affect only the watch gallery. Auto follows app theme. Preference saved separately from face and shape. Existing Care theme rules retained. 

Classic remains selected when changing between round and rectangular formats, and supports all existing palette choices. Browser visual verification remains pending.

Music Remote is not a separate face. The shared music controller remains available from spectrum faces in both shapes and all palettes. Tap the dial to reveal a same-surface controller using the existing Music studioToggle/studioNavigate/studioSeek and Adaptive Sound base-volume API. No new audio element, file picker or playback graph. Radio seeking is disabled; device-controlled volume may be unavailable. No native watch connection; this controls the current browser session. Visual and audio-device testing pending.

The retired full-screen Ambient screensaver and its gallery reparenting, idle timers, motion and touch handlers have been removed. The gallery is a standalone settings dialog. Music appearance is independent; a new screensaver must be implemented separately.

Classic Graphite is the default palette. The v2 preference migrates existing explicit non-Auto choices, and users may select Auto again. Signature Red is a new watch-only color.
