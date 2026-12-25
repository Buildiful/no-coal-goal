/* Dependency-free integration harness for the UI controller. Simulates events and animation frames. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {Game}=require('../js/game-engine.js');
const events=[],records=new Map(),animations=[];
let now=0,frame=null;
class El{
  constructor(){
    this.children=[];this.listeners={};this.attributes={};this.classes=new Set();this.textContent='';this.hidden=false;this.disabled=false;
    this.classList={add:k=>this.classes.add(k),remove:k=>this.classes.delete(k),toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k)};
  }
  addEventListener(k,f){(this.listeners[k]??=[]).push(f);}
  fire(k,e={}){e.target??={};e.preventDefault??=()=>{e.prevented=true;};for(const f of this.listeners[k]||[])f(e);return e;}
  append(x){this.children.push(x);}
  setAttribute(k,v){this.attributes[k]=v;}
  focus(){}
}
const elements=new Map();const get=id=>{if(!elements.has(id))elements.set(id,new El());return elements.get(id);};
const doc=new El();doc.getElementById=get;doc.createElement=()=>new El();doc.documentElement={dataset:{theme:'light'}};
const win=new El();
win.NoCoalGoalEngine={MAX_HEALTH_POINTS:5,Game:class extends Game{constructor(){super(()=>.1);}}};
win.NoCoalGoalFireplace=class{constructor(){this.pulses=[];this.flights=[];}reset(){}event(){}tick(){}draw(){}};
win.BuildifulAnalytics={track:e=>events.push(e)};
const context={window:win,document:doc,performance:{now:()=>now},
 localStorage:{getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v)},
 Audio:class{play(){return Promise.resolve();}pause(){}},requestAnimationFrame:f=>{frame=f;},ResizeObserver:class{observe(){}},console};
vm.createContext(context);
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../js/game.js'),'utf8'),context);
const advance=sec=>{const n=Math.ceil(sec/.05);for(let i=0;i<n;i++){now+=50;frame(now);}};
assert.equal(get('overlayTitle').textContent,'Ready to sort?');
assert.equal(get('left').disabled,true);assert.equal(get('hpIcons').attributes['aria-label'],'5 health points remaining');
get('play').fire('click');assert.equal(get('left').disabled,false);assert.equal(events[0],'game_start');
win.fire('keydown',{key:'ArrowLeft',repeat:false});
assert.equal(get('score').textContent,1);
win.fire('keydown',{key:'ArrowLeft',repeat:true});assert.equal(get('score').textContent,1);
advance(1.15);get('right').fire('click');assert.equal(get('hpIcons').children.filter(e=>e.classes.has('spent')).length,1);assert.equal(get('hpIcons').attributes['aria-label'],'4 health points remaining');assert.equal(get('feedback').textContent,'Wrong side! · −1 HP');
get('pause').fire('click');assert.equal(get('overlayTitle').textContent,'Paused');
advance(6);assert.equal(get('hpIcons').children.filter(e=>e.classes.has('spent')).length,1);
get('play').fire('click');advance(30);
assert.equal(get('overlayTitle').textContent,'Game over');
assert.equal(get('hpIcons').children.filter(e=>e.classes.has('spent')).length,5);assert.equal(get('hpIcons').attributes['aria-label'],'0 health points remaining');
assert(events.includes('game_over'));
assert.equal(records.get('buildiful.no-coal-goal.best'),'1');
get('play').fire('click');assert.equal(get('score').textContent,0);assert.equal(get('hpIcons').children.filter(e=>e.classes.has('spent')).length,0);assert.equal(get('hpIcons').attributes['aria-label'],'5 health points remaining');
assert(get('left').fire('contextmenu').prevented);
get('sound').fire('click');assert.equal(records.get('buildiful.no-coal-goal.sound'),'off');assert.equal(get('sound').attributes['aria-pressed'],'false');assert.equal(get('sound').attributes['aria-label'],'Sound off. Enable sound.');assert(get('sound').innerHTML.includes('m16 9 5 6m0-6-5 6'));
get('sound').fire('click');assert.equal(get('sound').attributes['aria-pressed'],'true');assert(get('sound').innerHTML.includes('M15 9a4 4 0 0 1 0 6'));
doc.hidden=true;doc.fire('visibilitychange');assert.equal(get('overlayTitle').textContent,'Paused');
console.log('UI handler assertions passed: keyboard, clicks, repeated keys, pause, misses and five-HP limit, analytics events, restart, mute persistence and background pause.');
