import { validateQuestionBankShape } from './recovery-engine.js';
import { inspectRelationships, extractInternalPaths, extractServiceWorkerPaths } from './integrity-engine.js';

const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
const ENTRY_PAGES=['index.html','exam.html','dashboard.html','adaptive.html','glossary.html','media.html','review.html','validation.html','admin.html','bank.html','import.html','settings.html','rc-status.html'];
let lastReport=null;

async function fetchJson(path){const response=await fetch(path,{cache:'no-store'});if(!response.ok)throw new Error(`${path}: HTTP ${response.status}`);return response.json();}
async function fetchText(path){const response=await fetch(path,{cache:'no-store'});if(!response.ok)throw new Error(`${path}: HTTP ${response.status}`);return response.text();}
async function checkPath(path){try{const response=await fetch(path,{cache:'no-store'});return {path,ok:response.ok,status:response.status};}catch(error){return {path,ok:false,error:error.message};}}

function questionQuality(bank){const rows=[];for(const q of bank.questions||[]){const missing=[];if(!q.learningObjective)missing.push('learningObjective');for(const lang of ['ko','en']){if(!q.content?.[lang]?.question)missing.push(`${lang}.question`);if(!q.content?.[lang]?.explanation)missing.push(`${lang}.explanation`);if(!Array.isArray(q.content?.[lang]?.choices)||q.content[lang].choices.some(v=>!String(v||'').trim()))missing.push(`${lang}.choices`);}if(!q.source?.reference)missing.push('source.reference');if(missing.length)rows.push({id:q.id,missing});}return rows;}

async function runQa(){dispatchEvent(new CustomEvent('alp:loading',{detail:{loading:true,message:'최종 QA 검사를 실행하는 중입니다.'}}));try{
  const [bank,media,concept,sw]=await Promise.all([fetchJson('data/questions.json'),fetchJson('data/media-assets.json'),fetchJson('data/concepts/faa-airspace.json'),fetchText('sw.js')]);
  const concepts=concept.subconcepts||concept.concepts||[];
  const shape=validateQuestionBankShape(bank);
  const relationships=inspectRelationships({questions:bank.questions||[],media:media.assets||[],concepts});
  const quality=questionQuality(bank);
  const pageTexts=await Promise.all(ENTRY_PAGES.map(async page=>({page,text:await fetchText(page)})));
  const internal=[...new Set(pageTexts.flatMap(({text})=>extractInternalPaths(text)))];
  const linkChecks=await Promise.all(internal.map(checkPath));
  const swPaths=extractServiceWorkerPaths(sw);
  const cacheChecks=await Promise.all(swPaths.map(checkPath));
  const failures=[...(!shape.valid?shape.issues:[]),...relationships.errors,...quality.map(row=>`${row.id}: ${row.missing.join(', ')}`),...linkChecks.filter(row=>!row.ok).map(row=>`Broken link: ${row.path}`),...cacheChecks.filter(row=>!row.ok).map(row=>`Missing cache asset: ${row.path}`)];
  const warnings=[...relationships.warnings];
  const totalChecks=Math.max(1,6+quality.length+linkChecks.length+cacheChecks.length);const score=Math.max(0,Math.round(((totalChecks-failures.length-(warnings.length*.25))/totalChecks)*100));
  lastReport={version:'0.40.0-rc',generatedAt:new Date().toISOString(),healthScore:score,counts:{questions:bank.questions?.length||0,media:media.assets?.length||0,concepts:concepts.length,internalLinks:internal.length,cachePaths:swPaths.length},failures,warnings,relationshipSummary:relationships.summary||null};
  render(lastReport);dispatchEvent(new CustomEvent('alp:toast',{detail:{message:'최종 QA 검사를 완료했습니다.',tone:failures.length?'warning':'success'}}));
 }catch(error){dispatchEvent(new CustomEvent('alp:toast',{detail:{message:error.message,tone:'error'}}));throw error;}finally{dispatchEvent(new CustomEvent('alp:loading',{detail:{loading:false}}));}}

function render(report){$('healthScore').textContent=`${report.healthScore}`;$('healthState').textContent=report.failures.length?'수정 필요':'RC 준비 완료';$('qaMetrics').innerHTML=Object.entries(report.counts).map(([key,value])=>`<article><span>${esc(key)}</span><strong>${value}</strong></article>`).join('');$('qaFailures').innerHTML=report.failures.length?report.failures.map(item=>`<li>${esc(item)}</li>`).join(''):'<li class="pass">차단 오류가 없습니다.</li>';$('qaWarnings').innerHTML=report.warnings.length?report.warnings.map(item=>`<li>${esc(item)}</li>`).join(''):'<li class="pass">경고가 없습니다.</li>';}
function exportReport(){if(!lastReport)return;const blob=new Blob([JSON.stringify(lastReport,null,2)],{type:'application/json'});const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='release-report.json';link.click();URL.revokeObjectURL(link.href);}
document.addEventListener('DOMContentLoaded',()=>{$('runQa').addEventListener('click',runQa);$('exportQa').addEventListener('click',exportReport);runQa();});
