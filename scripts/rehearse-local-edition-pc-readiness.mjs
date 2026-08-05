import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {launchChrome,waitForDownloadedFile} from './lib/chrome-cdp.mjs';
import {startLocalPcServer} from './lib/local-pc-server.mjs';
import {createSyntheticQuestionBank} from './lib/synthetic-question-bank.mjs';

const REPORT_DIR=path.resolve('reports');
const report={type:'alp-local-edition-pc-readiness-rehearsal',schemaVersion:1,generatedAt:new Date().toISOString(),valid:false,steps:[],runtime:{node:process.version}};
const step=async(name,fn)=>{const started=performance.now();try{const value=await fn();report.steps.push({name,status:'passed',durationMs:Number((performance.now()-started).toFixed(2))});return value}catch(error){report.steps.push({name,status:'failed',durationMs:Number((performance.now()-started).toFixed(2)),error:error.message});throw error}};

await mkdir(REPORT_DIR,{recursive:true});
const tempRoot=await mkdtemp(path.join(os.tmpdir(),'alp-pc-readiness-')),downloadDir=path.join(tempRoot,'downloads');
await mkdir(downloadDir,{recursive:true});
let server=null,browser=null;
try{
  server=await startLocalPcServer({root:process.cwd(),port:4173,writeState:false});
  browser=await launchChrome();const {page}=browser;await page.setDownloadDirectory(downloadDir);
  report.runtime.browser=browser.browserVersion;report.runtime.chromePath=browser.chromePath;report.runtime.origin=server.origin;

  await step('Seed a frozen synthetic personal bank and owner settings',async()=>{
    const bank=createSyntheticQuestionBank(25);
    await page.navigate(`${server.origin}/platform.html`);
    await page.evaluate(`(()=>{localStorage.clear();localStorage.setItem('alp-v0.3-editor-bank',${JSON.stringify(JSON.stringify(bank))});localStorage.setItem('alp.platform.settings.v1',JSON.stringify({language:'ko',mode:'wrong',dailyGoal:35,dark:true,ownerTools:true}));return true})()`);
    const stored=await page.evaluate(`JSON.parse(localStorage.getItem('alp-v0.3-editor-bank')||'null')`);assert.equal(stored.questions.length,25);
  });

  await step('Run technical readiness checks through the real ALP PC server',async()=>{
    await page.navigate(`${server.origin}/pc-readiness.html`);
    await page.waitFor(`globalThis.__ALP_PC_READINESS_REPORT__?.summary?.technicalReady===true`,{timeoutMs:30000,label:'PC technical readiness'});
    const current=await page.evaluate(`globalThis.__ALP_PC_READINESS_REPORT__`),bankCheck=current.checks.find(check=>check.id==='question-bank');
    assert.equal(current.environment.origin,'http://127.0.0.1:4173');
    assert.equal(current.checks.find(check=>check.id==='origin').status,'passed');
    assert.equal(current.checks.find(check=>check.id==='local-server').status,'passed');
    assert.equal(bankCheck.status,'passed');assert.equal(bankCheck.meta.counts.questions,25);
    assert.equal(current.checks.find(check=>check.id==='complete-backup').meta.settings.ownerTools,true);
    assert.equal(current.checks.find(check=>check.id==='offline-cache').status,'passed');
    assert.equal(current.summary.counts.blockingFailed,0);
    report.evidence={questionCount:bankCheck.meta.counts.questions,backupBytes:current.checks.find(check=>check.id==='complete-backup').meta.bytes,technicalSummary:current.summary};
  });

  await step('Complete manual Windows confirmations and persist them',async()=>{
    for(const id of ['launcher','restart','backup-file']){
      await page.click(`[data-manual-id="${id}"]`);
      await page.waitFor(`JSON.parse(localStorage.getItem('alp.pc.acceptance.manual.v1')||'null')?.items?.[${JSON.stringify(id)}]===true`,{label:`manual acceptance ${id}`});
    }
    await page.waitFor(`globalThis.__ALP_PC_READINESS_REPORT__?.summary?.manualComplete===true`,{label:'manual acceptance complete'});
    const stored=await page.evaluate(`JSON.parse(localStorage.getItem('alp.pc.acceptance.manual.v1')||'null')`);assert.equal(Object.values(stored.items).every(Boolean),true);
  });

  await step('Download and validate the PC acceptance JSON report',async()=>{
    await page.click('#exportReport');const reportPath=await waitForDownloadedFile(downloadDir),downloaded=JSON.parse(await readFile(reportPath,'utf8'));
    assert.equal(downloaded.type,'alp-local-edition-pc-acceptance');assert.equal(downloaded.schemaVersion,1);assert.equal(downloaded.summary.technicalReady,true);assert.equal(downloaded.summary.manualComplete,true);assert.equal(downloaded.checks.some(check=>check.blocking&&check.status==='failed'),false);
    report.evidence.downloadedFile=path.basename(reportPath);report.evidence.downloadedBytes=Buffer.byteLength(JSON.stringify(downloaded));
    await page.screenshot(path.join(REPORT_DIR,'local-edition-pc-readiness.png'));
  });

  assert.deepEqual(page.runtimeExceptions,[],'Browser runtime exceptions were recorded.');
  report.consoleErrors=page.consoleErrors;report.runtimeExceptions=page.runtimeExceptions;report.valid=true;
  console.log(`Local Edition PC readiness PASS · ${report.evidence.questionCount} questions · report ${(report.evidence.downloadedBytes/1024).toFixed(1)}KB`);
}catch(error){
  report.error=error.stack||error.message;report.consoleErrors=browser?.page?.consoleErrors||[];report.runtimeExceptions=browser?.page?.runtimeExceptions||[];
  try{await browser?.page?.screenshot(path.join(REPORT_DIR,'local-edition-pc-readiness-failure.png'))}catch{}
  console.error(error.stack||error.message);process.exitCode=1;
}finally{
  report.completedAt=new Date().toISOString();await writeFile(path.join(REPORT_DIR,'local-edition-pc-readiness-rehearsal.json'),`${JSON.stringify(report,null,2)}\n`);
  await browser?.close().catch(()=>{});await server?.close().catch(()=>{});await rm(tempRoot,{recursive:true,force:true});
}
