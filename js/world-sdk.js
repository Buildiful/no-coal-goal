/* Buildiful® World SDK v1.0.0 — portable, versioned, same-origin game progress. */
(function (root) {
  'use strict';
  const KEY = 'buildiful.world.v1';
  const FORMAT = 'buildiful-world';
  const SCHEMA = 1;
  const MAX_BYTES = 12 * 1024 * 1024;
  const bad = new Set(['__proto__', 'prototype', 'constructor']);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const fail = msg => { throw new Error(msg); };
  const plain = o => o !== null && typeof o === 'object' && !Array.isArray(o) &&
    (Object.getPrototypeOf(o) === Object.prototype || Object.getPrototypeOf(o) === null);
  const obj = (o, label) => { if (!plain(o)) fail('Invalid ' + label + '.'); return o; };
  const str = (s, label, max = 160, empty = false) => {
    if (typeof s !== 'string' || s.length > max || (!empty && !s.trim())) fail('Invalid ' + label + '.');
    return s;
  };
  const id = (s, label) => { str(s,label,100); if (!/^[a-z0-9][a-z0-9._-]*$/i.test(s) || bad.has(s)) fail('Invalid ' + label + '.'); return s; };
  const version = s => id(s,'game version');
  const date = (s, label) => {
    str(s,label,64); if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(s) || !Number.isFinite(Date.parse(s)) || new Date(s).toISOString() !== s) fail('Invalid ' + label + '.');
    return s;
  };
  const now = () => new Date().toISOString();
  const earliest = (...dates) => dates.filter(x=>typeof x==='string').sort()[0]||null;
  function uuid() {
    if (root.crypto?.randomUUID) return root.crypto.randomUUID();
    if (root.crypto?.getRandomValues) return Array.from(root.crypto.getRandomValues(new Uint8Array(16)), x=>x.toString(16).padStart(2,'0')).join('');
    return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  }
  function safeJson(v, depth = 0) {
    if (depth > 55) fail('Save data is too deeply nested.');
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return;
    if (typeof v === 'number' && Number.isFinite(v)) return;
    if (Array.isArray(v)) { for (const x of v) safeJson(x,depth+1); return; }
    if (!plain(v)) fail('Save data must be JSON-compatible.');
    for (const [k,x] of Object.entries(v)) {
      if (bad.has(k)) fail('Save data contains a reserved key.');
      safeJson(x,depth+1);
    }
  }
  const clone = x => JSON.parse(JSON.stringify(x));
  const bytes = text => new TextEncoder().encode(text).byteLength;
  function createWorld(name = '') {
    return {format:FORMAT, schemaVersion:SCHEMA, worldId:uuid(), createdAt:now(), updatedAt:now(), firstPlayedAt:null,
      player:{name:str(name,'player name',80,true)}, games:{}};
  }
  function validate(input) {
    const w = obj(input,'Buildiful® World file');
    if (w.format !== FORMAT) fail('This is not a Buildiful® World file.');
    if (w.schemaVersion !== SCHEMA) fail('Unsupported Buildiful® World file version. Update Buildiful® World to open this file.');
    safeJson(w);
    if (bytes(JSON.stringify(w)) > MAX_BYTES) fail('Buildiful® World file is too large.');
    id(w.worldId,'World ID'); date(w.createdAt,'creation date'); date(w.updatedAt,'update date');
    str(obj(w.player,'player profile').name,'player name',80,true);
    let first=w.firstPlayedAt===undefined||w.firstPlayedAt===null?null:date(w.firstPlayedAt,'first-played date');
    for (const [gid,g] of Object.entries(obj(w.games,'games'))) {
      id(gid,'game ID'); obj(g,'game'); str(g.title,'game title',120); date(g.updatedAt,'game update date'); first=earliest(first,g.updatedAt);
      version(g.latestVersion); const vs = obj(g.versions,'game versions');
      if (!own(vs,g.latestVersion)) fail('Missing latest game version.');
      for (const [ver,v] of Object.entries(vs)) {
        version(ver); obj(v,'version progress'); date(v.updatedAt,'version update date'); first=earliest(first,v.updatedAt);
        if (own(v,'state')) { safeJson(v.state); date(v.stateUpdatedAt,'state update date'); first=earliest(first,v.stateUpdatedAt); }
        for (const [aid,a] of Object.entries(obj(v.achievements,'achievements'))) {
          id(aid,'achievement ID'); obj(a,'achievement'); str(a.title,'achievement title',120);
          if (own(a,'description')) str(a.description,'achievement description',500,true);
          date(a.earnedAt,'achievement date'); first=earliest(first,a.earnedAt);
        }
        for (const [sid,s] of Object.entries(obj(v.scores,'scores'))) {
          id(sid,'score ID'); obj(s,'score'); str(s.label,'score label',120);
          if (!Number.isFinite(s.value)) fail('Invalid score value.');
          if (!['higher','lower'].includes(s.direction)) fail('Invalid score direction.');
          if (own(s,'unit')) str(s.unit,'score unit',30,true);
          date(s.recordedAt,'score date'); first=earliest(first,s.recordedAt);
        }
      }
    }
    return clone({...w,firstPlayedAt:Object.keys(w.games).length?first:null});
  }
  function parse(text) {
    if (typeof text !== 'string' || bytes(text) > MAX_BYTES) fail('Buildiful® World file is too large.');
    let data; try { data=JSON.parse(text.replace(/^\uFEFF/,'')); } catch { fail('Unable to read JSON. Select a valid Buildiful® World file.'); }
    return validate(data);
  }
  function better(a,b) {
    if (a.direction!==b.direction || (a.unit||'')!==(b.unit||'')) fail('Conflicting score definitions. Use a new score ID or a separate game version.');
    if (a.value===b.value) return a.recordedAt<=b.recordedAt ? a : b;
    return a.direction==='higher' ? (a.value>b.value?a:b) : (a.value<b.value?a:b);
  }
  function mergeVersion(a,b) {
    const v = {...(a.updatedAt>=b.updatedAt?a:b), updatedAt: a.updatedAt>=b.updatedAt?a.updatedAt:b.updatedAt,
      achievements:{...a.achievements},scores:{...a.scores}};
    for (const [k,x] of Object.entries(b.achievements)) {
      v.achievements[k]=!own(v.achievements,k)||x.earnedAt<v.achievements[k].earnedAt?x:v.achievements[k];
    }
    for (const [k,x] of Object.entries(b.scores)) v.scores[k]=own(v.scores,k)?better(v.scores[k],x):x;
    const states=[a,b].filter(x=>own(x,'state')).sort((x,y)=>y.stateUpdatedAt.localeCompare(x.stateUpdatedAt));
    if (states.length) { v.state=states[0].state; v.stateUpdatedAt=states[0].stateUpdatedAt; }
    return v;
  }
  function mergeWorlds(current,incoming) {
    const a=validate(current), b=validate(incoming);
    const out={...a, player:{...a.player, name:a.player.name||b.player.name},games:{...a.games},updatedAt:now(),firstPlayedAt:earliest(a.firstPlayedAt,b.firstPlayedAt)};
    for (const [k,g] of Object.entries(b.games)) {
      if (!own(out.games,k)) {out.games[k]=g;continue;}
      const existing=out.games[k], latest=existing.updatedAt>=g.updatedAt?existing:g;
      const versions={...existing.versions};
      for (const [v,p] of Object.entries(g.versions)) versions[v]=own(versions,v)?mergeVersion(versions[v],p):p;
      out.games[k]={...latest,versions};
    }
    return validate(out);
  }
  function applyProgress(world, entry, timestamp=now()) {
    const w=validate(world); obj(entry,'game progress'); date(timestamp,'progress date');
    const gid=id(entry.gameId,'game ID'), ver=version(entry.version), title=str(entry.title,'game title',120);
    const previous=own(w.games,gid)?w.games[gid]:null;
    const prior=previous && own(previous.versions,ver)?previous.versions[ver]:null;
    const p={updatedAt:timestamp,achievements:{},scores:{}};
    if (own(entry,'state')) {safeJson(entry.state);p.state=clone(entry.state);p.stateUpdatedAt=timestamp;}
    if (entry.achievements!==undefined && !Array.isArray(entry.achievements)) fail('Achievements must be an array.');
    if (entry.scores!==undefined && !Array.isArray(entry.scores)) fail('Scores must be an array.');
    for (const a of entry.achievements||[]) {
      obj(a,'achievement'); const k=id(a.id,'achievement ID');
      const x={title:str(a.title,'achievement title',120),earnedAt:a.earnedAt===undefined?timestamp:date(a.earnedAt,'achievement date')};
      if (a.description!==undefined) x.description=str(a.description,'achievement description',500,true);
      if (!own(p.achievements,k)||x.earnedAt<p.achievements[k].earnedAt) p.achievements[k]=x;
    }
    for (const s of entry.scores||[]) {
      obj(s,'score'); const k=id(s.id,'score ID');
      const x={label:str(s.label,'score label',120),value:s.value,direction:s.direction||'higher',recordedAt:timestamp};
      if (!Number.isFinite(x.value)||!['higher','lower'].includes(x.direction)) fail('Invalid score.');
      if(s.unit!==undefined) x.unit=str(s.unit,'score unit',30,true);
      p.scores[k]=own(p.scores,k)?better(p.scores[k],x):x;
    }
    w.games[gid]={title,latestVersion:ver,updatedAt:timestamp,versions:{...(previous?.versions||{}),[ver]:prior?mergeVersion(prior,p):p}};
    w.updatedAt=timestamp;
    w.firstPlayedAt=earliest(w.firstPlayedAt,timestamp);
    return validate(w);
  }
  let queue=Promise.resolve();
  function readWorld() {
    const raw=root.localStorage.getItem(KEY);
    return raw===null?null:parse(raw);
  }
  function write(w) {
    const checked=validate(w);
    root.localStorage.setItem(KEY,JSON.stringify(checked));
    if (typeof root.dispatchEvent==='function' && typeof root.CustomEvent==='function') root.dispatchEvent(new root.CustomEvent('buildifulworldchange'));
    return checked;
  }
  function locked(fn) {
    const run=()=>root.navigator?.locks?.request?root.navigator.locks.request(KEY,fn):fn();
    const result=queue.then(run,run);queue=result.catch(()=>{});return result;
  }
  function ensureWorld() { return locked(()=>readWorld()||write(createWorld())); }
  function recordProgress(entry) {
    return locked(()=>write(applyProgress(readWorld()||createWorld(),entry)));
  }
  function getGameProgress(gameId, ver) {
    id(gameId,'game ID'); const w=readWorld(); const g=w&&own(w.games,gameId)?w.games[gameId]:null; if(!g)return null;
    if(ver===undefined)return clone(g);
    version(ver);return own(g.versions,ver)?clone(g.versions[ver]):null;
  }
  function setPlayerName(name) {
    const value=str(name,'player name',80,true).trim();
    return locked(()=>{const w=readWorld()||createWorld();w.player.name=value;w.updatedAt=now();return write(w);});
  }
  function importWorld(incoming,mode='merge') {
    const w=validate(incoming);
    if(!['merge','replace'].includes(mode))return Promise.reject(new Error('Invalid import mode.'));
    return locked(()=>{const existing=mode==='merge'?readWorld():null;return write(existing?mergeWorlds(existing,w):w);});
  }
  function newWorld(name='') {return locked(()=>write(createWorld(name)));}
  function serialize(w) {const checked=validate(w);const pretty=JSON.stringify(checked,null,2)+'\n';return bytes(pretty)<=MAX_BYTES?pretty:JSON.stringify(checked);}
  function filenamePlayer(name) {
    const clean=String(name||'').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\\/:*?"<>|]/g,'-').replace(/\s+/g,'-').replace(/-+/g,'-').replace(/^[. -]+|[. -]+$/g,'');
    let result='';
    for(const ch of clean){if(bytes(result+ch)>150)break;result+=ch;}
    return result.replace(/[. -]+$/g,'')||'Player';
  }
  function downloadWorld(w=readWorld()) {
    if(!w)fail('No World to export.');
    const url=URL.createObjectURL(new Blob([serialize(w)],{type:'application/json'}));
    const a=root.document.createElement('a');a.href=url;a.download='buildiful-world-'+filenamePlayer(w.player.name)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const api={SDK_VERSION:'1.0.0',KEY,FORMAT,SCHEMA,MAX_BYTES,createWorld,validate,parse,mergeWorlds,applyProgress,
    ensureWorld,readWorld,recordProgress,getGameProgress,setPlayerName,importWorld,newWorld,serialize,downloadWorld,filenamePlayer};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.BuildifulWorld=Object.freeze(api);
})(typeof window!=='undefined'?window:globalThis);
