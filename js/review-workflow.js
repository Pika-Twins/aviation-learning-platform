import { buildReviewRows, readReviewStore, summarizeReview, transitionReview, writeReviewStore } from './review-workflow-engine.js';

const EDITOR_KEY='alp-v0.3-editor-bank';
const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
let bank=null;let store={};let rows=[];let selectedId=null;

async function loadBank(){
  const local=localStorage.getItem(EDITOR_KEY);
  if(local) return JSON.parse(local);
  const response=await fetch('data/questions.json');
  if(!response.ok) throw new Error('문제은행을 불러올 수 없습니다.');
  return response.json();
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
  if(list.length&&!list.some(row=>row.id===selectedId)) selectedId=list[0].id;
  $('reviewQueue').innerHTML=list.map(row=>`<button type="button" data-id="${esc(row.id)}" class="${row.id===selectedId?'active':''}"><strong>${esc(row.id)}</strong><small>${esc((row.question.content?.ko?.question||'').slice(0,62))}</small><span class="review-state">${esc(row.review.state)} · ${row.completeness}%</span></button>`).join('')||'<p class="muted">조건에 맞는 문제가 없습니다.</p>';
  document.querySelectorAll('[data-id]').forEach(button=>button.addEventListener('click',()=>{selectedId=button.dataset.id;render();}));
}

function renderDetail(){
  const row=rows.find(item=>item.id===selectedId);
  if(!row){$('reviewDetail').innerHTML='<p class="muted">검수할 문제를 선택하세요.</p>';return;}
  const q=row.question;
  $('reviewDetail').innerHTML=`<div class="review-detail-head"><p class="eyebrow dark">${esc(q.subjectId)} · ${esc(q.chapterId)}</p><h2>${esc(q.id)}</h2><p>${esc(q.content?.ko?.question||'')}</p></div><section><h3>콘텐츠 완성도 ${row.completeness}%</h3><div class="completeness-track"><span style="width:${row.completeness}%"></span></div><p class="muted">학습목표, 한영 문제·보기·해설, 정답, 태그를 기준으로 계산합니다.</p></section><div class="review-detail-grid"><section><h3>검수 처리</h3><label>검수자<input id="reviewerName" value="${esc(row.review.reviewer)}" placeholder="Reviewer" /></label><label>메모<textarea id="reviewNote" rows="5" placeholder="수정 요청 또는 승인 의견">${esc(row.review.note)}</textarea></label><div class="review-actions"><button class="btn btn-secondary" data-state="in-review" type="button">검수 시작</button><button class="btn btn-danger" data-state="changes-requested" type="button">수정 요청</button><button class="btn btn-primary" data-state="approved" type="button" ${row.ready?'':'disabled'}>승인</button><button class="btn btn-secondary" data-state="draft" type="button">Draft로 복귀</button></div>${row.ready?'':'<p class="muted">완성도 100%인 문제만 승인할 수 있습니다.</p>'}</section><section><h3>최근 검수 이력</h3><div class="review-history">${row.review.history.map(item=>`<article><strong>${esc(item.from)} → ${esc(item.to)}</strong><p>${esc(item.note||'메모 없음')}</p><small>${esc(item.reviewer||'Unknown')} · ${esc(new Date(item.at).toLocaleString('ko-KR'))}</small></article>`).join('')||'<p class="muted">검수 이력이 없습니다.</p>'}</div></section></div><section><h3>편집 바로가기</h3><a class="btn btn-secondary" href="admin.html?question=${encodeURIComponent(q.id)}">Question Editor에서 열기</a></section>`;
  document.querySelectorAll('[data-state]').forEach(button=>button.addEventListener('click',()=>applyTransition(button.dataset.state)));
}

function applyTransition(state){
  const row=rows.find(item=>item.id===selectedId);if(!row)return;
  if(state==='approved'&&!row.ready){toast('완성도 100%인 문제만 승인할 수 있습니다.');return;}
  store=transitionReview(store,row.id,state,{reviewer:$('reviewerName').value,note:$('reviewNote').value});
  writeReviewStore(store);
  if(state==='approved'||state==='changes-requested'){
    const target=bank.questions.find(question=>question.id===row.id);
    if(target) target.status=state==='approved'?'active':'draft';
    localStorage.setItem(EDITOR_KEY,JSON.stringify(bank));
  }
  rows=buildReviewRows(bank.questions,store);render();toast('검수 상태를 저장했습니다.');
}

function render(){renderSummary();renderQueue();renderDetail();}
function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2200);}
async function init(){bank=await loadBank();store=readReviewStore();rows=buildReviewRows(bank.questions||[],store);selectedId=new URLSearchParams(location.search).get('question')||rows[0]?.id||null;['reviewSearch','reviewState','reviewReadiness'].forEach(id=>$(id).addEventListener(id==='reviewSearch'?'input':'change',render));render();}
document.addEventListener('DOMContentLoaded',()=>init().catch(error=>toast(error.message)));
