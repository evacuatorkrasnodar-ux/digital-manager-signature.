import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveDesktopWorkspace, unavailableDesktopCapabilities, DESKTOP_CAPABILITIES} from '../src/desktop-workspace.mjs';

test('desktop layout responds to logical viewport dimensions', () => {
  for (const [width,height,layout,columns] of [[3840,2160,"studio",3],[1920,1080,"studio",3],[1440,860,"studio",3],[1439,860,"compact",2],[1366,768,"compact",2],[1024,768,"compact",2],[960,700,"compact",2],[959,700,"single",1],[640,480,"single",1],[1920,500,"compact",2]]) {
    const value=resolveDesktopWorkspace({width,height});
    assert.equal(value.layout,layout);
    assert.equal(value.columns,columns);
    assert.equal(value.scale,1);
    assert.equal(value.transport,'fixed');
  }
});
test('invalid sizes rejected', () => {
  for (const width of [0,-1,NaN,Infinity,'1440']) assert.throws(()=>resolveDesktopWorkspace({width,height:900}),RangeError);
});
test('native capabilities are off by default', () => {
  const values=unavailableDesktopCapabilities();
  assert.equal(Object.keys(values).length,DESKTOP_CAPABILITIES.length);
  assert.ok(Object.values(values).every(v=>v===false));
  assert.ok(Object.isFrozen(values));
});
