const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..','assets',name),'utf8');
test('folder naming attaches to the visible shelf even when folders are collapsed',()=>{
 const shelf=read('documents-shelf.js');assert.match(shelf,/state\.recent\.parentElement\.append\(dlg\);[\s\S]*?dlg\.showModal\(\);field\.focus/);
});
test('Documents archive and approvals use the same unique dock',()=>{
 const center=read('documents-center.js'),axis=read('seyveo-work-dock-axis.css');
 assert.equal((center.match(/dock\.id='svDocSignatureDock'/g)||[]).length,1);
 assert.match(center,/function installSignatureDock\(\)/);
 assert.match(center,/if\(!employeePreview\(\)\)host\.append\(connectionsEntry\(\)\);\s*installSignatureDock\(\);/);
 assert.match(axis,/:is\(\[data-sv-doc-view=archive\],\[data-sv-doc-view=flow\]\):not\(\[hidden\]\)\) > #svDocSignatureDock/);
});
test('menus and dialogs have theme-specific relief and destructive actions stay red',()=>{
 const css=read('seyveo-documents-signature.css');
 assert.match(css,/--sv-doc-polish-glyph:#125746/);assert.match(css,/--sv-doc-polish-glyph:#eee6d4/);
 assert.match(css,/--sv-doc-polish-relief:drop-shadow/);assert.match(css,/\.svdf-reset :is\(\.svdf-menu-icon,svg,path,rect,circle\)\{color:var\(--sv-doc-polish-danger\)/);
 assert.match(css,/\.sv-doc-simple-file-action\.is-danger svg/);
});
