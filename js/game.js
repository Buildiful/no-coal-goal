(function(){
'use strict';
const $=id=>document.getElementById(id);
const game=new window.NoCoalGoalEngine.Game(), view=new window.NoCoalGoalFireplace($('fireplace'));
const keys={best:'buildiful.no-coal-goal.best',sound:'buildiful.no-coal-goal.sound'};
function load(key,fallback){try{return localStorage.getItem(key)??fallback;}catch{return fallback;}}
function save(key,value){try{localStorage.setItem(key,String(value));}catch{}}
let best=Math.max(0,Math.floor(Number(load(keys.best,0))||0));if(!Number.isSafeInteger(best))best=0;
// The standalone best remains independent of a replaced World. Imported
// compatible records can improve the on-screen best, but only actual
// gameplay or the one-time legacy migration writes scores to World.
const worldStatus=$('world-status');
let worldAdapter,worldBest=null;
try{worldAdapter=window.NoCoalGoalWorld?.createAdapter(window.BuildifulWorld,localStorage,window.navigator?.locks);}catch{}
function syncWorldBest(){
  const local=Number(load(keys.best,0));
  if(Number.isSafeInteger(local)&&local>=0)best=Math.max(best,local);
  try{worldBest=worldAdapter?.getBest()??null;}catch{worldBest=null;}
  if(worldBest!==null&&worldBest>best){best=worldBest;save(keys.best,best);}
  $('best').textContent=best;
  if(game.state==='over')$('overlayText').textContent='Score: '+game.score+'  ·  Best: '+best;
}
let worldSaveId=0,pendingWorldSave=Promise.resolve();
function worldSave(method,...args){
  const id=++worldSaveId;
  if(!worldAdapter){worldStatus.textContent='World save unavailable';return;}
  worldStatus.textContent='Saving…';
  pendingWorldSave=worldAdapter[method](...args).then(()=>{
    syncWorldBest();
    if(id===worldSaveId)worldStatus.textContent='Saved to your World';
  }).catch(()=>{if(id===worldSaveId)worldStatus.textContent='World save failed';});
}
if(worldAdapter){
  pendingWorldSave=worldAdapter.migrateLegacy().then(migrated=>{
    syncWorldBest();
    if(migrated!==null&&worldSaveId===0)worldStatus.textContent='Saved to your World';
  }).catch(()=>{if(worldSaveId===0)worldStatus.textContent='World save unavailable';});
}else worldStatus.textContent='World save unavailable';
window.addEventListener('storage',event=>{
  if(event.key===window.BuildifulWorld?.KEY||event.key===keys.best||event.key===null){
    syncWorldBest();
    if(event.key!==keys.best)worldStatus.textContent='';
  }
});
window.addEventListener('pageshow',syncWorldBest);
$('world-link').addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  const destination=event.currentTarget.href;
  pendingWorldSave.then(()=>window.location.assign(destination));
});
let soundEnabled=load(keys.sound,'on')!=='off';
const sounds={gift:'gift',coal:'coal',mistake:'mistake',over:'game-over'};
const players={};
for(const [key,name] of Object.entries(sounds)){
  const a=new Audio('./assets/sfx/'+name+'.mp3');a.preload='auto';players[key]=a;
}
function sound(key){
  if(!soundEnabled)return;const a=players[key];if(!a)return;
  try {a.currentTime=0;const p=a.play();if(p)p.catch(()=>{});}catch{}
}
const speakerPaths={
  on:'<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>',
  off:'<path d="M11 5L6 9H3v6h3l5 4z"/><path d="m16 9 5 6m0-6-5 6"/>'
};
function soundLabel(){
  const b=$('sound');
  b.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+speakerPaths[soundEnabled?'on':'off']+'</svg>';
  b.setAttribute('aria-pressed',String(soundEnabled));
  b.setAttribute('aria-label',soundEnabled?'Sound on. Mute sound.':'Sound off. Enable sound.');
  b.title=soundEnabled?'Mute sound':'Enable sound';
}
function healthPointsLabel(){return game.healthPoints+(game.healthPoints===1?' health point remaining':' health points remaining');}
let previous=0, feedbackUntil=0, flashUntil=0, pressedUntil={coal:0,gift:0};
let dirty=true,lastState='',lastHealthPoints=-1,lastScore=-1;
for(let i=0;i<window.NoCoalGoalEngine.MAX_HEALTH_POINTS;i++){const s=document.createElement('span');s.className='health-point';$('hpIcons').append(s);}
function themeDark(){return document.documentElement.dataset.theme==='dark';}
function refresh(){
  const playing=game.state==='playing',paused=game.state==='paused',over=game.state==='over';
  if(game.score>best){best=game.score;save(keys.best,best);}
  if(lastScore!==game.score){$('score').textContent=game.score;$('best').textContent=best;lastScore=game.score;}
  if(lastHealthPoints!==game.healthPoints){
    [...$('hpIcons').children].forEach((el,i)=>el.classList.toggle('spent',i>=game.healthPoints));
    $('hpIcons').setAttribute('aria-label',healthPointsLabel());lastHealthPoints=game.healthPoints;
  }
  if(lastState!==game.state){
    $('left').disabled=$('right').disabled=!playing;
    $('pause').disabled=!playing&&!paused;$('restart').disabled=game.state==='ready';
    $('pause').textContent=paused?'Resume':'Pause';
    $('overlay').hidden=playing;
    if(game.state==='ready'){$('overlayTitle').textContent='Ready to sort?';$('overlayText').textContent='Keep the presents. Separate the coal.';$('play').textContent='Play';}
    else if(paused){$('overlayTitle').textContent='Paused';$('overlayText').textContent='Score: '+game.score;$('play').textContent='Resume';}
    else if(over){$('overlayTitle').textContent='Game over';$('overlayText').textContent='Score: '+game.score+'  ·  Best: '+best;$('play').textContent='Play again';}
    $('status').textContent=game.state==='over'?'Game over. Score '+game.score+'. Best '+best:game.state==='paused'?'Game paused':playing?'Game started':'Ready to sort';
    lastState=game.state;
  }
}
function showFeedback(text,bad){
  const el=$('feedback');el.textContent=text;el.className='feedback show'+(bad?' bad':'');
  feedbackUntil=performance.now()+680;
  if(bad){$('gameView').classList.add('flash');flashUntil=performance.now()+300;}
}
function processEvents(){
  for(const ev of game.drain()){
    view.event(ev);
    if(ev.kind==='correct'){
      sound(ev.side);showFeedback('+1',false);
      // Each new World high score is a meaningful checkpoint, even if the
      // player later restarts. No writes are made on animation frames.
      if(worldBest===null||game.score>worldBest)worldSave('checkpoint',game.score);
    }
    if(ev.kind==='mistake'){
      if(game.state!=='over')sound('mistake');const message=ev.reason==='miss'?'Missed!':'Wrong side!';
      showFeedback(message+' · −1 HP',true);$('status').textContent=message+' '+healthPointsLabel()+'.';
    }
    if(ev.kind==='over'){
      // The final mistake uses the distinct game-over cue.
      sound('over');window.BuildifulAnalytics?.track('game_over');worldSave('complete',ev.score);
    }
  }
  refresh();dirty=true;
}
function start(){
  view.reset();game.start();previous=performance.now();
  $('feedback').className='feedback';feedbackUntil=0;flashUntil=0;$('gameView').classList.remove('flash');
  lastScore=-1;lastHealthPoints=-1;lastState='';processEvents();
  window.BuildifulAnalytics?.track('game_start');worldSave('start');$('left').focus({preventScroll:true});
}
function pause(){
  if(game.pause()){previous=performance.now();refresh();dirty=true;}
  else if(game.resume()){previous=performance.now();refresh();dirty=true;$('left').focus({preventScroll:true});}
}
function sort(side){
  if(game.state!=='playing')return;
  pressedUntil[side]=performance.now()+115;
  if(game.sort(side))processEvents();
}
$('play').addEventListener('click',()=>game.state==='paused'?pause():start());
$('pause').addEventListener('click',pause);
$('restart').addEventListener('click',start);
$('sound').addEventListener('click',()=>{soundEnabled=!soundEnabled;save(keys.sound,soundEnabled?'on':'off');soundLabel();if(!soundEnabled)for(const a of Object.values(players))a.pause();});
$('left').addEventListener('click',()=>sort('coal'));$('right').addEventListener('click',()=>sort('gift'));
for(const el of [$('gameView'),$('left'),$('right')]){
  el.addEventListener('contextmenu',e=>e.preventDefault());
  el.addEventListener('dragstart',e=>e.preventDefault());
}
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName||''))return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    if(game.state==='playing'){e.preventDefault();if(!e.repeat)sort(e.key==='ArrowLeft'?'coal':'gift');}
  }else if((e.key===' '||e.code==='Space')&&!e.repeat && (game.state==='playing'||game.state==='paused')){
    // Do not also activate a focused button with Space.
    e.preventDefault();pause();
  }
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&game.state==='playing'){game.pause();refresh();dirty=true;}previous=performance.now();});
document.addEventListener('themechange',()=>{dirty=true;});
if(window.ResizeObserver)new ResizeObserver(()=>{dirty=true;}).observe($('gameView'));
window.addEventListener('resize',()=>{dirty=true;});
function frame(now){
  const dt=previous?Math.min(.10,Math.max(0,(now-previous)/1000)):0;previous=now;
  if(game.state==='playing'){game.advance(dt);processEvents();view.tick(dt);dirty=true;}
  else if(game.state==='over'&&(view.flights.length||view.pulses.length)){view.tick(dt);dirty=true;}
  if(feedbackUntil&&now>=feedbackUntil){$('feedback').className='feedback';feedbackUntil=0;}
  if(flashUntil&&now>=flashUntil){$('gameView').classList.remove('flash');flashUntil=0;}
  $('left').classList.toggle('pressed',now<pressedUntil.coal);
  $('right').classList.toggle('pressed',now<pressedUntil.gift);
  if(dirty){view.draw(game,themeDark());dirty=false;}
  requestAnimationFrame(frame);
}
soundLabel();refresh();requestAnimationFrame(frame);
})();
