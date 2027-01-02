'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const sdk=require('../js/world-sdk.js');
const progress=require('../js/world-progress.js');
let values=new Map(),deny=false,writes=0;
const storage={
  getItem:k=>values.get(k)??null,
  setItem(k,v){if(k===sdk.KEY){if(deny)throw Error('quota');writes++;}values.set(k,String(v));}
};
Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true});
Object.defineProperty(globalThis,'navigator',{value:{},configurable:true});
const setup=()=>{values=new Map();deny=false;writes=0;return progress.createAdapter(sdk,storage);};
const saved=()=>sdk.getGameProgress(progress.GAME_ID,progress.VERSION);
test('fresh visit does not count as play',async()=>{
  const a=setup();assert.equal(await a.migrateLegacy(),null);
  assert.equal(sdk.readWorld(),null);assert.equal(storage.getItem(progress.MIGRATION_KEY),'1');
});
test('a real start records play without scores or achievements',async()=>{
  const a=setup();await a.start();
  assert(sdk.readWorld().firstPlayedAt);
  assert.deepEqual(saved().scores,{});assert.deepEqual(saved().achievements,{});
});
test('live best survives abandoning or restarting without awarding completion',async()=>{
  const a=setup();await a.start();await a.checkpoint(25);await a.start();
  assert.equal(a.getBest(),25);assert.ok(saved().achievements['sorts-25']);
  assert.equal(saved().achievements['first-round'],undefined);
  assert.equal(await a.checkpoint(1),null);
  assert.equal(a.getBest(),25);
});
test('zero score completed round earns completion; better score remains after worse rounds',async()=>{
  const a=setup();await a.complete(0);
  assert.equal(a.getBest(),0);assert.ok(saved().achievements['first-round']);
  const first=saved().achievements['first-round'].earnedAt;
  await a.complete(100);await a.complete(3);
  assert.equal(a.getBest(),100);assert.equal(saved().achievements['first-round'].earnedAt,first);
  assert.deepEqual(Object.keys(saved().achievements).sort(),['first-round','sorts-10','sorts-100','sorts-25','sorts-50']);
});
test('thresholds are inclusive and do not imply completion',()=>{
  for(const [n,count] of [[0,0],[9,0],[10,1],[24,1],[25,2],[49,2],[50,3],[99,3],[100,4]]){
    assert.equal(progress.achievements(n).length,count);
    assert.equal(progress.achievements(n,true).length,count+1);
  }
});
test('no writes for equal or worse live score; checkpoints serialized',async()=>{
  const a=setup();await Promise.all([a.start(),a.checkpoint(10),a.checkpoint(5),a.checkpoint(10),a.checkpoint(11)]);
  assert.equal(writes,3);assert.equal(a.getBest(),11);
});
test('legacy best migrates once with only confirmed score milestones',async()=>{
  const a=setup();storage.setItem(progress.LEGACY_KEY,'29');
  assert.equal(await a.migrateLegacy(),29);assert.equal(a.getBest(),29);
  assert.ok(saved().achievements['sorts-25']);assert.equal(saved().achievements['first-round'],undefined);
  assert.equal(await a.migrateLegacy(),null);await sdk.newWorld('Other player');
  assert.equal(await a.migrateLegacy(),null);assert.equal(a.getBest(),null);
  await a.start();await a.checkpoint(2);assert.equal(a.getBest(),2);
  assert.equal(storage.getItem(progress.LEGACY_KEY),'29');
});
test('invalid legacy data never creates play',async()=>{
  for(const bad of [null,'0','-1','NaN','1.2','1e4','Infinity','9007199254740992','junk']){
    const a=setup();if(bad!==null)storage.setItem(progress.LEGACY_KEY,bad);
    assert.equal(await a.migrateLegacy(),null);assert.equal(sdk.readWorld(),null);
  }
});
test('failed legacy migration can retry without losing standalone best',async()=>{
  const a=setup();storage.setItem(progress.LEGACY_KEY,'88');deny=true;
  await assert.rejects(a.migrateLegacy(),/quota/);
  assert.equal(storage.getItem(progress.MIGRATION_KEY),null);assert.equal(storage.getItem(progress.LEGACY_KEY),'88');
  deny=false;await a.migrateLegacy();assert.equal(a.getBest(),88);
});
test('older versions and other games remain distinct',async()=>{
  const a=setup();
  await sdk.recordProgress({gameId:progress.GAME_ID,title:'No-Coal Goal',version:'1.0.0',state:{historic:true}});
  await sdk.recordProgress({gameId:'bot-eat-bot',title:'Bot Eat Bot',version:'1.0.1',state:{other:true}});
  await a.complete(12);
  assert.deepEqual(sdk.getGameProgress(progress.GAME_ID,'1.0.0').state,{historic:true});
  assert.deepEqual(sdk.getGameProgress('bot-eat-bot','1.0.1').state,{other:true});assert.equal(a.getBest(),12);
});
test('export/import/merge retains first-play date and best',async()=>{
  const a=setup();await a.start();await a.checkpoint(55);
  const backup=sdk.serialize(sdk.readWorld()),first=sdk.readWorld().firstPlayedAt;
  await sdk.newWorld();await a.complete(14);await sdk.importWorld(sdk.parse(backup),'merge');
  assert.equal(a.getBest(),55);assert.equal(sdk.readWorld().firstPlayedAt,first);
  assert.ok(saved().achievements['first-round']);assert.ok(saved().achievements['sorts-50']);
  await sdk.newWorld();await sdk.importWorld(sdk.parse(backup),'replace');
  assert.equal(a.getBest(),55);assert.equal(saved().achievements['first-round'],undefined);
});
test('invalid checkpoint and completed scores reject without corrupting progress',async()=>{
  const a=setup();await a.complete(10);
  for(const n of [-1,.1,Infinity,NaN,2**53,'30',null]){
    await assert.rejects(a.complete(n),/Invalid/);await assert.rejects(a.checkpoint(n),/Invalid/);
  }
  await assert.rejects(a.checkpoint(0),/Invalid/);
  assert.equal(a.getBest(),10);await a.checkpoint(11);assert.equal(a.getBest(),11);
});
test('missing SDK, quota and malformed storage fail without overwriting data',async()=>{
  const a=setup();await a.complete(20);const before=storage.getItem(sdk.KEY);
  deny=true;await assert.rejects(a.checkpoint(30),/quota/);assert.equal(storage.getItem(sdk.KEY),before);
  await assert.rejects(progress.createAdapter(null,storage).start(),/unavailable/);
  deny=false;storage.setItem(sdk.KEY,'malformed JSON');await assert.rejects(a.start());
  assert.equal(storage.getItem(sdk.KEY),'malformed JSON');
});
