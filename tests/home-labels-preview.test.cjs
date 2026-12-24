const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('captions are opt-out, persist and retain Home tile geometry and accessible name',()=>{
 const js=read('assets/seyveo-home-favorites.js'),css=read('assets/seyveo-home-favorites.css');
 assert.match(js,/if\(typeof preference.showLabels!=='boolean'\)preference.showLabels=true/);
 assert.match(js,/rail.dataset.showLabels=String\(preference.showLabels!==false\)/);
 assert.match(js,/labelsButton.setAttribute\('role','switch'\)/);
 assert.match(js,/labelsButton.setAttribute\('aria-checked',String\(showLabels\)\);preview\(\)/);
 assert.match(js,/showSmart:smart,showLabels,autoSelect:auto/);
 assert.match(js,/showLabels:preference.showLabels!==false/);
 assert.match(js,/const safeRowTop=Math.min\(reservedTop,actualTop\)/);
 assert.match(js,/button.setAttribute\('aria-label','Открыть '\+app.name\)/);
 assert.match(css,/\[data-show-labels="false"\] \.sv-home-favorite-label\{visibility:hidden!important/);
});
test('non-modal Home chooser does not reactivate the old scene or grey dock',()=>{
 const js=read('assets/seyveo-2030/interface.js'),css=read('assets/seyveo-2030/interface.css'),paint=read('assets/seyveo-world-axis.css');
 assert.match(js,/dialog\[open\]:not\(#svHomeFavoritesEditor,#svSharedAudioOutput/);
 assert.match(css,/body:has\(dialog\[open\]:not\(#svHomeFavoritesEditor\)\) \.s30-nav\{display:none!important\}/);
 assert.match(paint,/body:not\(:has\(dialog\[open\]:not\(#svHomeFavoritesEditor\)\)\)>.s30-nav/);
 assert.match(paint,/html:root body #homePage #svHomeFavorites#svHomeFavorites \.sv-home-favorite:not\(\[aria-pressed=true\]\) \.sv-home-favorite-icon>svg\[data-launcher-icon\]/);
});
