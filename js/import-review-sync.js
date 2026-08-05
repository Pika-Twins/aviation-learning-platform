import { batchProgressView, synchronizeImportBatchHistory, tagStagedRowsWithBatch } from './import-review-sync-engine.js';
import { evaluateImportBatchQa, batchQaLinks } from './import-batch-qa.js';

const EDITOR_KEY='alp-v0.3-editor-bank';
const STAGING_KEY='alp-v0.12-import-staging';
const MANIFEST_KEY='alp-v0.40-import-manifest';
const BATCH_HISTORY_KEY='alp-v0.40-import-batch-history';
const REVIEW_KEY='alp-content-review-v1';
const REPLAY_KEY='alp-import-merge-replay';
const REPLAY_STATUS_KEY='alp-import-merge-replay-status';
const VALID_MERGE_STATUSES=new Set(['active','draft']);

function readJson(key,fallback){try{return JSON.parse(localStorage.getItem(key)||'null')??fallback;}catch{return fallback;}}
function esc(value){return String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');}

function tagStagingWithManifestBatch(){const manifest=readJson(MANIFEST_KEY,{});const result=tagStagedRowsWithBatch(readJson(STAGING_KEY,[]),manifest?.batchId);if(result.changed)localStorage.setItem(STAGING_KEY,JSON.stringify(result.rows));return result.changed;}

function synchronizeBatchHistory(){const history=readJson(BATCH_HISTORY_KEY,[]);const bank=readJson(EDITOR_KEY,{questions:[]});const reviewStore=readJson(REVIEW_KEY,{});if(!Array.isArray(history)||!history.length)return;const result=synchronizeImportBatchHistory(history,bank?.questions||[],reviewStore);if(result.changed){localStorage.setItem(BATCH_HISTORY_KEY,JSON.stringify(result.history));window.dispatchEvent(new CustomEvent('alp:batch-history-synced',{detail:{history:result.history}}));}renderProgress(result.history,bank?.questions||[],reviewStore);}

function renderProgress(history,questions=readJson(EDITOR_KEY,{questions:[]}).questions||[],reviewStore=readJson(REVIEW_KEY,{})){
  const byId=new Map(history.map(record=>[record.id,record]));
  document.querySelectorAll('[data-batch-restore]').forEach(button=>{
    const card=button.closest('.batch-record');const record=byId.get(button.dataset.batchRestore);if(!card||!record?.reviewProgress)return;
    const view=batchProgressView(record);const qa=evaluateImportBatchQa({batchId:record.id,questions,reviewStore});const links=batchQaLinks(qa);
    let progress=card.querySelector('.batch-review-progress');if(!progress){progress=document.createElement('div');progress.className='batch-review-progress';card.querySelector('.batch-record-main')?.append(progress);}
    const state=qa.eligible?'승인 가능':`승인 차단 · ${qa.blockers.join(' · ')}`;
    const actions=[`<a class="btn btn-secondary compact" href="${links.review}">검수 대기열</a>`,links.incomplete?`<a class="btn btn-secondary compact" href="${links.incomplete}">미완성 문제</a>`:'',links.changesRequested?`<a class="btn btn-secondary compact" href="${links.changesRequested}">수정 요청</a>`:''].join('');
    const markup=`<span>검수 ${view.progress}% · 승인 ${view.approvalRate}% (${view.approved}/${view.total})</span><progress max="100" value="${view.progress}"></progress><strong class="batch-qa-state ${qa.eligible?'ready':'blocked'}">${esc(state)}</strong><div class="batch-qa-actions">${actions}</div>`;
    if(progress.innerHTML!==markup)progress.innerHTML=markup;
  });
}

function restoreReplayStatus(){const select=document.getElementById('mergeStatus'),status=sessionStorage.getItem(REPLAY_STATUS_KEY);if(select&&VALID_MERGE_STATUSES.has(status)){select.value=status;select.dispatchEvent(new Event('change',{bubbles:true}));return status;}return null;}
function clearReplay(){sessionStorage.removeItem(REPLAY_KEY);sessionStorage.removeItem(REPLAY_STATUS_KEY);}
function replayMergeWhenReady(attempt=0){const total=Number(document.getElementById('importTotal')?.textContent||0);const button=document.getElementById('mergeSelected');if(button&&total>0){restoreReplayStatus();sessionStorage.setItem(REPLAY_KEY,'ready');button.click();return;}if(attempt<20)setTimeout(()=>replayMergeWhenReady(attempt+1),150);else clearReplay();}
function installMergeGuard(){document.addEventListener('click',event=>{const button=event.target.closest('#mergeSelected');if(!button)return;if(sessionStorage.getItem(REPLAY_KEY)==='ready'){sessionStorage.removeItem(REPLAY_KEY);sessionStorage.removeItem(REPLAY_STATUS_KEY);return;}if(!tagStagingWithManifestBatch())return;const status=document.getElementById('mergeStatus')?.value;if(VALID_MERGE_STATUSES.has(status))sessionStorage.setItem(REPLAY_STATUS_KEY,status);event.preventDefault();event.stopImmediatePropagation();sessionStorage.setItem(REPLAY_KEY,'pending');location.reload();},true);}

installMergeGuard();
window.addEventListener('storage',event=>{if([EDITOR_KEY,BATCH_HISTORY_KEY,REVIEW_KEY].includes(event.key))setTimeout(synchronizeBatchHistory,0);});
window.addEventListener('focus',()=>setTimeout(synchronizeBatchHistory,100));
window.addEventListener('alp:batch-history-synced',event=>renderProgress(event.detail?.history||[]));
document.addEventListener('DOMContentLoaded',()=>{setTimeout(synchronizeBatchHistory,500);if(sessionStorage.getItem(REPLAY_KEY)==='pending')replayMergeWhenReady();});