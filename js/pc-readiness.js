import {PC_MANUAL_CHECKS,readManualAcceptance,runPcReadinessChecks,summarizeReadiness,writeManualAcceptance} from './pc-readiness-engine.js';

const runButton=document.getElementById('runChecks');
const exportButton=document.getElementById('exportReport');
const checkList=document.getElementById('checkList');
const manualList=document.getElementById('manualChecklist');
const toastNode=document.getElementById('toast');
let currentReport=null;

const statusLabels={passed:'통과',warning:'경고',failed:'실패'};
const statusIcons={passed:'✓',warning:'!',failed:'×'};
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
function toast(message){toastNode.textContent=message;toastNode.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>toastNode.classList.remove('show'),2400);}
function publishReport(){globalThis.__ALP_PC_READINESS_REPORT__=currentReport;}

function downloadJson(value,fileName){
  const blob=new Blob([`${JSON.stringify(value,null,2)}\n`],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download=fileName;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),500);
}

function renderManual(){
  const manual=readManualAcceptance(localStorage),complete=PC_MANUAL_CHECKS.filter(item=>manual.items[item.id]).length;
  manualList.innerHTML=PC_MANUAL_CHECKS.map(item=>`<label class="manual-item"><input type="checkbox" data-manual-id="${item.id}" ${manual.items[item.id]?'checked':''}/><span><strong>${escapeHtml(item.label)}</strong><small>${manual.items[item.id]?'확인 완료':'Windows PC에서 확인 후 체크하세요.'}</small></span></label>`).join('');
  document.getElementById('manualStatus').textContent=`${complete} / ${PC_MANUAL_CHECKS.length} 완료`;
  for(const input of manualList.querySelectorAll('[data-manual-id]'))input.addEventListener('change',()=>{
    const value={items:{}};for(const node of manualList.querySelectorAll('[data-manual-id]'))value.items[node.dataset.manualId]=node.checked;
    const saved=writeManualAcceptance(localStorage,value);renderManual();
    if(currentReport){currentReport.manual=saved;currentReport.summary=summarizeReadiness(currentReport.checks,saved);renderSummary(currentReport);publishReport();}
  });
}

function renderSummary(report){
  const badge=document.getElementById('overallBadge'),title=document.getElementById('overallTitle'),detail=document.getElementById('overallDetail'),summary=report.summary;
  badge.className='status-badge';
  if(!summary.technicalReady){badge.classList.add('failed');badge.textContent='점검 필요';title.textContent='차단 오류를 해결해야 합니다';detail.textContent=`${summary.counts.blockingFailed}개 필수 항목이 실패했습니다. 아래 상세 내용을 확인하세요.`;}
  else if(summary.manualComplete){badge.classList.add(summary.counts.warnings?'warning':'ready');badge.textContent='PC 승인 완료';title.textContent='Local Edition 일상사용 준비가 완료됐습니다';detail.textContent=summary.counts.warnings?'기술 점검은 통과했고 비차단 확인사항이 남아 있습니다.':'기술 점검과 Windows 수동 확인이 모두 완료됐습니다.';}
  else{badge.classList.add(summary.counts.warnings?'warning':'ready');badge.textContent='기술 준비 완료';title.textContent='자동 기술 점검을 통과했습니다';detail.textContent='Windows 수동 확인 3개를 완료하면 최종 승인 보고서가 완성됩니다.';}
  document.getElementById('passedCount').textContent=summary.counts.passed;
  document.getElementById('warningCount').textContent=summary.counts.warnings;
  document.getElementById('failedCount').textContent=summary.counts.failed;
}

function renderChecks(report){
  checkList.innerHTML=report.checks.map(check=>`<article class="check-item ${check.status}" data-check-id="${escapeHtml(check.id)}"><span class="check-icon" aria-hidden="true">${statusIcons[check.status]}</span><div class="check-copy"><strong>${escapeHtml(check.label)}</strong><p>${escapeHtml(check.detail)}</p></div><small>${statusLabels[check.status]}${check.blocking?' · 필수':''}</small></article>`).join('');
  document.getElementById('lastRun').textContent=new Date(report.generatedAt).toLocaleString('ko-KR');
}

async function runChecks(){
  runButton.disabled=true;exportButton.disabled=true;runButton.textContent='점검 중…';checkList.innerHTML='<p class="empty">로컬 서버, 저장소, 문제은행, 백업과 오프라인 캐시를 확인하고 있습니다.</p>';
  try{
    currentReport=await runPcReadinessChecks();renderSummary(currentReport);renderChecks(currentReport);renderManual();publishReport();exportButton.disabled=false;
    toast(currentReport.summary.technicalReady?'자동 기술 점검을 완료했습니다.':'해결이 필요한 필수 항목이 있습니다.');
  }catch(error){
    currentReport=null;publishReport();document.getElementById('overallBadge').className='status-badge failed';document.getElementById('overallBadge').textContent='실행 실패';document.getElementById('overallTitle').textContent='점검 엔진을 실행하지 못했습니다';document.getElementById('overallDetail').textContent=error.message;checkList.innerHTML=`<p class="empty">${escapeHtml(error.stack||error.message)}</p>`;toast(`점검 실패: ${error.message}`);
  }finally{runButton.disabled=false;runButton.textContent='점검 다시 실행';}
}

runButton.addEventListener('click',runChecks);
exportButton.addEventListener('click',()=>{
  if(!currentReport)return;
  currentReport.manual=readManualAcceptance(localStorage);currentReport.summary=summarizeReadiness(currentReport.checks,currentReport.manual);currentReport.exportedAt=new Date().toISOString();publishReport();
  downloadJson(currentReport,`alp-pc-acceptance-${new Date().toISOString().slice(0,10)}.json`);toast('PC 승인 보고서를 내보냈습니다.');
});

renderManual();runChecks();
