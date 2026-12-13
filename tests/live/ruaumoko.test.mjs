import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {eventsForBlock,position,width,length,km} from '../../worlds/ruaumoko/geo.mjs';
const fixture=JSON.parse(readFileSync(new URL('../../worlds/ruaumoko/observations.json',import.meta.url)));
const feature=fixture.features[0];
const collection=(...features)=>({type:'FeatureCollection',features});

test('snapshot is dated and all real observations map to this geographic block',()=>{
  assert(Number.isFinite(Date.parse(fixture.retrievedAt)));
  assert(fixture.features.length>0);
  const rows=eventsForBlock(fixture);
  assert.equal(rows.length,fixture.features.length);
  assert(rows.every(q=>Math.abs(q.x)<=width/2&&Math.abs(q.z)<=length/2&&Date.parse(q.time)<=Date.parse(fixture.retrievedAt)));
  assert(rows.every(q=>Math.abs(q.y*km+q.depth)<1e-8));
  assert(rows.every((q,i)=>!i||q.time<=rows[i-1].time));
});
test('ignore removed or incomplete events, never invent a magnitude or depth',()=>{
  for(const bad of [{quality:'deleted'},{magnitude:null},{depth:undefined},{time:null},{publicID:'?'}]){
    assert.deepEqual(eventsForBlock(collection({...feature,properties:{...feature.properties,...bad}})),[]);
  }
  assert.deepEqual(eventsForBlock(collection()),[]);
  assert.throws(()=>eventsForBlock({}));
  assert.equal(eventsForBlock(collection(feature,feature)).length,1);
});
test('geographic orientation and antimeridian handling',()=>{
  const [south]=position(168.35,-46.41),[north]=position(174.77,-36.85);
  assert(south<0&&north>0);
  assert.deepEqual(position(-179,-36),position(181,-36));
  assert.deepEqual(eventsForBlock(collection({...feature,geometry:{type:'Point',coordinates:[-100,10]}})),[]);
});
