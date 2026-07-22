import { stageImport, restageRows, updateStagedQuestion, generateTemporaryId, importSummary, mergeStagedQuestions, createBankSnapshot, appendSnapshot, createImportReport } from './import-preview-engine.js';
import { validateImportContract, createImportContractReport } from './import-contract.js';

const EDITOR_KEY='alp-v0.3-editor-bank';
const SNAPSHOTS_KEY='alp-v0.13-bank-snapshots';
const STAGING_KEY='alp-v0.12-import-staging';
const $=id=>document.getElementById(id);
const escapeHtml=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
let bank, rows=[], snapshots=[], lastReport=null, lastContractPayload=null;

async function init(){
  bank=JSON.parse(localStorage.getItem(EDITOR_KEY)||'null')||await fetch('data/questions.json').then(r=>{if(!r.ok)throw new Error('문제은행을 불러올 수 없습니다.');return r.json();});
  assertShape(bank); snapshots=readJson(SNAPSHOTS_KEY,[]); bind(); restoreStaging(); populateEditSubjects(); render(); registerServiceWorker();
}

function bind(){
  $('importPreviewInput').addEventListener('change',loadImportFile); $('importClassFilter').addEventListener('change',renderList); $('importSearch').addEventListener('input',renderList);
  $('selectVisibleImports').addEventListener('change',event=>{visibleRows().forEach(row=>{if(!row.errors.length&&row.classification!=='duplicate')row.selected=event.target.checked;});persistStaging();render();});
  $('selectImportable').addEventListener('click',()=>{rows.forEach(row=>row.selected=!row.errors.length&&row.classification!=='duplicate');persistStaging();render();});
  $('mergeSelected').addEventListener('click',mergeSelected); $('downloadReport').addEventListener('click',downloadReport);
  $('closeStageDialog').addEventListener('click',()=>$('stageEditDialog').close()); $('stageSubject').addEventListener('change',populateEditChapters); $('generateStageId').addEventListener('click',()=>{$('stageId').value=generateTemporaryId(bank,rows);});
  $('stageEditForm').addEventListener('submit',saveStageEdit);
}

async function loadImportFile(event){
  const file=event.target.files?.[0]; if(!file)return;
  try{
    const data=JSON.parse(await file.text());
    const contract=validateImportContract(data);
    lastContractPayload=data;
    if(!contract.valid) throw new Error(contract.errors.slice(0,3).join(' / '));
    rows=stageImport(bank,contract.normalized.questions);
    lastReport=createImportContractReport(data,rows);
    persistStaging();render();
    const warningText=contract.warnings.length?` · 계약 경고 ${contract.warnings.length}건`:'';
    toast(`${rows.length}개 문제를 스테이징했습니다${warningText}.`);
  }catch(error){
    console.error(error);
    toast(`가져오기 실패: ${error.message||'ALP Import 계약을 확인하세요.'}`);
  }finally{event.target.value='';}
}

function visibleRows(){const c=$('importClassFilter').value,q=$('importSearch').value.trim().toLowerCase();return rows.filter(row=>(c==='all'||row.classification===c)&&(!q||`${row.question?.id||''} ${row.question?.content?.ko?.question||''} ${row.question?.content?.en?.question||''}`.toLowerCase().includes(q)));}
function render(){const s=importSummary(rows);$('importTotal').textContent=s.total;$('importNew').textContent=s.new;$('importReview').textContent=s.review;$('importDuplicate').textContent=s.duplicate;$('importError').textContent=s.error;$('importSelected').textContent=s.selected;renderList();renderSnapshots();}

function renderList(){
  const visible=visibleRows(),selectable=visible.filter(row=>!row.errors.length&&row.classification!=='duplicate');$('importVisibleCount').textContent=`${visible.length}개 표시`;$('selectVisibleImports').checked=selectable.length>0&&selectable.every(row=>row.selected);$('selectVisibleImports').indeterminate=selectable.some(row=>row.selected)&&!selectable.every(row=>row.selected);
  $('importPreviewList').innerHTML=visible.length?visible.map(row=>{const q=row.question||{},title=q.content?.ko?.question||q.content?.en?.question||'질문 없음',disabled=row.errors.length||row.classification==='duplicate';return `<article class="import-row class-${escapeHtml(row.classification)}"><input type="checkbox" data-stage-key="${escapeHtml(row.key)}" ${row.selected?'checked':''} ${disabled?'disabled':''}/><div class="import-row-main"><strong>${escapeHtml(q.id||`행 ${row.index+1}`)}</strong><span>${escapeHtml(title)}</span><small>${escapeHtml(q.subjectId||'-')} · ${escapeHtml(q.chapterId||'-')} · ${'★'.repeat(Number(q.difficulty||0))}</small><div class="import-row-notes">${row.errors.map(e=>`<em>오류 · ${escapeHtml(e)}</em>`).join('')}${row.warnings.map(w=>`<i>검토 · ${escapeHtml(w)}</i>`).join('')}${row.duplicateIds.length?`<i>기존 중복: ${row.duplicateIds.map(escapeHtml).join(', ')}</i>`:''}</div></div><div class="import-row-meta"><span class="import-badge ${escapeHtml(row.classification)}">${label(row.classification)}</span><button class="btn btn-secondary compact" data-edit-key="${escapeHtml(row.key)}" type="button">수정·비교</button></div></article>`;}).join(''):'<div class="empty-state">조건에 맞는 스테이징 항목이 없습니다.</div>';
  document.querySelectorAll('[data-stage-key]').forEach(input=>input.addEventListener('change',()=>{const row=rows.find(item=>item.key===input.dataset.stageKey);if(row)row.selected=input.checked;persistStaging();render();}));
  document.querySelectorAll('[data-edit-key]').forEach(button=>button.addEventListener('click',()=>openStageEdit(button.dataset.editKey)));
}

function populateEditSubjects(){ $('stageSubject').innerHTML=bank.subjects.map(s=>`<option value="${escapeHtml(s.id)}">${escapeHtml(s.id)} · ${escapeHtml(s.name?.ko||s.name?.en||'')}</option>`).join(''); populateEditChapters(); }
function populateEditChapters(){const subject=$('stageSubject').value,current=$('stageChapter').value,chapters=bank.chapters.filter(c=>c.subjectId===subject);$('stageChapter').innerHTML=chapters.map(c=>`<option value="${escapeHtml(c.id)}">${escapeHtml(c.id)} · ${escapeHtml(c.name?.ko||c.name?.en||'')}</option>`).join('');$('stageChapter').value=chapters.some(c=>c.id===current)?current:(chapters[0]?.id||'');}
function openStageEdit(key){const row=rows.find(item=>item.key===key);if(!row)return;const q=row.question||{};$('stageKey').value=key;$('stageId').value=q.id||'';$('stageSubject').value=q.subjectId||bank.subjects[0]?.id||'';populateEditChapters();$('stageChapter').value=q.chapterId||$('stageChapter').value;$('stageDifficulty').value=String(q.difficulty||2);$('stageKoQuestion').value=q.content?.ko?.question||'';$('stageEnQuestion').value=q.content?.en?.question||'';renderDuplicateComparison(row);$('stageEditDialog').showModal();}
function renderDuplicateComparison(row){const matches=row.duplicateIds.map(id=>bank.questions.find(q=>q.id===id)).filter(Boolean);$('duplicateComparison').innerHTML=matches.length?`<h3>기존 문제 비교</h3>${matches.map(q=>`<article><strong>${escapeHtml(q.id)}</strong><p>${escapeHtml(q.content?.ko?.question||q.content?.en?.question||'')}</p></article>`).join('')}`:'<p class="muted">직접 일치하는 기존 문제는 없습니다.</p>';}
function saveStageEdit(event){event.preventDefault();const key=$('stageKey').value,row=rows.find(item=>item.key===key);if(!row)return;const q=JSON.parse(JSON.stringify(row.question));q.id=$('stageId').value.trim();q.subjectId=$('stageSubject').value;q.chapterId=$('stageChapter').value;q.difficulty=Number($('stageDifficulty').value);q.content=q.content||{};q.content.ko={...(q.content.ko||{}),question:$('stageKoQuestion').value.trim()};q.content.en={...(q.content.en||{}),question:$('stageEnQuestion').value.trim()};rows=updateStagedQuestion(bank,rows,key,q);persistStaging();$('stageEditDialog').close();render();toast('스테이징 문제를 다시 검증했습니다.');}

function mergeSelected(){const s=importSummary(rows);if(!s.selected)return toast('병합할 문제를 선택하세요.');if(!confirm(`선택한 ${s.selected}개 문제를 문제은행에 병합할까요?`))return;const snapshot=createBankSnapshot(bank,new Date().toISOString(),`${s.selected}개 문제 병합 전`);snapshots=appendSnapshot(snapshots,snapshot);localStorage.setItem(SNAPSHOTS_KEY,JSON.stringify(snapshots));const result=mergeStagedQuestions(bank,rows,{status:$('mergeStatus').value});lastReport={...createImportReport({rows,mergeResult:result}),contract:lastContractPayload?createImportContractReport(lastContractPayload,rows):null};bank=result.bank;localStorage.setItem(EDITOR_KEY,JSON.stringify(bank));rows=rows.filter(row=>!(row.selected&&!row.errors.length&&row.classification!=='duplicate'));rows=restageRows(bank,rows);persistStaging();render();toast(`${result.added}개 문제를 병합했습니다.`);}
function renderSnapshots(){$('snapshotList').innerHTML=snapshots.length?snapshots.map((s,i)=>`<button class="snapshot-item" data-snapshot-index="${i}" type="button"><strong>${escapeHtml(s.label||'Import merge')}</strong><small>${new Date(s.createdAt).toLocaleString('ko-KR')} · ${s.bank.questions.length}문제</small></button>`).join(''):'<div class="empty-state">저장된 스냅샷이 없습니다.</div>';document.querySelectorAll('[data-snapshot-index]').forEach(button=>button.addEventListener('click',()=>restoreSnapshot(Number(button.dataset.snapshotIndex))));}
function restoreSnapshot(index){const snapshot=snapshots[index];if(!snapshot?.bank)return;if(!confirm(`${snapshot.label||'선택한 스냅샷'} 상태로 되돌릴까요?`))return;assertShape(snapshot.bank);bank=JSON.parse(JSON.stringify(snapshot.bank));localStorage.setItem(EDITOR_KEY,JSON.stringify(bank));rows=restageRows(bank,rows);persistStaging();render();toast('선택한 문제은행 스냅샷을 복원했습니다.');}
function downloadReport(){const report=lastReport||(lastContractPayload?createImportContractReport(lastContractPayload,rows):createImportReport({rows}));downloadJson(report,`alp-import-report-${new Date().toISOString().slice(0,10)}.json`);}
function downloadJson(value,name){const blob=new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
function persistStaging(){localStorage.setItem(STAGING_KEY,JSON.stringify(rows));}function restoreStaging(){const saved=readJson(STAGING_KEY,[]);if(Array.isArray(saved))rows=restageRows(bank,saved);}function readJson(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}}
function label(v){return({new:'신규',review:'검토',duplicate:'중복',error:'오류'})[v]||v;}function assertShape(v){if(!v||!Array.isArray(v.questions)||!Array.isArray(v.subjects)||!Array.isArray(v.chapters))throw new Error('올바른 ALP 문제은행 형식이 아닙니다.');}
function toast(message){window.dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone:'info'}}));const legacy=$('toast');if(legacy){legacy.textContent=message;legacy.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>legacy.classList.remove('show'),2400);}}function registerServiceWorker(){if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(console.error);}
document.addEventListener('DOMContentLoaded',()=>init().catch(error=>toast(error.message)));
