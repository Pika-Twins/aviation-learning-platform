import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchChrome,startStaticServer} from './lib/chrome-cdp.mjs';

const REPORT_DIR=path.resolve('reports');
const report={type:'alp-local-edition-ui-mode-rehearsal',schemaVersion:1,generatedAt:new Date().toISOString(),valid:false,steps:[],runtime:{node:process.version}};
const step=async(name,fn)=>{const started=performance.now();try{const value=await fn();report.steps.push({name,status:'passed',durationMs:Number((performance.now()-started).toFixed(2))});return value}catch(error){report.steps.push({name,status:'failed',durationMs:Number((performance.now()-started).toFixed(2)),error:error.message});throw error}};

await mkdir(REPORT_DIR,{recursive:true});
let server=null,browser=null;
try{
  server=await startStaticServer(process.cwd());
  browser=await launchChrome();
  const {page}=browser;
  report.runtime.browser=browser.browserVersion;report.runtime.chromePath=browser.chromePath;report.runtime.origin=server.origin;

  await step('Default to learner-only navigation',async()=>{
    await page.navigate(`${server.origin}/platform.html#settings`);
    await page.waitFor(`Boolean(document.querySelector('#ownerToolsSetting'))&&document.documentElement.dataset.ownerTools==='hidden'`,{label:'learner-first Local Edition settings'});
    const state=await page.evaluate(`(()=>{const nodes=[...document.querySelectorAll('[data-owner-tool]')];return {count:nodes.length,allHidden:nodes.length>0&&nodes.every(node=>node.hidden),managerVisible:Boolean(document.querySelector('#ownerToolsPreference a[href="local-bank-manager.html"]')&&!document.querySelector('#ownerToolsPreference a[href="local-bank-manager.html"]').hidden),stored:JSON.parse(localStorage.getItem('alp.platform.settings.v1')||'null')}})()`);
    assert.ok(state.count>=3);assert.equal(state.allHidden,true);assert.equal(state.managerVisible,true);assert.equal(state.stored?.ownerTools,true,false);
  });

  await step('Enable owner tools without losing normal settings',async()=>{
    await page.evaluate(`(()=>{document.querySelector('#languageSetting').value='ko';document.querySelector('#modeSetting').value='wrong';document.querySelector('#dailyGoalSetting').value='35';document.querySelector('#darkSetting').checked=true;document.querySelector('#ownerToolsSetting').checked=true;return true})()`);
    await page.click('#saveSettings');
    await page.waitFor(`document.documentElement.dataset.ownerTools==='visible'&&[...document.querySelectorAll('[data-owner-tool]')].every(node=>!node.hidden)`,{label:'owner tools visible'});
    const settings=await page.evaluate(`JSON.parse(localStorage.getItem('alp.platform.settings.v1')||'null')`);
    assert.deepEqual(settings,{language:'ko',mode:'wrong',dailyGoal:35,dark:true,ownerTools:true});
    await page.screenshot(path.join(REPORT_DIR,'local-edition-owner-tools-visible.png'));
  });

  await step('Persist owner mode across reload and return to learner mode',async()=>{
    await page.navigate(`${server.origin}/platform.html#settings`);
    await page.waitFor(`document.querySelector('#ownerToolsSetting')?.checked===true&&document.documentElement.dataset.ownerTools==='visible'`,{label:'persisted owner tools mode'});
    await page.evaluate(`document.querySelector('#ownerToolsSetting').checked=false`);await page.click('#saveSettings');
    await page.waitFor(`document.documentElement.dataset.ownerTools==='hidden'&&[...document.querySelectorAll('[data-owner-tool]')].every(node=>node.hidden)`,{label:'restored learner-only mode'});
    const settings=await page.evaluate(`JSON.parse(localStorage.getItem('alp.platform.settings.v1')||'null')`);
    assert.deepEqual(settings,{language:'ko',mode:'wrong',dailyGoal:35,dark:true,ownerTools:false});
  });

  await step('Keep the settings layout usable at iPad width',async()=>{
    await page.setIPadViewport();await page.navigate(`${server.origin}/platform.html#settings`);
    await page.waitFor(`Boolean(document.querySelector('#ownerToolsPreference'))`,{label:'iPad owner tools settings'});
    assert.equal(await page.evaluate(`Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)<=window.innerWidth+2`),true);
    await page.screenshot(path.join(REPORT_DIR,'local-edition-learner-mode-ipad.png'));
  });

  assert.deepEqual(page.runtimeExceptions,[],'Browser runtime exceptions were recorded.');
  report.consoleErrors=page.consoleErrors;report.runtimeExceptions=page.runtimeExceptions;report.valid=true;
  console.log('Local Edition UI mode rehearsal PASS · learner mode default · owner mode persisted');
}catch(error){
  report.error=error.stack||error.message;report.consoleErrors=browser?.page?.consoleErrors||[];report.runtimeExceptions=browser?.page?.runtimeExceptions||[];
  try{await browser?.page?.screenshot(path.join(REPORT_DIR,'local-edition-ui-mode-failure.png'))}catch{}
  console.error(error.stack||error.message);process.exitCode=1;
}finally{
  report.completedAt=new Date().toISOString();await writeFile(path.join(REPORT_DIR,'local-edition-ui-mode-rehearsal.json'),`${JSON.stringify(report,null,2)}\n`);
  await browser?.close().catch(()=>{});await server?.close().catch(()=>{});
}
