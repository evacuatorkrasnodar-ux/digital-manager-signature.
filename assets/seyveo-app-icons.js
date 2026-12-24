/* SEYVEO · approved application icons. Single source for Home and Card Studio.
   A card's source determines the icon; its action does not invent a second icon. */
(function(root){
'use strict';
const glyphs=Object.freeze({
 cards:'<path d="M19 9h27a6 6 0 0 1 6 6v32a6 6 0 0 1-6 6H19a6 6 0 0 1-6-6V15a6 6 0 0 1 6-6Z" fill="none"/><path d="M11 17H9a4 4 0 0 0-4 4v28a4 4 0 0 0 4 4h2" opacity=".55"/><path d="m32 22 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="var(--sv-icon-blue-wash,#e5edf3)" stroke-width="1.8"/><circle cx="45" cy="19" r="2" fill="var(--sv-icon-blue-wash,#e5edf3)" stroke="none"/>',
 music:'<path d="m27 20 23-6v28M27 20v26M27 26l23-6" stroke-width="2.2"/><path data-ink="accent" d="M26.8 46.5c0 4.3-4.2 7.4-9.5 7.4-5.2 0-8.2-2.7-7-6.1 1-3.3 4.5-5.5 9.5-5.5 4.2 0 7 1.6 7 4.2ZM49.8 42.5c0 4.3-4.2 7.4-9.5 7.4-5.2 0-8.2-2.7-7-6.1 1-3.3 4.5-5.5 9.5-5.5 4.2 0 7 1.6 7 4.2Z" fill="var(--sv-icon-blue-wash,#e5edf3)" stroke-width="2"/><path data-ink="glint" d="m29 21 20-5v3l-20 5Z" fill="var(--sv-icon-blue-wash,#e5edf3)" stroke="none" opacity=".55"/>',
 documents:'<path d="M17 7h24l10 10v32a6 6 0 0 1-6 6H17a6 6 0 0 1-6-6V13a6 6 0 0 1 6-6Z" fill="none"/><path d="M41 7v8a3 3 0 0 0 3 3h7" stroke-width="1.9"/><path d="M20 28h23M20 35h18" stroke-width="2.1" opacity=".85"/><path d="M20 46c4-5 5 3 9-1 3-3 4-3 6 0 2 2 5-1 8-1" stroke-width="2.5"/><circle cx="46" cy="44" r="3.2" fill="var(--sv-icon-blue-wash,#e5edf3)" stroke-width="1.7"/>',
 wallet:'<path d="M14 17v-5a6 6 0 0 1 6-6h28M11 17h39a6 6 0 0 1 6 6v24a7 7 0 0 1-7 7H11a7 7 0 0 1-7-7V24a7 7 0 0 1 7-7Z" fill="none"/><path d="M42 30h14v14H42a7 7 0 0 1 0-14Z" fill="var(--sv-icon-green-wash,#e4eee8)" stroke-width="1.9"/><circle cx="44" cy="37" r="2.5" fill="var(--sv-icon-green-wash,#e4eee8)" stroke="none"/><path d="M14 23h20" opacity=".45" stroke-width="1.8"/>',
 notebook:'<path d="M16 8h28l8 8v33a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6Z" fill="none"/><path d="M44 8v6a2 2 0 0 0 2 2h6" stroke-width="1.9"/><path d="M17 42c5-8 7-14 10-12 3 2-4 12 1 11 4-1 6-10 9-10 3 0-1 8 2 8 2 0 4-2 6-4" stroke-width="2.6"/><path d="m40 23 10-10a3.4 3.4 0 0 1 5 5L45 28l-7 2Z" fill="var(--sv-icon-blue-wash,#e5edf3)" stroke-width="1.7"/><path d="m48 15 5 5M19 49h14" stroke-width="1.8" opacity=".7"/>',
 calendar:'<rect x="9" y="12" width="46" height="44" rx="6" fill="none"/><path d="M9 24h46M21 7v12M43 7v12" stroke-width="2.2"/><text x="32" y="47" data-app-calendar-day="" fill="currentColor" stroke="none" text-anchor="middle" font-family="system-ui,sans-serif" font-size="24" font-weight="570" font-variant-numeric="tabular-nums"></text>',
 health:'<path d="M32 55S8 41 8 24c0-8 5.7-14 13-14 5.2 0 8.7 2.5 11 6.3 2.3-3.8 5.8-6.3 11-6.3 7.3 0 13 6 13 14 0 17-24 31-24 31Z" fill="none"/><path data-ink="accent" d="M16 32h9l5-9 8 19 5-10h7" stroke-width="2.35"/><path data-ink="glint" d="M24 16c-3 0-6 2-7 6" opacity=".38" stroke-width="1.8"/><circle data-ink="glint" cx="44" cy="17" r="2.2" fill="var(--sv-icon-rose-wash,#f2e5e5)" stroke="none"/>',
 browser:'<circle cx="32" cy="32" r="24" fill="none"/><path d="M8 32h48M32 8c-8 7-12 16-12 24s4 17 12 24M32 8c8 7 12 16 12 24s-4 17-12 24" stroke-width="2"/><path d="M13 20c11 5 27 5 38 0M13 44c11-5 27-5 38 0" opacity=".68" stroke-width="1.8"/>',
 mail:'<path d="M14 15V9a5 5 0 0 1 5-5h26a5 5 0 0 1 5 5v6" opacity=".53"/><rect x="7" y="15" width="50" height="37" rx="6" fill="none"/><path d="m9 19 20 16a5 5 0 0 0 6 0l20-16M10 48l16-14M54 48 38 34" stroke-width="2"/><path d="M21 10h22" stroke-width="1.8" opacity=".48"/><circle cx="48" cy="22" r="2.3" fill="var(--sv-icon-blue-wash,#e5edf3)" stroke="none"/>',
 contacts:'<rect x="11" y="6" width="42" height="51" rx="6" fill="none"/><path d="M24 6v7h16V6" stroke-width="1.8"/><circle cx="32" cy="27" r="7" fill="var(--sv-icon-blue-wash,#e5edf3)" stroke-width="1.9"/><path d="M19 45c1-9 6-13 13-13s12 4 13 13M21 50h22" stroke-width="2"/><circle cx="47" cy="17" r="2.2" fill="var(--sv-icon-blue-wash,#e5edf3)" stroke="none"/>',
 care:'<path d="M32 27C25 22 23 18 24 13c1-5 5-7 8-3 3-4 7-2 8 3 1 5-1 9-8 14Z" fill="var(--sv-icon-rose-wash,#f2e5e5)" stroke-width="1.9"/><path d="M7 37c5-4 9-3 14 0l7 5h8l7-5c5-3 9-4 14 0M7 42c3 9 10 14 19 15h12c9-1 16-6 19-15" stroke-width="2.3"/><path d="M17 43c5-2 8 0 11 2M47 43c-5-2-8 0-11 2" opacity=".64" stroke-width="1.8"/>',
 family:'<circle cx="23" cy="24" r="7" fill="var(--sv-icon-blue-wash,#e5edf3)" stroke-width="1.9"/><circle cx="43" cy="28" r="5.7" fill="none" stroke-width="1.9"/><path d="M7 54v-6c0-10 6-16 16-16s16 6 16 16v6M38 39c10-1 17 5 17 14v1" stroke-width="2.2"/><path d="M15 12c4-4 10-5 15-2" opacity=".43" stroke-width="1.7"/>',
 'smart-home':'<path d="M7 27 32 7l25 20M13 23v30h38V23" fill="none" stroke-width="2.2"/><path d="M20 36c7-7 17-7 24 0M25 42c4-4 10-4 14 0" stroke-width="1.9"/><circle cx="32" cy="48" r="3" fill="var(--sv-icon-green-wash,#e4eee8)" stroke-width="1.7"/><path d="M53 8v9M48.5 12.5h9" stroke-width="1.7" opacity=".58"/>',
 'business-pulse':'<rect x="10" y="10" width="44" height="44" rx="7" fill="none" stroke-width="2"/><path d="M5 33h14l7-16 11 29 8-18 5 5h9" stroke-width="2.5"/><circle cx="49" cy="33" r="3" fill="var(--sv-icon-green-wash,#e4eee8)" stroke-width="1.8"/><path d="M17 50h30" stroke-width="1.7" opacity=".4"/>',
 'business-chats':'<path d="M13 10h33a7 7 0 0 1 7 7v22a7 7 0 0 1-7 7H26L12 55V17a7 7 0 0 1 7-7Z" fill="none"/><path d="M22 24h21M22 32h15" stroke-width="2.1"/><path d="M53 21h2a4 4 0 0 1 4 4v22a4 4 0 0 1-4 4h-8" opacity=".5" stroke-width="1.8"/><circle cx="44" cy="32" r="2.2" fill="var(--sv-icon-blue-wash,#e5edf3)" stroke="none"/>',
 'business-mail':'<rect x="7" y="16" width="50" height="37" rx="6" fill="none"/><path d="m9 20 20 16a5 5 0 0 0 6 0l20-16" stroke-width="2.1"/><path d="M24 16v-5a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v5" stroke-width="1.9"/><circle cx="32" cy="44" r="4" fill="var(--sv-icon-blue-wash,#e5edf3)" stroke-width="1.7"/><path d="M32 42v4" stroke-width="1.7"/>',
 'business-documents':'<path d="M17 7h24l10 10v32a6 6 0 0 1-6 6H17a6 6 0 0 1-6-6V13a6 6 0 0 1 6-6Z" fill="none"/><path d="M41 7v8a3 3 0 0 0 3 3h7M20 27h23M20 34h19" stroke-width="2"/><circle cx="40" cy="44" r="9" fill="var(--sv-icon-green-wash,#e4eee8)" stroke-width="1.7"/><path d="m35 44 4 4 7-8" stroke-width="2.2"/>',
 'business-company':'<path d="M13 56V17a6 6 0 0 1 6-6h26a6 6 0 0 1 6 6v39M7 56h50" fill="none" stroke-width="2.2"/><path d="M24 11V6h16v5M21 23h9v9h-9zM35 23h9v9h-9zM21 38h9v9h-9z" stroke-width="1.8"/><path d="M35 56V38h9v18" fill="var(--sv-icon-blue-wash,#e5edf3)" stroke-width="1.8"/><circle cx="41" cy="48" r="1.3" fill="var(--sv-icon-blue-wash,#e5edf3)" stroke="none"/>',
 'business-people':'<circle cx="26" cy="22" r="9" fill="var(--sv-icon-blue-wash,#e5edf3)" stroke-width="2"/><path d="M9 54v-5c0-12 6-19 17-19s17 7 17 19v5H9Z" stroke-width="2.2"/><path d="M45 13c7 0 11 4 11 10 0 5-3 8-7 10M47 39c7 2 11 7 11 15" opacity=".7" stroke-width="2"/><path d="M51 7v8M47 11h8" stroke-width="1.9"/>',
 management:'<rect x="8" y="8" width="21" height="21" rx="5" fill="none"/><rect x="35" y="8" width="21" height="21" rx="5" fill="var(--sv-icon-blue-wash,#e5edf3)"/><rect x="8" y="35" width="21" height="21" rx="5" fill="var(--sv-icon-blue-wash,#e5edf3)"/><rect x="35" y="35" width="21" height="21" rx="5" fill="none"/><path d="M14 19h9M45 14v9M40.5 18.5h9M14 45h9M18.5 40.5v9" opacity=".6" stroke-width="1.8"/><circle cx="45.5" cy="45.5" r="4" fill="var(--sv-icon-blue-wash,#e5edf3)" stroke="none"/>',
 generic:'<rect x="10" y="10" width="44" height="44" rx="7" fill="none"/><path d="M22 32h20M32 22v20" stroke-width="2.3"/><circle cx="47" cy="17" r="3" fill="var(--sv-icon-blue-wash,#e5edf3)" stroke="none"/>'
});
const familySource=Object.freeze({message:'business-chats',mail:'mail',document:'documents',task:'tasks',calendar:'calendar',health:'health',care:'care',finance:'wallet',business:'business-pulse',employee:'business-people',home:'smart-home',security:'management',shelf:'business-chats',recognition:'business-people',secureFlow:'business-documents',music:'music',work:'business-chats',contract:'documents',breath:'care',workshop:'cards'});
const tasks='<g transform="scale(2.6666667)" stroke-width="0.74"><path data-ink="accent" d="m3.25 6.75 2.05 2.05L8.4 5.4"/><path d="M11 7h9.7"/><path data-ink="accent" d="m3.25 16.1 2.05 2.05 3.1-3.4"/><path d="M11 16.35h9.7"/></g>';
// Approved wallet glyphs: thin graphite strokes and quiet semantic accents.
const walletGlyphs=Object.freeze({"wallet-card":"<g transform=\"scale(2)\" stroke-width=\"0.98\"><path d=\"m4.5 12-1.1-4a2.8 2.8 0 0 1 2-3.4l18-4.7a2.8 2.8 0 0 1 3.4 2l1.1 4.1\" transform=\"translate(0 3)\" fill=\"var(--sv-icon-blue-wash,#e1ebf2)\"/><g transform=\"rotate(-8 17 19)\"><rect x=\"4\" y=\"9\" width=\"25\" height=\"18\" rx=\"3.8\" fill=\"var(--sv-icon-paper,#f8fafb)\"/><rect x=\"8.3\" y=\"15.1\" width=\"6.4\" height=\"5.8\" rx=\"1.5\"/><path d=\"M11.5 15.1v5.8M8.3 18h6.4\"/><path d=\"M20 16.4q2.4 2 0 4m2.8-6q4.3 4 0 8\" stroke=\"var(--sv-icon-green,#528477)\"/></g></g>","wallet-finances":"<g transform=\"scale(2)\" stroke-width=\"0.98\"><rect x=\"4.5\" y=\"21\" width=\"4.5\" height=\"7\" rx=\"1.4\"/><rect x=\"11\" y=\"17\" width=\"4.5\" height=\"11\" rx=\"1.4\" fill=\"var(--sv-icon-blue-wash,#e1ebf2)\"/><rect x=\"17.5\" y=\"13\" width=\"4.5\" height=\"15\" rx=\"1.4\" fill=\"var(--sv-icon-blue-wash,#e1ebf2)\"/><rect x=\"24\" y=\"8.5\" width=\"4.5\" height=\"19.5\" rx=\"1.4\" fill=\"var(--sv-icon-blue-wash,#e1ebf2)\"/><path d=\"m5 15 7.5-5 5.5 1 9-7\" stroke=\"var(--sv-icon-blue,#6488a4)\"/><path d=\"M23 4h4v4\" stroke=\"var(--sv-icon-blue,#6488a4)\"/></g>","wallet-currency":"<g transform=\"scale(2)\" stroke-width=\"0.98\"><circle cx=\"10.5\" cy=\"11\" r=\"7.2\"/><circle cx=\"22\" cy=\"22\" r=\"7.2\" fill=\"var(--sv-icon-blue-wash,#e1ebf2)\"/><path d=\"M8.7 15.2V7.4h2.5a2.2 2.2 0 1 1 0 4.4H7.4m0 2.1h5M24.6 19.2c-1-1.8-5-1.8-5 .6 0 2.5 5.2 1.2 5.2 3.8 0 2.3-3.8 2.7-5.7.8m2.8-7.1v1m0 8v1\" stroke-width=\"0.94\"/><path d=\"M19.7 3.8q7 .2 8.9 6.9m-4.4-1 4.4 1 1-4.2M12.2 28.6Q5.6 28 3.7 21.8m4.4 1-4.4-1-1 4.2\" stroke=\"var(--sv-icon-green,#528477)\"/></g>","wallet-goals":"<g transform=\"scale(2)\" stroke-width=\"0.98\"><path d=\"M8.9 12.7 7 8.7c3.1-.4 5.3.5 7.1 2.3m5.7-.4c5.4.7 8 3.8 8 8.1 0 3.1-1.8 5.4-4.4 6.7l-.7 3.6h-3.8l-.5-2.2h-6.2l-.6 2.2H8.2l-1.1-4.5c-2.2-.7-3.4-2-4.1-3.6H1.9v-5h2.6c1-1.6 2.2-2.5 4.4-3.2Z\" fill=\"var(--sv-icon-paper,#f8fafb)\"/><path d=\"M27.8 16q3.5.1 2.7-3.2M13 13.5q3.3-1.1 6.4 0\" stroke=\"var(--sv-icon-gold,#b39870)\"/><circle cx=\"8.4\" cy=\"17.2\" r=\".9\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"16\" cy=\"5.7\" r=\"4.1\" fill=\"var(--sv-icon-gold-wash,#f0e7d8)\"/><path d=\"M15 7.9V3.8h1.5a1.1 1.1 0 0 1 0 2.2h-2.1m0 1.1h2.9\" stroke-width=\"0.8\"/></g>","wallet-receipts":"<g transform=\"scale(2)\" stroke-width=\"0.98\"><path d=\"M7 3.5 10 5l3-1.5L16 5l3-1.5L22 5l3-1.5v25l-3-1.8-3 1.8-3-1.8-3 1.8-3-1.8-3 1.8Z\"/><path d=\"M11 10h10m-10 4h8m-8 4h4\"/><rect x=\"18.5\" y=\"18.5\" width=\"2.8\" height=\"2.8\" rx=\".3\" fill=\"var(--sv-icon-blue-wash,#e1ebf2)\"/><path d=\"M18.5 24h2.8m-5-2.8v2.8\" stroke=\"var(--sv-icon-blue,#6488a4)\"/></g>","wallet-payments":"<g transform=\"scale(2)\" stroke-width=\"0.98\"><path d=\"M20.5 27H6.5A3.5 3.5 0 0 1 3 23.5V8.5A3.5 3.5 0 0 1 6.5 5h19A3.5 3.5 0 0 1 29 8.5v9M3 11h26M9 3v5m14-5v5\"/><path d=\"M8 15h2m4 0h2m4 0h2M8 20h2m4 0h2\" stroke=\"var(--sv-icon-blue,#6488a4)\" stroke-width=\"0.98\"/><circle cx=\"24.3\" cy=\"23.7\" r=\"6\" fill=\"var(--sv-icon-green-wash,#e1ede7)\"/><path d=\"m21.5 23.6 2 2 3.6-4\" stroke=\"var(--sv-icon-green,#528477)\"/></g>","wallet-family":"<g transform=\"scale(2)\" stroke-width=\"0.98\"><circle cx=\"10\" cy=\"8\" r=\"4.1\"/><circle cx=\"23\" cy=\"10\" r=\"3.5\"/><path d=\"M2.5 26v-3.2a7.5 7.5 0 0 1 15-1.2M19 17.1a6.7 6.7 0 0 1 10.5 5.6V26\"/><circle cx=\"16.3\" cy=\"18\" r=\"3.3\" fill=\"var(--sv-icon-blue-wash,#e1ebf2)\"/><path d=\"M10.2 29v-1.7a6.1 6.1 0 0 1 12.2 0V29\" stroke=\"var(--sv-icon-blue,#6488a4)\"/></g>","wallet-debts":"<g transform=\"scale(2)\" stroke-width=\"0.98\"><ellipse cx=\"10\" cy=\"13.8\" rx=\"6.8\" ry=\"2.8\" fill=\"var(--sv-icon-gold-wash,#f0e7d8)\"/><path d=\"M3.2 14v5c0 1.5 3 2.8 6.8 2.8 1.6 0 3-.2 4.1-.6M3.2 19v4.7c0 1.5 3 2.8 6.8 2.8 1.5 0 2.9-.2 4-.5M16.8 14v1.3\"/><ellipse cx=\"23\" cy=\"19\" rx=\"5.7\" ry=\"2.5\" fill=\"var(--sv-icon-blue-wash,#e1ebf2)\"/><path d=\"M17.3 19v4.9c0 1.4 2.5 2.5 5.7 2.5s5.7-1.1 5.7-2.5V19\"/><path d=\"M12 5.5h15.5m-3.6-3.6 3.6 3.6-3.6 3.6\" stroke=\"var(--sv-icon-green,#528477)\"/><path d=\"M21 30H6.5m3-3-3 3 3 2\" transform=\"translate(0 -1)\" stroke=\"var(--sv-icon-blue,#6488a4)\"/></g>","wallet-calculator":"<g transform=\"scale(2)\" stroke-width=\"0.98\"><rect x=\"6\" y=\"3\" width=\"20\" height=\"26\" rx=\"3.5\"/><rect x=\"9\" y=\"6.4\" width=\"14\" height=\"5.6\" rx=\"1.2\" fill=\"var(--sv-icon-blue-wash,#e1ebf2)\"/><path d=\"M10.2 17h4.5m-2.25-2.25v4.5M18.4 17h4.5m-12.4 5.5 3.9 3.9m0-3.9-3.9 3.9\"/><rect x=\"18\" y=\"21.6\" width=\"5.5\" height=\"5.2\" rx=\"1.3\" fill=\"var(--sv-icon-gold-wash,#f0e7d8)\" stroke=\"none\"/><path d=\"M19 23.2h3.5M19 25h3.5\" stroke=\"var(--sv-icon-gold,#b39870)\" stroke-width=\"0.95\"/></g>","wallet-analytics":"<g transform=\"scale(2)\" stroke-width=\"0.98\"><path d=\"M16 3a13 13 0 1 0 13 13H16Z\"/><path d=\"M19 3.4A12.7 12.7 0 0 1 28.6 13H19Z\" fill=\"var(--sv-icon-gold-wash,#f0e7d8)\"/><path d=\"M16 16 5.6 23.8A13 13 0 0 0 29 16Z\" fill=\"var(--sv-icon-blue-wash,#e1ebf2)\"/><path d=\"M16 16 5.6 23.8M16 3v13h13\"/></g>"});
const noteGlyphs=Object.freeze({"note-create":"<g transform=\"scale(2)\" stroke-width=\"0.98\"><path d=\"M8 3.5h10l6 6v17a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-21a2 2 0 0 1 2-2Z\"/><path d=\"M18 3.5V9a1 1 0 0 0 1 1h5\" fill=\"var(--sv-icon-blue-wash,#e5edf3)\"/><path d=\"M10 14h10m-10 4.5h10m-10 4.5h6\" stroke=\"var(--sv-icon-blue,#6488a4)\"/></g>","note-scan":"<g transform=\"scale(2)\" stroke-width=\"0.98\"><path d=\"M10 3H6a3 3 0 0 0-3 3v4m19-7h4a3 3 0 0 1 3 3v4m0 12v4a3 3 0 0 1-3 3h-4m-12 0H6a3 3 0 0 1-3-3v-4\"/><rect x=\"10\" y=\"7\" width=\"12\" height=\"18\" rx=\"1.8\" fill=\"var(--sv-icon-blue-wash,#e5edf3)\" fill-opacity=\".55\"/><path d=\"M6 16h20\" stroke=\"var(--sv-icon-green,#528477)\"/><path d=\"M13 11h6m-6 10h6\" opacity=\".65\"/></g>","note-draw":"<g transform=\"scale(2)\" stroke-width=\"0.98\"><path d=\"M15 4H7a3 3 0 0 0-3 3v19a3 3 0 0 0 3 3h19a3 3 0 0 0 3-3v-8\"/><path d=\"m12 22 1.5-5.5L25 5a2.5 2.5 0 0 1 3.5 3.5L17 20Z\" fill=\"var(--sv-icon-gold-wash,#f1e9dc)\"/><path d=\"m22.5 7.5 3.5 3.5M12 22l-1 1\" stroke=\"var(--sv-icon-gold,#a58a61)\"/><path d=\"M8 23q-1-4 3-5\" opacity=\".65\"/></g>"});
// One approved family symbol is shared by Life and Wallet.
// The remaining World launchers also have canonical artwork, rather than a
// separate atlas limited to the World screen. Their 24-unit paths remain
// optically centered and match the original approved symbols.
const watch='<g transform="scale(2.6666667)" stroke-width=".92"><path d="m7.6 5.3 1-4h6.8l1 4M7.6 18.7l1 4h6.8l1-4m-7-8.2L12 12.9l3.6-3.1M21 11v2"/><circle cx="12" cy="12" r="8"/></g>';
const business='<g transform="scale(2.6666667)" stroke-width=".93"><rect x="1.5" y="6" width="21" height="15" rx="2.5"/><path d="M8 6V4q0-2 2-2h4q2 0 2 2v2M2 11q0 2 2 2h16q2 0 2-2m-11.5 2v1.6h3V13"/></g>';
const all=Object.freeze({...glyphs,tasks,watch,business,...walletGlyphs,...noteGlyphs,family:walletGlyphs['wallet-family']});
const has=id=>Object.prototype.hasOwnProperty.call(all,id);
function sourceFor(family,sourceApp){
 return has(sourceApp)?sourceApp:familySource[family]|| (has(family)?family:'cards');
}
function svg(id){
 const key=has(id)?id:'cards';
 const node=document.createElementNS('http://www.w3.org/2000/svg','svg');
 node.setAttribute('viewBox','0 0 64 64');
 node.setAttribute('fill','none');node.setAttribute('stroke','currentColor');
 node.setAttribute('stroke-width',key==='tasks'?'1.8':'2.05');
 node.setAttribute('stroke-linecap','round');node.setAttribute('stroke-linejoin','round');
 node.setAttribute('aria-hidden','true');node.setAttribute('focusable','false');
 node.setAttribute('class','sv-app-source-icon');node.dataset.appIcon=key;
 node.innerHTML=all[key];if(key==='calendar'){const day=node.querySelector('[data-app-calendar-day]');if(day)day.textContent=String(new Date().getDate())}return node;
}
// Compact navigation uses its established 24px outline and the same live day marker.
function calendarDockGlyph(){
 return '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/><text x="12" y="18" data-app-calendar-day="" fill="currentColor" stroke="none" text-anchor="middle" font-family="system-ui,sans-serif" font-size="9.5" font-weight="650" font-variant-numeric="tabular-nums">'+new Date().getDate()+'</text>';
}

// Approved launchers: Home favourites and My World share these exact symbols.
// Cards, business tools, navigation and media controls keep their own art.
const launcherOriginal=Object.freeze({
 "tasks": "<path d=\"m1.7 6.8 2.4 2.4L8 4.7m3.3 2.2h10.8M1.7 16l2.4 2.4L8 14m3.3 2.2h10.8\"/>",
 "calendar": "<rect x=\"3\" y=\"4.6\" width=\"18\" height=\"16.5\" rx=\"3\"/><path d=\"M7.4 2.4v4m9.2-4v4M3 9h18\"/><text x=\"12\" y=\"18.7\" stroke=\"none\" fill=\"currentColor\" font-weight=\"620\" font-size=\"10\" text-anchor=\"middle\" data-day=\"\"></text>",
 "browser": "<circle cx=\"12\" cy=\"12\" r=\"9.8\"/><ellipse cx=\"12\" cy=\"12\" rx=\"4.5\" ry=\"9.8\"/><path d=\"M3.3 7.5Q12 10 20.7 7.5M3.3 16.5Q12 14 20.7 16.5\"/>",
 "mail": "<rect x=\"1.8\" y=\"4.5\" width=\"20.4\" height=\"15\" rx=\"2.5\"/><path d=\"m2.8 6.1 8 6.1q1.2 1 2.4 0l8-6.1\"/>",
 "health": "<path d=\"M12 21.3C5.7 16.5 1 12.6 1 7.9 1 1.7 8.9.9 12 6c3.1-5.1 11-4.3 11 1.9 0 4.7-4.7 8.6-11 13.4Z\"/><path d=\"M5.2 12.2H9l1.5-4 2.3 8.1 1.7-4.1h4.2\"/>",
 "care": "<path transform=\"rotate(0 12 12)\" d=\"M12 12Q5.5 5.2 12 1.3Q18.5 5.2 12 12Z\"/><path transform=\"rotate(60 12 12)\" d=\"M12 12Q5.5 5.2 12 1.3Q18.5 5.2 12 12Z\"/><path transform=\"rotate(120 12 12)\" d=\"M12 12Q5.5 5.2 12 1.3Q18.5 5.2 12 12Z\"/><path transform=\"rotate(180 12 12)\" d=\"M12 12Q5.5 5.2 12 1.3Q18.5 5.2 12 12Z\"/><path transform=\"rotate(240 12 12)\" d=\"M12 12Q5.5 5.2 12 1.3Q18.5 5.2 12 12Z\"/><path transform=\"rotate(300 12 12)\" d=\"M12 12Q5.5 5.2 12 1.3Q18.5 5.2 12 12Z\"/>",
 "watch": "<path d=\"m7.6 5.3 1-4h6.8l1 4M7.6 18.7l1 4h6.8l1-4m-7-8.2L12 13l3.6-3.1M21 11v2\"/><circle cx=\"12\" cy=\"12\" r=\"8\"/>",
 "family": "<circle cx=\"7.5\" cy=\"8\" r=\"3.1\"/><circle cx=\"17.3\" cy=\"8.6\" r=\"2.7\"/><path d=\"M1 19c0-7.4 13-7.4 13 0m-1.8-4.4c3-2.7 10.8-1.7 10.8 4.4\"/>",
 "business": "<rect x=\"1.5\" y=\"6\" width=\"21\" height=\"15\" rx=\"2.5\"/><path d=\"M8 6V4q0-2 2-2h4q2 0 2 2v2M2 11q0 2 2 2h16q2 0 2-2m-11.5 2v1.6h3V13\"/>",
 "wallet": "<rect x=\"1.6\" y=\"4\" width=\"20.8\" height=\"16\" rx=\"3\"/><circle cx=\"17.5\" cy=\"12\" r=\"1.7\"/>",
 "documents": "<path d=\"M1.6 18.5V5.8a2 2 0 0 1 2-2H9l2.3 3.4h9a2 2 0 0 1 2 2v9.3a2 2 0 0 1-2 2H3.6a2 2 0 0 1-2-2Z\"/>"
});
const launcherSelected=Object.freeze({notebook:'notebook',music:'music','smart-home':'smart-home',contacts:'contacts'});
function launcherSvg(id){
 const key=id==='notes'?'notebook':id;
 const selected=Object.prototype.hasOwnProperty.call(launcherSelected,key);
 const original=Object.prototype.hasOwnProperty.call(launcherOriginal,key);
 if(!selected&&!original)return null;
 let node;
 if(selected){
  node=svg(launcherSelected[key]);
  if(key==='music')for(const note of node.querySelectorAll('[data-ink="accent"]'))note.setAttribute('fill','none');
 }else{
  node=document.createElementNS('http://www.w3.org/2000/svg','svg');
  node.setAttribute('viewBox','0 0 24 24');
  node.setAttribute('fill','none');node.setAttribute('stroke','currentColor');
  node.setAttribute('stroke-width','1.4');node.setAttribute('stroke-linecap','round');node.setAttribute('stroke-linejoin','round');
  node.setAttribute('aria-hidden','true');node.setAttribute('focusable','false');node.setAttribute('class','s30-glyph');
  node.innerHTML=launcherOriginal[key];
  if(key==='calendar'){
   const day=node.querySelector('[data-day]');
   if(day){day.setAttribute('data-app-calendar-day','');day.textContent=String(new Date().getDate());}
  }
 }
 node.dataset.launcherIcon=key;node.dataset.launcherArt=selected?'64':'24';
 return node;
}
root.SEYVEO_APP_ICONS=Object.freeze({version:8,glyphs:all,has,sourceFor,svg,calendarDockGlyph,launcherSvg});
// Only known application launchers; never replace arbitrary action or dock SVGs.
function syncLaunchers(){
 const business={pulse:'business-pulse',chats:'business-chats',mail:'business-mail',documents:'business-documents',company:'business-company',people:'business-people'};
 for(const button of document.querySelectorAll('button.calendar-space-button[data-calendar-space],button.home-world-choice[data-world-space],button.svcp-manager-row[data-business-hub]')){
  const key=button.dataset.businessHub?business[button.dataset.businessHub]:(button.dataset.calendarSpace==='notes'?'notebook':button.dataset.calendarSpace||button.dataset.worldSpace);
  if(!key||!has(key))continue;
  const old=button.dataset.businessHub?button.querySelector('.svcp-manager-art > svg'):button.querySelector(':scope > svg');
  if(old&&old.dataset.appIcon!==key)old.replaceWith(svg(key));
 }
}
if(typeof document!=='undefined'){
 syncLaunchers();
 // Update existing launchers, cards and open shortcut pickers at local
 // midnight. New icons are populated at creation, not from stale markup.
 let calendarTimer=0;
 function syncCalendarDays(){
  const now=new Date(),day=String(now.getDate());
  for(const node of document.querySelectorAll('[data-app-calendar-day]'))if(node.textContent!==day)node.textContent=day;
  if(typeof root.setTimeout==='function'){
   root.clearTimeout?.(calendarTimer);
   const next=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
   calendarTimer=root.setTimeout(syncCalendarDays,Math.max(1000,next-now+100));
  }
 }
 syncCalendarDays();
 document.addEventListener?.('DOMContentLoaded',syncCalendarDays,{once:true});
 root.addEventListener?.('focus',syncCalendarDays);
 document.addEventListener?.('visibilitychange',()=>{if(!document.hidden)syncCalendarDays()});
 root.addEventListener?.('pageshow',syncCalendarDays);
}
})(window);
