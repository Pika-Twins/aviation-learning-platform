const text=value=>String(value??'').trim();
const list=value=>Array.isArray(value)?value:[];

export function createStudioAutosaveState(questionId,question,{savedAt=new Date().toISOString(),source='autosave'}={}){
  if(!text(questionId))throw new Error('Question id is required.');
  return {type:'alp-content-studio-draft',version:1,questionId:text(questionId),savedAt,source,question:structuredClone(question)};
}

export function readStudioDraft(value){
  if(!value)return null;
  const parsed=typeof value==='string'?JSON.parse(value):value;
  if(parsed?.type==='alp-content-studio-draft'&&parsed.question)return parsed;
  if(parsed&&typeof parsed==='object')return {type:'alp-content-studio-draft',version:0,questionId:text(parsed.id),savedAt:'',source:'legacy',question:parsed};
  return null;
}

export function buildStudioAuditEntry({questionId,action,actor='browser-user',details={},at=new Date().toISOString()}={}){
  if(!text(questionId)||!text(action))throw new Error('Question id and action are required.');
  return {id:`${text(questionId)}:${at}:${text(action)}`,questionId:text(questionId),action:text(action),actor:text(actor)||'browser-user',at,details:structuredClone(details)};
}

export function appendStudioAudit(history=[],entry,{limit=100}={}){
  const rows=list(history).filter(item=>item?.id!==entry?.id).concat(entry).sort((a,b)=>text(a.at).localeCompare(text(b.at)));
  return rows.slice(-Math.max(1,Number(limit)||100));
}

export function createStudioReviewRequest({questionId,file,completionRate,changedFields=[],requestedBy='browser-user',note='',at=new Date().toISOString()}={}){
  if(!text(questionId))throw new Error('Question id is required.');
  return {id:`review:${text(questionId)}:${at}`,questionId:text(questionId),file:text(file),status:'requested',completionRate:Number(completionRate)||0,changedFields:list(changedFields).map(text).filter(Boolean),requestedBy:text(requestedBy)||'browser-user',note:text(note),requestedAt:at,url:`review.html?question=${encodeURIComponent(text(questionId))}`};
}

export function canRequestStudioReview(validation={}){
  const completionRate=Number(validation.completionRate)||0;
  const missing=list(validation.checks).filter(item=>!item.valid).map(item=>text(item.label)).filter(Boolean);
  return {allowed:completionRate===100&&missing.length===0,completionRate,missing};
}
