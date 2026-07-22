import { buildContentValidationReport, filterValidationRows } from './content-validation-engine.js';
import { readReviewStore } from './review-workflow-engine.js';

const EDITOR_KEY='alp-v0.3-editor-bank';
const MEDIA_KEY='alp-media-assets-editor-v1';
const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
let report=null;

async function loadJson(path){const response=await fetch(path);if(!response.ok)throw new Error(`${path} 로드 실패`);return response.json();}
async function init(){
  const baseBank=await loadJson('data/questions.json');
  const bank=JSON.parse(localStorage.getItem(EDITOR_KEY)||'null')||baseBank;
  const baseMedia=await loadJson('data/media-assets.json');
  const media=JSON.parse(localStorage.getItem(MEDIA_KEY)||'null')||baseMedia;
  report=buildContentValidationReport({questions:bank.questions||[],reviewStore:readReviewStore(),mediaAssets:media.assets||[]});
  ['validationSearch','validationTarget','validationIssue'].forEach(id=>$(id).addEventListener(id==='validationSearch'?'input':'change',render));
  $('exportValidationBtn').addEventListener('click',exportReport);
  render();
}
function renderMetrics(){const s=report.summary;const items=[['Questions',s.questions],['Question Ready',`${s.questionReadiness}%`],['Approved',`${s.approvalRate}%`],['Media',s.media],['Media Ready',`${s.mediaReadiness}%`],['Open Issues',s.issueCount]];$('validationMetrics').innerHTML=items.map(([label,value])=>`<article class="validation-metric"><span>${esc(label)}</span><strong>${esc(value)}</strong></article>`).join('');}
function render(){
  renderMetrics();
  const target=$('validationTarget').value;
  const rows=filterValidationRows(target==='media'?report.mediaRows:report.questionRows,{query:$('validationSearch').value,issue:$('validationIssue').value});
  $('validationTitle').textContent=target==='media'?'Media 품질 검사':'Question 품질 검사';
  $('validationCount').textContent=`${rows.length}개 항목`;
  $('validationRows').innerHTML=rows.map(row=>{const ready=row.missing.length===0;const href=target==='media'?`figure-editor.html?asset=${encodeURIComponent(row.id)}`:`admin.html?question=${encodeURIComponent(row.id)}`;return `<article class="validation-row"><div><strong>${esc(row.id)}</strong><small>${target==='media'?esc(row.status||'draft'):'Content item'}</small></div><div class="validation-score ${ready?'ready':''}">${row.score}%</div><div class="validation-issues">${ready?'<span class="validation-issue">Ready</span>':row.missing.map(item=>`<span class="validation-issue">${esc(item)}</span>`).join('')}</div><a href="${href}">수정</a></article>`;}).join('')||'<div class="empty-state">조건에 맞는 항목이 없습니다.</div>';
}
function exportReport(){const blob=new Blob([JSON.stringify({generatedAt:new Date().toISOString(),...report},null,2)],{type:'application/json'});const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`alp-content-validation-${new Date().toISOString().slice(0,10)}.json`;link.click();URL.revokeObjectURL(link.href);toast('검수 보고서를 내보냈습니다.');}
function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2200);}
document.addEventListener('DOMContentLoaded',()=>init().catch(error=>toast(error.message)));