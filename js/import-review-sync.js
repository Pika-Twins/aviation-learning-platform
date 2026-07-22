import { attachReviewProgressToHistory } from './import-review-progress.js';

const EDITOR_KEY='alp-v0.3-editor-bank';
const STAGING_KEY='alp-v0.12-import-staging';
const MANIFEST_KEY='alp-v0.40-import-manifest';
const BATCH_HISTORY_KEY='alp-v0.40-import-batch-history';
const REVIEW_KEY='alp-content-review-v1';
const REPLAY_KEY='alp-import-merge-replay';

function readJson(key,fallback){
  try{return JSON.parse(localStorage.getItem(key)||'null')??fallback;}catch{return fallback;}
}

function tagStagingWithManifestBatch(){
  const manifest=readJson(MANIFEST_KEY,{});
  const batchId=String(manifest?.batchId||'').trim();
  const rows=readJson(STAGING_KEY,[]);
  if(!batchId||!Array.isArray(rows)||!rows.length)return false;
  let changed=false;
  const tagged=rows.map(row=>{
    const question=row?.question;
    if(!question||question.source?.importBatchId===batchId)return row;
    changed=true;
    return {...row,question:{...question,source:{...(question.source||{}),importBatchId:batchId}}};
  });
  if(changed)localStorage.setItem(STAGING_KEY,JSON.stringify(tagged));
  return changed;
}

function synchronizeBatchHistory(){
  const history=readJson(BATCH_HISTORY_KEY,[]);
  const bank=readJson(EDITOR_KEY,{questions:[]});
  const reviewStore=readJson(REVIEW_KEY,{});
  if(!Array.isArray(history)||!history.length)return;
  const next=attachReviewProgressToHistory(history,bank?.questions||[],reviewStore);
  if(JSON.stringify(next)!==JSON.stringify(history)){
    localStorage.setItem(BATCH_HISTORY_KEY,JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('alp:batch-history-synced',{detail:{history:next}}));
  }
  renderProgress(next);
}

function renderProgress(history){
  const byId=new Map(history.map(record=>[record.id,record]));
  document.querySelectorAll('[data-batch-restore]').forEach(button=>{
    const card=button.closest('.batch-record');
    const record=byId.get(button.dataset.batchRestore);
    if(!card||!record?.reviewProgress)return;
    let progress=card.querySelector('.batch-review-progress');
    if(!progress){progress=document.createElement('div');progress.className='batch-review-progress';card.querySelector('.batch-record-main')?.append(progress);}
    const value=record.reviewProgress.progress||0;
    const markup=`<span>검수 ${value}% · 승인 ${record.reviewProgress.approvalRate||0}%</span><progress max="100" value="${value}"></progress><a class="btn btn-secondary compact" href="review.html?batch=${encodeURIComponent(record.id)}">검수 대기열</a>`;
    if(progress.innerHTML!==markup)progress.innerHTML=markup;
  });
}

function replayMergeWhenReady(attempt=0){
  const total=Number(document.getElementById('importTotal')?.textContent||0);
  const button=document.getElementById('mergeSelected');
  if(button&&total>0){sessionStorage.setItem(REPLAY_KEY,'ready');button.click();return;}
  if(attempt<20)setTimeout(()=>replayMergeWhenReady(attempt+1),150);
  else sessionStorage.removeItem(REPLAY_KEY);
}

function installMergeGuard(){
  document.addEventListener('click',event=>{
    const button=event.target.closest('#mergeSelected');
    if(!button)return;
    if(sessionStorage.getItem(REPLAY_KEY)==='ready'){
      sessionStorage.removeItem(REPLAY_KEY);
      return;
    }
    if(!tagStagingWithManifestBatch())return;
    event.preventDefault();
    event.stopImmediatePropagation();
    sessionStorage.setItem(REPLAY_KEY,'pending');
    location.reload();
  },true);
}

installMergeGuard();
window.addEventListener('storage',event=>{if([EDITOR_KEY,BATCH_HISTORY_KEY,REVIEW_KEY].includes(event.key))setTimeout(synchronizeBatchHistory,0);});
window.addEventListener('focus',()=>setTimeout(synchronizeBatchHistory,100));
document.addEventListener('DOMContentLoaded',()=>{
  setTimeout(synchronizeBatchHistory,500);
  if(sessionStorage.getItem(REPLAY_KEY)==='pending')replayMergeWhenReady();
});
