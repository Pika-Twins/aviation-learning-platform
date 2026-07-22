import { buildReviewRows, bulkTransitionReview, readReviewStore, summarizeReview, transitionReview, writeReviewStore } from './review-workflow-engine.js';
import { compareQuestionBanks, readSnapshots, saveSnapshot, summarizeComparison } from './version-compare-engine.js';

const EDITOR_KEY='alp-v0.3-editor-bank';
const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
let bank=null;let baseline=null;let store={};let rows=[];let selectedId=null;let selectedIds=new Set();

async function loadBank(){
  const response=await fetch('data/questions.json');
  if(!response.ok) throw new Error('문제은행을 불러올 수 없습니다.');
  baseline=await response.json();
  const local=localStorage.getItem(EDITOR_KEY);
  return local?JSON.parse(local):JSON.parse(JSON.stringify(baseline));
}

function filteredRows(){
  const query=$('reviewSearch').value.trim().toLowerCase();
  const state=$('reviewState').value;
  const readiness=$('reviewReadiness').value;
  return rows.filter(row=>{
    const text=`${row.id} ${row.question.content?.ko?.question||''} ${row.question.content?.en?.question||''} ${(row.question.tags||[]).join(' ')}`.toLowerCase();
    return (!query||text.includes(query))&&(state==='all'||row.review.state===state)&&(readiness==='all'||(readiness==='ready'?row.ready:!row.ready));
  });
}

function renderSummary(){
  const summary=summarizeReview(rows);
  const items=[['전체',summary.total],['Ready',`${summary.readyRate}%`],['Draft',summary.draft],['In review',summary['in-review']],['Changes',summary['changes-requested']],['Approved',`${summary.approvalRate}%`]];
  $('reviewSummary').innerHTML=items.map(([label,value])=>`<article class="review-metric"><span>${esc(label)}</span><strong>${esc(value)}</strong></article>`).join('');
}

function renderQueue(){
  const list=filteredRows();
  $('reviewCount').textContent=`${list.length}개 문제`;
  $('bulkSelectionCount').textContent=`${selectedIds.size}개 선택`;
  if(list.length&&!list.some(row=>row.id===selectedId)) selectedId=list[0].id;
  $('reviewQueue').innerHTML=list.map(row=>`<div class="review-queue-row ${row.id===selectedId?'active':''}"><label class="review-select"><input type="checkbox" data-select-id="${esc(row.id)}" ${selectedIds.has(row.id)?'checked':''} aria-label="${esc(row.id)} 선택" /></label><button type="button" data-open-id="${esc(row.id)}"><strong>${esc(row.id)}</strong><small>${esc((row.question.content?.ko?.question||'').slice(0,62))}</small><span class="review-state">${esc(row.review.state)} · ${row.completeness}%</span></button></div>`).join('')||'<p class="muted">조건에 맞는 문제가 없습니다.</p>';
  document.querySelectorAll('[data-open-id]').forEach(button=>button.addEventListener('click',()=>{selectedId=button.dataset.openId;render();}));
  document.querySelectorAll('[data-select-id]').forEach(input=>input.addEventListener('change',()=>{input.checked?selectedIds.add(input.dataset.selectId):selectedIds.delete(input.dataset.selectId);renderQueue();}));
}

function renderDetail(){
  const row=rows.find(item=>item.id===selectedId);
  if(!row){$('reviewDetail').innerHTML='<p class="muted">검수할 문제를 선택하세요.</p>';return;}
  const q=row.question;
  $('reviewDetail').innerHTML=`<div class="review-detail-head"><p class="eyebrow dark">${esc(q.subjectId)} · ${esc(q.chapterId)}</p><h2>${esc(q.id)}</h2><p>${esc(q.content?.ko?.question||'')}</p></div><section><h3>콘텐츠 완성도 ${row.completeness}%</h3><div class="completeness-track"><span style="width:${row.completeness}%"></span></div><p class="muted">학습목표, 한영 문제·보기·해설, 정답, 태그를 기준으로 계산합니다.</p></section><div class="review-detail-grid"><section><h3>검수 처리</h3><label>검수자<input id="reviewerName" value="${esc(row.review.reviewer)}" placeholder="Reviewer" /></label><label>메모<textarea id="reviewNote" rows="5" placeholder="수정 요청 또는 승인 의견">${esc(row.review.note)}</textarea></label><div class="review-actions"><button class="btn btn-secondary" data-state="in-review" type="button">검수 시작</button><button class="btn btn-danger" data-state="changes-requested" type="button">수정 요청</button><button class="btn btn-primary" data-state="approved" type="button" ${row.ready?'':'disabled'}>승인</button><button class="btn btn-secondary" data-state="draft" type="button">Draft로 복귀</button></div>${row.ready?'':'<p class="muted">완성도 100%인 문제만 승인할 수 있습니다.</p>'}</section><section><h3>최근 검수 이력</h3><div class="review-history">${row.review.history.map(item=>`<article><strong>${esc(item.from)} → ${esc(item.to)}</strong><p>${esc(item.note||'메모 없음')}</p><small>${esc(item.reviewer||'Unknown')} · ${esc(new Date(item.at).toLocaleString('ko-KR'))}</small></article>`).join('')||'<p class="muted">검수 이력이 없습니다.</p>'}</div></section></div><section><h3>편집 바로가기</h3><a class="btn btn-secondary" href="admin.html?question=${encodeURIComponent(q.id)}">Question Editor에서 열기</a></section>`;
  document.querySelectorAll('[data-state]').forEach(button=>button.addEventListener('click',()=>applyTransition(button.dataset.state)));
}

function syncQuestionStatus(ids,state){
  if(state!=='approved'&&state!=='changes-requested')return;
  ids.forEach(id=>{const target=bank.questions.find(question=>question.id===id);if(target)target.status=state==='approved'?'active':'draft';});
  localStorage.setItem(EDITOR_KEY,JSON.stringify(bank));
}

function applyTransition(state){
  const row=rows.find(item=>item.id===selectedId);if(!row)return;
  if(state==='approved'&&!row.ready){toast('완성도 100%인 문제만 승인할 수 있습니다.');return;}
  store=transitionReview(store,row.id,state,{reviewer:$('reviewerName').value,note:$('reviewNote').value});
  writeReviewStore(store);syncQuestionStatus([row.id],state);refreshRows();toast('검수 상태를 저장했습니다.');
}

function applyBulk(){
  const ids=[...selectedIds];if(!ids.length){toast('일괄 처리할 문제를 선택하세요.');return;}
  const state=$('bulkState').value;
  if(state==='approved'){
    const incomplete=rows.filter(row=>selectedIds.has(row.id)&&!row.ready);
    if(incomplete.length){toast(`완성도 100%가 아닌 문제 ${incomplete.length}개를 승인할 수 없습니다.`);return;}
  }
  store=bulkTransitionReview(store,ids,state,{reviewer:$('bulkReviewer').value,note:$('bulkNote').value});
  writeReviewStore(store);syncQuestionStatus(ids,state);selectedIds.clear();refreshRows();toast(`${ids.length}개 문제의 검수 상태를 변경했습니다.`);
}

function refreshRows(){rows=buildReviewRows(bank.questions,store);render();}
function render(){renderSummary();renderQueue();renderDetail();}

function snapshotOptions(){
  const snapshots=readSnapshots();
  const options=[{id:'repository',label:'저장소 기본 문제은행',questions:baseline.questions||[]},...snapshots];
  $('compareSnapshot').innerHTML=options.map(item=>`<option value="${esc(item.id)}">${esc(item.label)}</option>`).join('');
  return options;
}

function renderCompare(){
  const options=snapshotOptions();
  const selected=options.find(item=>item.id===$('compareSnapshot').value)||options[0];
  const type=$('compareType').value;
  const comparison=compareQuestionBanks(selected.questions||[],bank.questions||[]);
  const summary=summarizeComparison(comparison);
  $('compareSummary').innerHTML=[['추가',summary.added],['수정',summary.modified],['삭제',summary.removed],['변경 없음',summary.unchanged]].map(([label,value])=>`<article><span>${label}</span><strong>${value}</strong></article>`).join('');
  const filtered=comparison.filter(row=>type==='all'||row.type===type);
  $('compareList').innerHTML=filtered.map(row=>`<article class="compare-item compare-${row.type}"><div><span class="compare-badge">${esc(row.type)}</span><strong>${esc(row.id)}</strong></div>${row.fields.length?`<p>변경 필드: ${row.fields.map(esc).join(', ')}</p>`:''}<details><summary>내용 비교</summary><div class="compare-columns"><pre>${esc(JSON.stringify(row.before||{},null,2))}</pre><pre>${esc(JSON.stringify(row.after||{},null,2))}</pre></div></details></article>`).join('')||'<p class="muted">표시할 변경 사항이 없습니다.</p>';
}

function bind(){
  ['reviewSearch','reviewState','reviewReadiness'].forEach(id=>$(id).addEventListener(id==='reviewSearch'?'input':'change',render));
  $('selectVisible').addEventListener('click',()=>{filteredRows().forEach(row=>selectedIds.add(row.id));renderQueue();});
  $('clearSelection').addEventListener('click',()=>{selectedIds.clear();renderQueue();});
  $('bulkApply').addEventListener('click',applyBulk);
  $('saveSnapshot').addEventListener('click',()=>{const label=prompt('현재 버전 이름을 입력하세요.','검수 스냅샷');if(label===null)return;saveSnapshot(bank,{label});toast('현재 문제은행 버전을 저장했습니다.');});
  $('openCompare').addEventListener('click',()=>{$('compareDialog').showModal();snapshotOptions();renderCompare();});
  $('closeCompare').addEventListener('click',()=>$('compareDialog').close());
  $('compareSnapshot').addEventListener('change',renderCompare);
  $('compareType').addEventListener('change',renderCompare);
}

function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2200);}
async function init(){bank=await loadBank();store=readReviewStore();rows=buildReviewRows(bank.questions||[],store);selectedId=new URLSearchParams(location.search).get('question')||rows[0]?.id||null;bind();render();}
document.addEventListener('DOMContentLoaded',()=>init().catch(error=>toast(error.message)));
