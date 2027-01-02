// Optional real-browser test against a same-origin local World dashboard.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const origin=process.env.WORLD_TEST_ORIGIN||'http://localhost:8765';
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  try{
    const ctx=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
    const errors=[];const page=async()=>{const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));return p;};
    const world=await page();await world.goto(origin+'/world/');
    await world.waitForFunction(()=>document.querySelector('#saveStatus')?.textContent.includes('Your profile is saved locally'));
    assert.equal(await world.locator('#gameCount').innerText(),'0');
    const game=await page();
    // Deterministic coal-only game for repeatable input; use normal controls.
    await game.addInitScript(()=>{Math.random=()=>.1;});
    await game.goto(origin+'/no-coal-goal/');
    await game.waitForFunction(()=>localStorage.getItem('buildiful.no-coal-goal.world-migrated-v1')==='1');
    assert.equal(await world.locator('#gameCount').innerText(),'0');
    assert.equal(await game.locator('#world-link').getAttribute('href'),'https://buildiful.github.io/world/');
    assert.equal(await game.locator('#world-link').getAttribute('target'),null);
    await game.locator('#sound').click();
    await game.locator('#play').click();
    await game.locator('#left').click();
    await game.waitForFunction(()=>BuildifulWorld.getGameProgress('no-coal-goal','1.0.1')?.scores['best-score']?.value===1);
    await world.waitForFunction(()=>document.querySelector('#gameCount')?.textContent==='1');
    assert.equal(await game.evaluate(()=>Boolean(BuildifulWorld.getGameProgress('no-coal-goal','1.0.1').achievements['first-round'])),false);
    await game.locator('#restart').click();
    await game.waitForFunction(()=>document.querySelector('#world-status').textContent==='Saved to your World');
    assert.equal(await game.evaluate(()=>Boolean(BuildifulWorld.getGameProgress('no-coal-goal','1.0.1').achievements['first-round'])),false);
    await game.locator('#pause').click();assert.equal(await game.locator('#overlayTitle').innerText(),'Paused');
    await game.locator('#play').click();
    await game.waitForFunction(()=>document.querySelector('#overlayTitle').textContent==='Game over',{},{timeout:30000});
    await game.waitForFunction(()=>BuildifulWorld.getGameProgress('no-coal-goal','1.0.1')?.achievements['first-round']);
    await world.locator('#gameSearch').fill('no-coal goal');
    await world.locator('[data-game-id="no-coal-goal"]').click();
    await world.waitForFunction(()=>document.querySelector('#gameDetail')?.textContent.includes('First round completed'));
    assert.match(await world.locator('#gameDetail').innerText(),/1\.0\.1/);
    await world.locator('#certificateButton').click();await world.locator('#certItems input').first().waitFor();
    assert.match(await world.locator('#certItems').innerText(),/Best score/);
    const download=world.waitForEvent('download');
    await world.getByRole('button',{name:'Export PNG'}).click();assert.match((await download).suggestedFilename(),/\.png$/);
    await game.setViewportSize({width:320,height:720});
    assert.equal(await game.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await game.locator('#themeToggle').click();assert.equal(await game.locator('html').getAttribute('data-theme'),'dark');
    const legacyCtx=await browser.newContext();
    await legacyCtx.addInitScript(()=>{if(!localStorage.getItem('buildiful.no-coal-goal.world-migrated-v1'))localStorage.setItem('buildiful.no-coal-goal.best','99');});
    const legacy=await legacyCtx.newPage();await legacy.goto(origin+'/no-coal-goal/');
    await legacy.waitForFunction(()=>document.querySelector('#world-status')?.textContent==='Saved to your World');
    const legacyRecord=await legacy.evaluate(()=>BuildifulWorld.getGameProgress('no-coal-goal','1.0.1'));
    assert.equal(legacyRecord.scores['best-score'].value,99);
    assert.ok(legacyRecord.achievements['sorts-50']);assert.equal(legacyRecord.achievements['first-round'],undefined);
    assert.deepEqual(errors,[]);
    console.log('Desktop/mobile World integration browser checks passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
