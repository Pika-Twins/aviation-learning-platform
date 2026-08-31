import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {launchChrome,startStaticServer,waitForDownloadedFile} from './lib/chrome-cdp.mjs';

const REPORT_DIR=path.resolve('reports');
const IMPORTED_ID='ALP-LOCAL-E2E-0001';
const fixture={
  contractVersion:'1.0.0',
  source:{authority:'ALP',document:'Local Edition Browser Rehearsal',edition:'1'},
  metadata:{bankId:'ALP-LOCAL'},
  questions:[{
    id:IMPORTED_ID,bank:'ALP-LOCAL',authority:'ALP',subjectId:'MET',chapterId:'MET-CLOUDS',learningObjective:'LOCAL.E2E.1',difficulty:3,type:'single-choice',status:'draft',
    content:{
      ko:{question:'Local Edition 브라우저 리허설 문제의 정답은 C인가?',choices:['A 선택지','B 선택지','C 선택지','D 선택지'],explanation:'이 문제는 Import부터 복원까지 실제 브라우저 경로를 검증하기 위한 합성 데이터이며 정답은 C이다.'},
      en:{question:'Is C the correct answer for the Local Edition browser rehearsal question?',choices:['Choice A','Choice B','Choice C','Choice D'],explanation:'This synthetic question validates the real browser path from import through restore, and C is correct.'}
    },
    answer:{correctChoice:2},tags:['local-edition','browser-rehearsal'],source:{type:'synthetic-test',reference:'ALP browser rehearsal'},revision:{version:1,updatedAt:'2026-08-05'}
  }]
};

const report={type:'alp-local-edition-browser-rehearsal',schemaVersion:1,generatedAt:new Date().toISOString(),valid:false,steps:[],runtime:{node:process.version},evidence:{}};
const step=async(name,fn)=>{const started=performance.now();try{const value=await fn();report.steps.push({name,status:'passed',durationMs:Number((performance.now()-started).toFixed(2))});return value}catch(error){report.steps.push({name,status:'failed',durationMs:Number((performance.now()-started).toFixed(2)),error:error.message});throw error}};
const storageValue=(page,key)=>page.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(key)})||'null')`);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const waitForStorageValue=async(page,key,predicateSource,{timeoutMs=30000,intervalMs=100,label='storage condition'}={})=>{
  const startedAt=Date.now();
  while(Date.now()-startedAt<timeoutMs){
    const value=await page.evaluate(`(()=>{try{const value=JSON.parse(localStorage.getItem(${JSON.stringify(key)})||'null');return (${predicateSource})(value)?value:null}catch{return null}})()`);
    if(value!==null)return value;
    await sleep(intervalMs);
  }
  throw new Error(`Timed out waiting for ${label}.`);
};

await mkdir(REPORT_DIR,{recursive:true});
const tempRoot=await mkdtemp(path.join(os.tmpdir(),'alp-browser-rehearsal-')),downloadDir=path.join(tempRoot,'downloads'),fixturePath=path.join(tempRoot,'local-edition-import.json');
await mkdir(downloadDir,{recursive:true});await writeFile(fixturePath,JSON.stringify(fixture,null,2));
let server=null,browser=null;
try{
  server=await startStaticServer(process.cwd());
  browser=await launchChrome();const {page}=browser;report.runtime.browser=browser.browserVersion;report.runtime.chromePath=browser.chromePath;report.runtime.origin=server.origin;
  await page.setDownloadDirectory(downloadDir);

  await step('Import JSON through browser staging and merge UI',async()=>{
    await page.navigate(`${server.origin}/import.html`);
    await page.waitFor(`Boolean(document.querySelector('#importPreviewInput'))`,{label:'Import Preview file input'});
    await page.setValue('#manifestBatchId','LOCAL-E2E-BATCH-001');
    await page.setValue('#manifestBankId','ALP-LOCAL');
    await page.setValue('#manifestTitleInput','Local Edition Browser Rehearsal');
    await page.setValue('#manifestPublisher','ALP Synthetic Test');
    await page.setFileInput('#importPreviewInput',fixturePath);
    await page.waitFor(`document.querySelector('#importTotal')?.textContent.trim()==='1'`,{label:'one staged question'});
    assert.equal(await page.evaluate(`document.querySelector('#importNew')?.textContent.trim()`),'1');
    await page.setValue('#mergeStatus','active');
    assert.equal(await page.evaluate(`document.querySelector('#mergeStatus')?.value`),'active');
    await page.click('#selectImportable');
    await page.waitFor(`document.querySelector('#importSelected')?.textContent.trim()==='1'`,{label:'selected import question'});
    await page.click('#mergeSelected');
    await page.waitFor(`(()=>{const bank=JSON.parse(localStorage.getItem('alp-v0.3-editor-bank')||'null');return bank?.questions?.some(question=>question.id==='${IMPORTED_ID}')})()`,{label:'imported question in local bank'});
    const imported=await page.evaluate(`(()=>{const bank=JSON.parse(localStorage.getItem('alp-v0.3-editor-bank')||'null');return bank?.questions?.find(question=>question.id==='${IMPORTED_ID}')||null})()`);
    assert.equal(imported.status,'active','Import UI did not persist the selected active merge status.');
    assert.equal(await page.evaluate(`document.querySelector('#importTotal')?.textContent.trim()`),'0');
  });

  const localBank=await storageValue(page,'alp-v0.3-editor-bank');
  const activeQuestionCount=localBank.questions.filter(question=>question.status==='active').length;
  report.evidence.importedQuestionCount=localBank.questions.length;report.evidence.activeQuestionCount=activeQuestionCount;report.evidence.datasetId=localBank.dataset.id;

  await step('Load imported question in CBT and save wrong answer and favorite',async()=>{
    await page.navigate(`${server.origin}/index.html`);
    await page.waitFor(`document.querySelector('#contentSource option[value="base"]')?.textContent.includes('내 문제은행')&&document.querySelector('#contentSource option[value="base"]')?.textContent.includes('${activeQuestionCount}문제')`,{label:'Local Edition source selector'});
    await page.waitFor(`document.querySelector('#subjectSelect')?.options.length>1&&Boolean(document.querySelector('#matchCount')?.textContent.trim())`,{label:'complete CBT question-bank initialization'});
    await page.setValue('#searchInput',IMPORTED_ID);
    await page.waitFor(`document.querySelector('#searchInput')?.value==='${IMPORTED_ID}'&&document.querySelector('#matchCount')?.textContent.includes('1')`,{label:'imported question search result'});
    await page.click('#startBtn');
    await page.waitFor(`document.querySelector('#questionText')?.textContent.includes('브라우저 리허설')`,{label:'imported CBT question'});
    await page.click('.choice[data-index="0"]');await page.click('#checkBtn');
    await page.waitFor(`document.querySelector('#resultBox')?.classList.contains('incorrect')`,{label:'wrong-answer result'});
    await page.click('#favoriteBtn');
    const state=await waitForStorageValue(page,'alp.platform.state.v2',`state=>Boolean(state&&state.wrong?.includes('${IMPORTED_ID}')&&state.favorites?.includes('${IMPORTED_ID}')&&state.answers?.['${IMPORTED_ID}']?.correct===false)`,{timeoutMs:30000,label:'platform learning synchronization'});
    assert.equal(state.answers[IMPORTED_ID].bankId,localBank.dataset.id);
  });

  await step('Create and submit a mock exam from the imported local bank',async()=>{
    await page.navigate(`${server.origin}/exam.html`);
    await page.waitFor(`document.querySelector('#examSubject')?.options.length>1&&document.querySelector('#setupSummary')?.textContent.includes('사용 가능 ${activeQuestionCount}문항')`,{label:'complete exam question-bank initialization'});
    await page.setValue('#examCount',String(activeQuestionCount));
    await page.setValue('#examMinutes','5');await page.click('#startExam');
    await page.waitFor(`Boolean(localStorage.getItem('alp-active-exam-v1'))`,{label:'active exam session'});
    const active=await storageValue(page,'alp-active-exam-v1');assert.equal(active.questions.length,activeQuestionCount);assert.ok(active.questions.some(question=>question.id===IMPORTED_ID));
    await page.click('#examChoices .choice');await page.click('#finishExam');
    await page.waitFor(`!document.querySelector('#resultView')?.classList.contains('hidden')`,{label:'exam result view'});
    const history=await storageValue(page,'alp-exam-history-v1');assert.ok(history[0].questionIds.includes(IMPORTED_ID));
    report.evidence.examQuestionCount=history[0].questionIds.length;report.evidence.examHistoryCount=history.length;
  });

  let backupPath=null;
  await step('Download complete Local Edition backup from platform settings',async()=>{
    await page.navigate(`${server.origin}/platform.html#settings`);
    await page.waitFor(`Boolean(document.querySelector('#exportData'))`,{label:'platform export button'});
    await page.click('#exportData');backupPath=await waitForDownloadedFile(downloadDir);
    const backup=JSON.parse(await readFile(backupPath,'utf8'));
    assert.equal(backup.type,'alp-local-edition-backup');assert.equal(backup.schemaVersion,2);assert.ok(backup.questionBank.questions.some(question=>question.id===IMPORTED_ID));assert.equal(backup.learning.answers[IMPORTED_ID].correct,false);assert.ok(backup.learning.wrong.includes(IMPORTED_ID));assert.ok(backup.learning.favorites.includes(IMPORTED_ID));assert.ok(backup.auxiliary.examHistory[0].questionIds.includes(IMPORTED_ID));
    report.evidence.backupFile=path.basename(backupPath);report.evidence.backupBytes=Buffer.byteLength(JSON.stringify(backup));report.evidence.backupQuestionCount=backup.summary.questions;report.evidence.backupExamHistory=backup.summary.examHistory;
    await page.screenshot(path.join(REPORT_DIR,'local-edition-browser-desktop.png'));
  });

  await step('Clear browser storage and restore question bank plus all learning records from file',async()=>{
    await page.evaluate(`localStorage.clear();true`);assert.equal(await storageValue(page,'alp-v0.3-editor-bank'),null);
    await page.navigate(`${server.origin}/platform.html#settings`);
    await page.waitFor(`Boolean(document.querySelector('#restoreDataInput'))`,{label:'platform restore input'});
    await page.setFileInput('#restoreDataInput',backupPath);
    await page.waitFor(`(()=>{const navigation=performance.getEntriesByType('navigation')[0];const bank=JSON.parse(localStorage.getItem('alp-v0.3-editor-bank')||'null');const state=JSON.parse(localStorage.getItem('alp.platform.state.v2')||'null');const history=JSON.parse(localStorage.getItem('alp-exam-history-v1')||'null');return navigation?.type==='reload'&&document.readyState==='complete'&&bank?.questions?.some(question=>question.id==='${IMPORTED_ID}')&&state?.wrong?.includes('${IMPORTED_ID}')&&state?.favorites?.includes('${IMPORTED_ID}')&&history?.[0]?.questionIds?.includes('${IMPORTED_ID}')})()`,{timeoutMs:20000,label:'restored local workspace after automatic reload'});
    await page.navigate(`${server.origin}/index.html`);
    await page.waitFor(`document.querySelector('#contentSource option[value="base"]')?.textContent.includes('내 문제은행')&&document.querySelector('#contentSource option[value="base"]')?.textContent.includes('${activeQuestionCount}문제')&&document.querySelector('#subjectSelect')?.options.length>1&&Boolean(document.querySelector('#matchCount')?.textContent.trim())`,{label:'restored CBT question-bank initialization'});
    await page.setValue('#searchInput',IMPORTED_ID);await page.waitFor(`document.querySelector('#searchInput')?.value==='${IMPORTED_ID}'&&document.querySelector('#matchCount')?.textContent.includes('1')`,{label:'restored question available in CBT'});
  });

  await step('Verify iPad-sized Local Edition navigation and study layout',async()=>{
    await page.setIPadViewport();await page.navigate(`${server.origin}/platform.html`);
    await page.waitFor(`Boolean(document.querySelector('#menuToggle'))`,{label:'mobile platform shell'});
    assert.equal(await page.evaluate(`Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)<=window.innerWidth+2`),true);
    await page.click('#menuToggle');assert.equal(await page.evaluate(`document.querySelector('.platform-shell')?.classList.contains('menu-open')`),true);
    await page.screenshot(path.join(REPORT_DIR,'local-edition-browser-ipad.png'));
    await page.navigate(`${server.origin}/index.html`);await page.waitFor(`Boolean(document.querySelector('#startBtn'))`,{label:'mobile CBT shell'});
    assert.equal(await page.evaluate(`Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)<=window.innerWidth+2`),true);
  });

  assert.deepEqual(browser.page.runtimeExceptions,[],'Browser runtime exceptions were recorded.');
  report.consoleErrors=browser.page.consoleErrors;report.runtimeExceptions=browser.page.runtimeExceptions;report.valid=true;
  console.log(`Local Edition browser rehearsal PASS · ${report.evidence.importedQuestionCount} questions · ${report.evidence.examHistoryCount} exam · backup ${(report.evidence.backupBytes/1024).toFixed(1)}KB`);
}catch(error){
  report.error=error.stack||error.message;report.consoleErrors=browser?.page?.consoleErrors||[];report.runtimeExceptions=browser?.page?.runtimeExceptions||[];
  try{await browser?.page?.screenshot(path.join(REPORT_DIR,'local-edition-browser-failure.png'))}catch{}
  console.error(error.stack||error.message);process.exitCode=1;
}finally{
  report.completedAt=new Date().toISOString();await writeFile(path.join(REPORT_DIR,'local-edition-browser-rehearsal.json'),`${JSON.stringify(report,null,2)}\n`);
  await browser?.close().catch(()=>{});await server?.close().catch(()=>{});await rm(tempRoot,{recursive:true,force:true});
}
