import { attachReviewProgressToHistory } from './import-review-progress.js';

const clone=value=>JSON.parse(JSON.stringify(value));
const text=value=>String(value??'').trim();

export function tagStagedRowsWithBatch(rows=[],batchId=''){
  const target=text(batchId);
  if(!target||!Array.isArray(rows))return {rows:Array.isArray(rows)?clone(rows):[],changed:false};
  let changed=false;
  const tagged=rows.map(row=>{
    if(!row?.question)return clone(row);
    if(row.question.source?.importBatchId===target)return clone(row);
    changed=true;
    return {...clone(row),question:{...clone(row.question),source:{...(row.question.source||{}),importBatchId:target}}};
  });
  return {rows:tagged,changed};
}

export function synchronizeImportBatchHistory(history=[],questions=[],reviewStore={}){
  const next=attachReviewProgressToHistory(history,questions,reviewStore);
  return {history:next,changed:JSON.stringify(next)!==JSON.stringify(Array.isArray(history)?history:[])};
}

export function batchProgressView(record={}){
  const progress=record.reviewProgress||{};
  return {
    batchId:text(record.id),
    progress:Number(progress.progress)||0,
    approvalRate:Number(progress.approvalRate)||0,
    total:Number(progress.total)||0,
    approved:Number(progress.approved)||0,
    changesRequested:Number(progress['changes-requested'])||0,
    href:`review.html?batch=${encodeURIComponent(text(record.id))}`
  };
}
