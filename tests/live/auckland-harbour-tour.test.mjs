import test from 'node:test';
import assert from 'node:assert/strict';
import { harbourTourAt, HARBOUR_TOUR_MS, positionState, retryPositionsMs } from '../../auckland/live/harbour-tour.mjs';
const views = { harbour: { p:[1,250,1],t:[1,1,1] }, city:{p:[2,300,2], t:[2,2,2]}, 'ferry-building':{p:[3,42,3],t:[3,3,3]} };
test('harbour tour uses the established harbour, skyline and Ferry Building beats', () => {
  const start = harbourTourAt(-1, views), middle = harbourTourAt(HARBOUR_TOUR_MS/2, views);
  const end = harbourTourAt(HARBOUR_TOUR_MS + 25, views);
  assert.deepEqual(start.p, views.harbour.p);
  assert.match(start.title, /Waitematā/);
  assert.deepEqual(middle.p, views.city.p);
  assert.match(middle.title, /skyline/);
  assert.deepEqual(end.p, views['ferry-building'].p);
  assert.equal(end.done, true);
});
test('a saved sample can never be relabelled current, even with a fresh-looking timestamp', () => {
  assert.equal(positionState({hasSnapshot:true, source:'sample', fresh:true}), 'sample');
  assert.equal(positionState({hasSnapshot:true, source:'live', fresh:true, failure:true}), 'stale');
  assert.equal(positionState({hasSnapshot:true, source:'live', fresh:true, failure:false}), 'current');
  assert.equal(positionState({hasSnapshot:false, failure:true}), 'unavailable');
  assert.equal(positionState({hasSnapshot:false, failure:false}), 'checking');
});
test('outages back off with a hard cap while a healthy feed stays at 15 seconds', () => {
  assert.deepEqual([0,1,2,3,20].map(x=>retryPositionsMs(x)), [15000,30000,60000,120000,120000]);
  assert.equal(retryPositionsMs(0,true),120000);
});
