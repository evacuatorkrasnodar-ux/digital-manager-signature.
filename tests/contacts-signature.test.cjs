const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const js=read('assets/personal-tasks.js'),html=read('index.html'),search=read('assets/seyveo-global-search.js'),dock=read('assets/seyveo-dock-continuity.js');
test('the phonebook renders real saved favorites and has no separate search input',()=>{
 const part=html.slice(html.indexOf('<dialog id="seyveoContactsDialog"'),html.indexOf('<dialog id="seyveoCallDialog"'));
 assert.match(part,/id="seyveoContactFavorites"/);assert.match(part,/id="seyveoContactFavorite" type="checkbox"/);
 assert.doesNotMatch(part,/id="seyveoContactSearch(?:Wrap)?"/);assert.match(part,/без шифрования/);
 assert.match(js,/const pinned=all.filter\(c=>c.favorite\)/);
 assert.match(js,/call.href='tel:'\+c.phone/);assert.match(js,/person.dataset.contactEdit=c.id/);
 assert.match(js,/contactPhotoEpoch/);
});
test('photo validation permits bounded locally processed JPEG only',()=>{
 const a=js.indexOf('function safeContactPhoto('),b=js.indexOf('function searchContacts(',a),ctx={};
 vm.runInNewContext(js.slice(a,b),ctx);
 assert.equal(ctx.safeContactPhoto('https://example.test/a.jpg'),'');
 assert.equal(ctx.safeContactPhoto('data:image/svg+xml;base64,abc'),'');
 assert.equal(ctx.safeContactPhoto('data:image/jpeg;base64,AAAA'),'data:image/jpeg;base64,AAAA');
 assert.equal(ctx.safeContactPhoto('data:image/jpeg;base64,'+'A'.repeat(60000)),'');
});
test('the existing dock opens the private contacts context without remote fallthrough',()=>{
 assert.match(dock,/search\?\.open\?\.\(\{scope:'contacts',studioDialog:current,source:button\}\)/);
 assert.match(search,/if\(contactsScope\)\{[\s\S]*?SEYVEO_CONTACTS\?\.search\?\.\(raw\)/);
 assert.match(search,/if\(contactsScope\)\{\s*if\(action.startsWith\('contact-local:'\)\)/);
 assert.match(search,/if\(searchVoice\)searchVoice.hidden=contactsScope\|\|/);
});
