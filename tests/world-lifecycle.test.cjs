'use strict';
// Real game controller and canonical SDK in a simulated browser environment.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {Game}=require('../js/game-engine.js');
const KEY='buildiful.world.v1',BEST='buildiful.no-coal-goal.best',MARKER='buildiful.no-coal-goal.world-migrated-v1';
function harness({legacy=null,missing=false,denied=false}={}){
  const records=new Map(),events=[],elements=new Map();let frame,now=0,navigated;
  if(legacy!==null)records.set(BEST,legacy);
  class El{
    constructor(){
      this.children=[];this.listeners={};this.attributes={};this.classes=new Set();
      this.textContent='';this.hidden=false;this.disabled=false;
      this.classList={add:k=>this.classes.add(k),remove:k=>this.classes.delete(k),toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k)};
    }
    addEventListener(k,f){(this.listeners[k]??=[]).push(f);}
    fire(k,e={}){e.target??={};e.currentTarget??=this;e.preventDefault??=()=>{e.defaultPrevented=true;};for(const f of this.listeners[k]||[])f(e);return e;}
    append(x){this.children.push(x);}
    setAttribute(k,v){this.attributes[k]=v;}
    focus(){}
  }
  const get=id=>{if(!elements.has(id))elements.set(id,new El());return elements.get(id);};
  const doc=new El();doc.getElementById=get;doc.createElement=()=>new El();doc.documentElement={dataset:{theme:'light'}};
  const win=new El();get('world-link').href='https://buildiful.github.io/world/';
  win.NoCoalGoalEngine={MAX_HEALTH_POINTS:5,Game:class extends Game{constructor(){super(()=>.1);}}};
  win.NoCoalGoalFireplace=class{constructor(){this.pulses=[];this.flights=[];}reset(){}event(){}tick(){}draw(){}};
  win.BuildifulAnalytics={track:e=>events.push(e)};
  const storage={getItem:k=>records.get(k)??null,setItem(k,v){if(denied&&k===KEY)throw Error('quota');records.set(k,String(v));}};
  Object.assign(win,{window:win,document:doc,performance:{now:()=>now},localStorage:storage,navigator:{},TextEncoder,
    Audio:class{play(){return Promise.resolve();}pause(){}},requestAnimationFrame:f=>{frame=f;},ResizeObserver:class{observe(){}},console,
    location:{assign:url=>{navigated=url;}}});
  vm.createContext(win);
  for(const name of [...(missing?[]:['world-sdk.js','world-progress.js']),'game.js']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',name),'utf8'),win);
  }
  const settle=()=>new Promise(r=>setImmediate(r));
  const advance=sec=>{for(let i=0;i<Math.ceil(sec/.05);i++){now+=50;frame(now);}};
  return {get,win,records,events,settle,advance,progress:()=>JSON.parse(records.get(KEY)||'null')?.games?.['no-coal-goal']?.versions?.['1.0.1'],status:()=>get('world-status').textContent,navigated:()=>navigated};
}
test('real UI starts, records live score, restarts without false completion, finishes at zero HP',async()=>{
  const h=harness();await h.settle();assert.equal(h.records.has(KEY),false);assert.equal(h.records.get(MARKER),'1');
  h.get('play').fire('click');await h.settle();assert.equal(h.status(),'Saved to your World');
  assert.deepEqual(h.progress().achievements,{});
  h.get('left').fire('click');await h.settle();assert.equal(h.progress().scores['best-score'].value,1);
  h.get('restart').fire('click');await h.settle();assert.equal(h.progress().achievements['first-round'],undefined);
  h.advance(30);await h.settle();
  assert.equal(h.get('overlayTitle').textContent,'Game over');assert.equal(h.progress().scores['best-score'].value,1);
  assert.ok(h.progress().achievements['first-round']);assert.deepEqual(h.events,['game_start','game_start','game_over']);
});
test('live milestone at 10 correct sorts survives restart, even with no completed round',async()=>{
  const h=harness();await h.settle();h.get('play').fire('click');
  for(let i=0;i<10;i++){h.get('left').fire('click');await h.settle();h.advance(1.2);}
  assert.equal(h.progress().scores['best-score'].value,10);assert.ok(h.progress().achievements['sorts-10']);
  h.get('restart').fire('click');await h.settle();assert.equal(h.progress().achievements['first-round'],undefined);
});
test('legacy migration and replacement keep standalone best independent; imported best syncs',async()=>{
  const h=harness({legacy:'29'});await h.settle();
  assert.equal(h.progress().scores['best-score'].value,29);assert.equal(h.progress().achievements['first-round'],undefined);
  await h.win.BuildifulWorld.newWorld();h.win.fire('storage',{key:KEY});
  assert.equal(h.progress(),undefined);assert.equal(Number(h.get('best').textContent),29);
  h.get('play').fire('click');h.get('left').fire('click');await h.settle();
  assert.equal(h.progress().scores['best-score'].value,1);
  await vm.runInContext("BuildifulWorld.recordProgress({gameId:'no-coal-goal',title:'No-Coal Goal',version:'1.0.1',scores:[{id:'best-score',label:'Best score',value:55,direction:'higher'}]})",h.win);
  h.win.fire('storage',{key:KEY});assert.equal(Number(h.get('best').textContent),55);
});
test('normal same-tab navigation waits for queued checkpoint',async()=>{
  const h=harness();await h.settle();h.get('play').fire('click');h.get('left').fire('click');
  assert.equal(h.get('world-link').fire('click',{button:0,ctrlKey:true}).defaultPrevented,undefined);
  const ev=h.get('world-link').fire('click',{button:0});assert.equal(ev.defaultPrevented,true);assert.equal(h.navigated(),undefined);
  await h.settle();assert.equal(h.progress().scores['best-score'].value,1);assert.equal(h.navigated(),'https://buildiful.github.io/world/');
});
test('missing SDK or quota failure does not break play, falsely save or send progress to analytics',async()=>{
  for(const opts of [{missing:true},{denied:true}]){
    const h=harness(opts);await h.settle();h.get('play').fire('click');h.get('left').fire('click');await h.settle();
    assert.match(h.status(),/World save (unavailable|failed)/);assert.equal(h.records.has(KEY),false);
    assert.equal(h.records.get(BEST),'1');assert.deepEqual(h.events,['game_start']);assert.equal(h.get('score').textContent,1);
  }
});
