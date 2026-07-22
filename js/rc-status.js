import { inspectStorage, recoverCorruptStorage, validateQuestionBankShape } from './recovery-engine.js';
import { validateResourceLinks, extractInternalPaths, extractServiceWorkerPaths } from './integrity-engine.js';

const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
const REQUIRED_PATHS=['index.html','exam.html','dashboard.html','adaptive.html','glossary.html','media.html','review.html','validation.html','rc-status.html','data/questions.json','data/media-assets.json','data/concepts/faa-airspace.json','manifest.json','sw.js'];
const HTML_PATHS=REQUIRED_PATHS.filter(path=>path.endsWith('.html'));
let lastReport=null;

async function fetchText(path){const response=await fetch(path,{cache:'no-store'});if(!response.ok)throw new Error(`HTTP ${response.status}`);return response.text();}
async function fetchJson(path){return JSON.parse(await fetchText(path));}
async function checkPath(path){try{const response=await fetch(path,{cache:'no-store'});return {name:path,status:response.ok?'pass':'fail',detail:`HTTP ${response.status}`};}catch(error){return {name:path,status:'fail',detail:error.message};}}
async function checkQuestionBank(){try{const data=await fetchJson('data/questions.json');const shape=validateQuestionBankShape(data);return {name:'Question bank integrity',status:shape.valid?'pass':'fail',detail:shape.valid?`${data.questions.length} questions · ${data.subjects.length} subjects`:shape.issues.join(', ')};}catch(error){return {name:'Question bank integrity',status:'fail',detail:error.message};}}
async function checkPwa(){const checks=[['Service Worker','serviceWorker'in navigator],['Cache API','caches'in globalThis],['Storage','localStorage'in globalThis],['Online',navigator.onLine]];return checks.map(([name,ok])=>({name,status:ok?'pass':'warn',detail:ok?'지원됨':'사용 불가 또는 오프라인'}));}

async function checkRelationships(){
  try{
    const [bank,media,concept]=await Promise.all([fetchJson('data/questions.json'),fetchJson('data/media-assets.json'),fetchJson('data/concepts/faa-airspace.json')]);
    const report=validateResourceLinks({bank,mediaRegistry:media,conceptDocuments:[concept]});
    const blocking=report.issues.filter(issue=>issue.type!=='orphan-question');
    return {name:'Question · Figure · Concept links',status:blocking.length?'fail':report.issues.length?'warn':'pass',detail:report.issues.length?`${report.issues.length} issues · ${blocking.length} blocking`:'All registered relationships are valid',issues:report.issues};
  }catch(error){return {name:'Question · Figure · Concept links',status:'fail',detail:error.message,issues:[]};}
}

async function checkInternalLinks(){
  const references=[];
  for(const page of HTML_PATHS){
    try{extractInternalPaths(await fetchText(page)).forEach(path=>references.push({page,path}));}
    catch(error){references.push({page,path:page,error:error.message});}
  }
  const unique=[...new Set(references.map(row=>row.path))];
  const results=await Promise.all(unique.map(checkPath));
  const failed=new Set(results.filter(row=>row.status==='fail').map(row=>row.name));
  const broken=references.filter(row=>failed.has(row.path)||row.error);
  return {name:'Internal HTML links',status:broken.length?'fail':'pass',detail:broken.length?`${broken.length} broken references`:`${unique.length} unique internal paths checked`,issues:broken.map(row=>({type:'broken-link',id:row.page,target:row.path,detail:`${row.page} → ${row.path}`}))};
}

async function checkServiceWorkerPaths(){
  try{
    const source=await fetchText('sw.js');
    const paths=extractServiceWorkerPaths(source);
    const results=await Promise.all(paths.map(checkPath));
    const failed=results.filter(row=>row.status==='fail');
    return {name:'PWA cache paths',status:failed.length?'fail':'pass',detail:failed.length?`${failed.length} missing of ${paths.length}`:`${paths.length} cache paths verified`,issues:failed.map(row=>({type:'missing-cache-path',id:row.name,detail:`Missing cache path ${row.name}`}))};
  }catch(error){return {name:'PWA cache paths',status:'fail',detail:error.message,issues:[]};}
}

async function runChecks(){
  dispatchEvent(new CustomEvent('alp:loading',{detail:{loading:true,message:'Release Candidate 상태를 점검하는 중입니다.'}}));
  try{
    const [paths,question,runtime,relationships,internalLinks,cachePaths]=await Promise.all([
      Promise.all(REQUIRED_PATHS.map(checkPath)),checkQuestionBank(),checkPwa(),checkRelationships(),checkInternalLinks(),checkServiceWorkerPaths()
    ]);
    const storage=inspectStorage();
    const storageCheck={name:'Local storage JSON',status:storage.some(row=>!row.validJson)?'fail':'pass',detail:storage.length?`${storage.length} entries checked`:'ALP 저장 데이터 없음'};
    const diagnostics=[relationships,internalLinks,cachePaths];
    lastReport={generatedAt:new Date().toISOString(),version:'0.39.0',checks:[question,storageCheck,...diagnostics,...runtime,...paths],storage,issues:diagnostics.flatMap(row=>row.issues||[])};
    render(lastReport);
    toast('RC 상태 점검을 완료했습니다.','success');
  }finally{dispatchEvent(new CustomEvent('alp:loading',{detail:{loading:false}}));}
}
function render(report){
  const pass=report.checks.filter(row=>row.status==='pass').length,fail=report.checks.filter(row=>row.status==='fail').length,warn=report.checks.filter(row=>row.status==='warn').length;
  $('rcSummary').innerHTML=[['전체',report.checks.length],['통과',pass],['경고',warn],['실패',fail]].map(([label,value])=>`<article class="rc-metric"><span>${label}</span><strong>${value}</strong></article>`).join('');
  $('rcResults').innerHTML=report.checks.map(row=>`<article class="rc-row"><strong>${esc(row.name)}</strong><span class="rc-status ${row.status}">${row.status.toUpperCase()}</span><span>${esc(row.detail)}</span></article>`).join('');
  $('storageResults').innerHTML=report.storage.length?report.storage.map(row=>`<article class="storage-row ${row.validJson?'':'invalid'}"><code>${esc(row.key)}</code><strong>${row.validJson?'정상':'손상'}</strong><span>${row.bytes} bytes${row.error?` · ${esc(row.error)}`:''}</span></article>`).join(''):'<div class="empty-state">ALP 저장 데이터가 없습니다.</div>';
}
function recover(){const result=recoverCorruptStorage();toast(result.count?`${result.count}개 손상 항목을 격리했습니다.`:'손상된 저장 항목이 없습니다.',result.count?'warning':'success');runChecks();}
function exportReport(){if(!lastReport){toast('먼저 전체 점검을 실행하세요.','warning');return;}const blob=new Blob([JSON.stringify(lastReport,null,2)],{type:'application/json'});const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`alp-rc-report-${new Date().toISOString().slice(0,10)}.json`;link.click();URL.revokeObjectURL(link.href);toast('RC 리포트를 내보냈습니다.','success');}
function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));}

document.addEventListener('DOMContentLoaded',()=>{$('runChecks').addEventListener('click',runChecks);$('recoverStorage').addEventListener('click',recover);$('exportReport').addEventListener('click',exportReport);runChecks();});
