const text=value=>String(value??'').trim();
const list=value=>Array.isArray(value)?value:[];

export const COLLAB_KEYS=Object.freeze({assignments:'alp-content-studio-assignments',locks:'alp-content-studio-locks',comments:'alp-content-studio-comments'});

export function assignStudioQuestion(assignments={},questionId,{assignee='',dueDate='',status='todo',at=new Date().toISOString()}={}){
  if(!text(questionId))throw new Error('Question id is required.');
  return {...assignments,[text(questionId)]:{questionId:text(questionId),assignee:text(assignee),dueDate:text(dueDate),status:text(status)||'todo',updatedAt:at}};
}

export function acquireStudioLock(locks={},questionId,{owner='browser-user',at=new Date().toISOString(),ttlMinutes=10}={}){
  if(!text(questionId))throw new Error('Question id is required.');
  const now=new Date(at).getTime();
  const current=locks[text(questionId)];
  if(current&&new Date(current.expiresAt).getTime()>now&&current.owner!==text(owner))return {locks,acquired:false,lock:current};
  const expiresAt=new Date(now+Math.max(1,Number(ttlMinutes)||10)*60000).toISOString();
  const lock={questionId:text(questionId),owner:text(owner)||'browser-user',acquiredAt:at,expiresAt};
  return {locks:{...locks,[text(questionId)]:lock},acquired:true,lock};
}

export function releaseStudioLock(locks={},questionId,owner='browser-user'){
  const id=text(questionId),current=locks[id];
  if(!current||current.owner!==text(owner))return locks;
  const next={...locks};delete next[id];return next;
}

export function purgeExpiredStudioLocks(locks={},at=new Date().toISOString()){
  const now=new Date(at).getTime();
  return Object.fromEntries(Object.entries(locks).filter(([,lock])=>new Date(lock.expiresAt).getTime()>now));
}

export function addStudioComment(comments=[],questionId,{author='browser-user',body='',at=new Date().toISOString()}={}){
  if(!text(questionId)||!text(body))throw new Error('Question id and comment body are required.');
  const item={id:`${text(questionId)}:${at}`,questionId:text(questionId),author:text(author)||'browser-user',body:text(body),createdAt:at,resolved:false,resolvedAt:'',resolvedBy:''};
  return [...list(comments),item].slice(-500);
}

export function resolveStudioComment(comments=[],commentId,{resolvedBy='browser-user',at=new Date().toISOString()}={}){
  return list(comments).map(item=>item.id===commentId?{...item,resolved:true,resolvedAt:at,resolvedBy:text(resolvedBy)||'browser-user'}:item);
}

export function calculateStudioReleaseGate(questions=[],reviewStore={},comments=[]){
  const rows=list(questions);const total=rows.length||1;
  const has=value=>text(value)!=='';
  const reference=rows.filter(q=>has(q.source?.reference)).length;
  const concept=rows.filter(q=>has(q.pedagogy?.conceptId)).length;
  const translation=rows.filter(q=>q.source?.translation==='reviewed').length;
  const review=rows.filter(q=>reviewStore[q.id]?.state==='approved'||q.review?.status==='approved').length;
  const unresolved=list(comments).filter(item=>!item.resolved&&rows.some(q=>q.id===item.questionId)).length;
  const percent=value=>Math.round(value/total*100);
  const metrics={reference:percent(reference),concept:percent(concept),translation:percent(translation),review:percent(review)};
  return {...metrics,unresolvedComments:unresolved,ready:Object.values(metrics).every(value=>value===100)&&unresolved===0};
}
