/* No-Coal Goal integration for Buildiful® World SDK v1.0.0. */
(function(root){
  'use strict';
  const GAME_ID='no-coal-goal', VERSION='1.0.1', TITLE='No-Coal Goal';
  const LEGACY_KEY='buildiful.no-coal-goal.best', MIGRATION_KEY='buildiful.no-coal-goal.world-migrated-v1';
  const base={gameId:GAME_ID,title:TITLE,version:VERSION};
  const validScore=n=>Number.isSafeInteger(n)&&n>=0;
  function readLegacy(value){
    if(typeof value!=='string'||!/^\d+$/.test(value))return null;
    const n=Number(value);
    return validScore(n)&&n>0?n:null;
  }
  function achievements(n,completed=false){
    if(!validScore(n))throw Error('Invalid score.');
    const out=completed?[{id:'first-round',title:'First round completed'}]:[];
    for(const [threshold,id,title] of [
      [10,'sorts-10','Festive sorter'],
      [25,'sorts-25','Fireplace keeper'],
      [50,'sorts-50','Sorting star'],
      [100,'sorts-100','No-Coal legend']
    ])if(n>=threshold)out.push({id,title,description:'Correctly sort at least '+threshold+' items in a single round.'});
    return out;
  }
  function createAdapter(sdk,storage,locks){
    let queue=Promise.resolve();
    const run=fn=>{
      const next=queue.then(()=>locks?.request?locks.request('buildiful.world.no-coal-goal',fn):fn());
      queue=next.catch(()=>{});
      return next;
    };
    const requireSDK=()=>{if(!sdk)throw Error('Buildiful® World unavailable.');};
    function getBest(){
      requireSDK();
      const value=sdk.getGameProgress(GAME_ID,VERSION)?.scores?.['best-score']?.value;
      return validScore(value)?value:null;
    }
    function saveScore(n,completed=false){
      requireSDK();
      if(!validScore(n))throw Error('Invalid score.');
      return sdk.recordProgress({...base,
        scores:[{id:'best-score',label:'Best score',value:n,direction:'higher'}],
        achievements:achievements(n,completed)});
    }
    return {
      getBest,
      migrateLegacy:()=>run(async()=>{
        requireSDK();
        if(storage.getItem(MIGRATION_KEY)==='1')return null;
        const n=readLegacy(storage.getItem(LEGACY_KEY));
        // The original best was updated during play, so it proves a score,
        // not a completed round. No historical play date is available.
        if(n!==null)await saveScore(n);
        storage.setItem(MIGRATION_KEY,'1');
        return n;
      }),
      start:()=>run(()=>{requireSDK();return sdk.recordProgress({...base});}),
      checkpoint:n=>run(()=>{
        if(!validScore(n)||n===0)throw Error('Invalid checkpoint score.');
        const best=getBest();
        return best!==null&&n<=best?null:saveScore(n);
      }),
      complete:n=>run(()=>saveScore(n,true))
    };
  }
  const api={GAME_ID,VERSION,LEGACY_KEY,MIGRATION_KEY,createAdapter,achievements,readLegacy};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.NoCoalGoalWorld=api;
})(typeof window!=='undefined'?window:globalThis);
