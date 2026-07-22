const text=value=>String(value??'').trim();

export function questionBatchId(question){return text(question?.source?.importBatchId||question?.source?.batchId);}

export function summarizeBatchReview({questions=[],reviewStore={},batchId=''}={}){
  const target=text(batchId);
  const ids=questions.filter(question=>questionBatchId(question)===target).map(question=>question.id);
  const summary={batchId:target,total:ids.length,draft:0,'in-review':0,'changes-requested':0,approved:0,reviewed:0,progress:0,approvalRate:0,questionIds:ids};
  ids.forEach(id=>{const state=reviewStore?.[id]?.state||'draft';if(summary[state]===undefined)summary[state]=0;summary[state]+=1;if(state!=='draft')summary.reviewed+=1;});
  summary.progress=summary.total?Math.round(summary.reviewed/summary.total*100):0;
  summary.approvalRate=summary.total?Math.round(summary.approved/summary.total*100):0;
  return summary;
}

export function deriveBatchReviewStatus(summary={}){
  if(!summary.total)return 'draft';
  if(summary.approved===summary.total)return 'approved';
  if(summary['changes-requested']>0)return 'changes-requested';
  if(summary.reviewed>0)return 'in-review';
  return 'draft';
}

export function attachReviewProgressToHistory(history=[],questions=[],reviewStore={}){
  return (Array.isArray(history)?history:[]).map(record=>{
    const reviewProgress=summarizeBatchReview({questions,reviewStore,batchId:record?.id});
    return {...record,status:deriveBatchReviewStatus(reviewProgress),reviewProgress};
  });
}
