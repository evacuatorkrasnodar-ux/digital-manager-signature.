# SEYVEO Browser — Performance First (V90)

## Engineering targets (not measured results)
Baseline: Windows PC i5-12600K / 32 GB, iPhone X Safari/WebKit; cold and warm runs measured separately. Test the start page, a search result view, one representative external page, and five tabs. Record the OS/browser versions, build, network profile, and index size. These targets are provisional until measured.

| Metric | Initial target |
| --- | --- |
| First usable start page, warm local load | <= 300 ms |
| Cold start of browser shell, excluding OS engine startup | <= 1 s |
| Initial browser-specific compressed JS/CSS payload | <= 200 KiB, excluding shared SEYVEO shell and external content |
| Browser shell additional JS heap, idle | <= 20 MiB, relative to the same SEYVEO build before opening browser |
| Idle CPU attributable to browser shell | <= 1% of total machine CPU, averaged over 60 s |
| Local search, warm index of 10,000 pages | p95 <= 500 ms, including server process/serialization |
| Scroll and navigation on 60 Hz device | aim for 60 FPS; p95 frame interval <= 20 ms on own UI |

Measure real total RSS/PSS and installation size separately, including renderer processes and shared dependencies. Do not equate JS heap with total RAM. Third-party sites, native browser engines, network latency and OS scheduling are outside shell-only budgets. No universal RAM or FPS guarantees.

## Architecture constraints
- Reuse supported platform web engine; do not bundle a second engine solely for SEYVEO. Native distribution decision depends on platform capabilities.
- One active visible page; suspend inactive tabs where supported. Preserve session state; do not interrupt intentional background audio or downloads.
- Use one browser navigation and search surface. Remove superseded code only after behavior parity is tested.
- Lazy-load optional features. No new framework just for search, no always-running animation when hidden, no continuous polling without a demonstrated requirement.
- Search index separate from client bundle; bounded results, explicit requests, cancel stale client requests. Client cancellation alone does not guarantee a running backend process is stopped.
- LLM, voice recognition, crawler and archive imports are separate optional workloads. No model invocation for ordinary index lookup. Do not run imports during voice preparation or model training on the same machine.
- Do not weaken web security, accessibility, data integrity, or user privacy for speed.

## Release gate
Record baselines before optimizations and after each relevant change. Test cold/warm startup, idle and foreground CPU, heap/RSS, search p50/p95, scrolling and tab restoration. No unmeasured performance claims. Investigate regressions >10% on identical test conditions, allowing for measurement noise. A fixture test is not a device benchmark. Do not activate production index or restart user's services without a separate readiness check.
