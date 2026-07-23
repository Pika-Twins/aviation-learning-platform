import { evaluateImportBatchQa } from './import-batch-qa.js';

const clone=value=>JSON.parse(JSON.stringify(value));
const text=value=>String(value??'').trim();

export function createDatasetSnapshot(bank={},metadata={}){
  const createdAt=metadata.createdAt||new Date().toISOString();
  return {
    type:'alp-dataset-snapshot',
    version:1,
    id:metadata.id||`snapshot-${createdAt}`,
    createdAt,
    reason:text(metadata.reason)||'batch-approval',
    batchId:text(metadata.batchId),
    label:text(metadata.label)||`Batch ${text(metadata.batchId)||'-'} approval`,
    bank:clone(bank)
  };
}

export function approveImportBatch({bank={},history=[],reviewStore={},batchId='',approver='',note='',approvedAt=new Date().toISOString()}={}){
  const id=text(batchId);
  if(!id)throw new Error('batchId is required.');
  const safeBank=clone(bank);
  const questions=Array.isArray(safeBank.questions)?safeBank.questions:[];
  const qa=evaluateImportBatchQa({batchId:id,questions,reviewStore});
  if(!qa.eligible){
    const error=new Error(`Batch approval blocked: ${qa.blockers.join(', ')}`);
    error.code='BATCH_QA_BLOCKED';
    error.qa=qa;
    throw error;
  }
  const snapshot=createDatasetSnapshot(safeBank,{batchId:id,createdAt:approvedAt,reason:'batch-approval'});
  let activated=0;
  safeBank.questions=questions.map(question=>{
    const questionBatch=text(question?.source?.importBatchId||question?.source?.batchId);
    if(questionBatch!==id)return question;
    activated+=1;
    return {
      ...question,
      status:'active',
      revision:{...(question.revision||{}),updatedAt:approvedAt},
      source:{...(question.source||{}),approvalStatus:'approved',approvedAt,approvedBy:text(approver)}
    };
  });
  safeBank.dataset={...(safeBank.dataset||{}),updatedAt:approvedAt};
  const safeHistory=Array.isArray(history)?clone(history):[];
  const index=safeHistory.findIndex(record=>record?.id===id);
  const current=index>=0?safeHistory[index]:{id,manifest:{batchId:id}};
  const approvalEvent={type:'approved',at:approvedAt,approver:text(approver),note:text(note),activated};
  const updated={
    ...current,
    status:'approved',
    updatedAt:approvedAt,
    approvedAt,
    approvedBy:text(approver),
    approvalNote:text(note),
    approvalHistory:[approvalEvent,...(Array.isArray(current.approvalHistory)?current.approvalHistory:[])].slice(0,50),
    reviewProgress:{...(current.reviewProgress||{}),total:qa.total,approved:qa.total,approvalRate:100,progress:100}
  };
  if(index>=0)safeHistory[index]=updated;else safeHistory.unshift(updated);
  return {bank:safeBank,history:safeHistory,snapshot,approval:approvalEvent,qa};
}

export function appendDatasetSnapshot(snapshots=[],snapshot,{limit=20}={}){
  const safe=Array.isArray(snapshots)?snapshots:[];
  if(!snapshot)return clone(safe);
  return [clone(snapshot),...safe.filter(item=>item?.id!==snapshot.id)].slice(0,Math.max(1,limit));
}
