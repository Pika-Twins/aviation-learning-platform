import {validateQuestionBank} from './question-bank-schema.js';

const clone=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value));
const text=value=>String(value??'').trim();
const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const list=value=>Array.isArray(value)?value:[];
const unique=values=>[...new Set(values.map(text).filter(Boolean))];
export const LOCAL_BANK_SNAPSHOT_TYPE='alp-local-bank-snapshot';
export const LOCAL_BANK_SNAPSHOT_SCHEMA_VERSION=1;
export const LOCAL_BANK_SNAPSHOT_LIMIT=30;
export const LOCAL_BANK_OPERATION_LIMIT=100;

function stableValue(value){
  if(Array.isArray(value))return value.map(stableValue);
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,stableValue(value[key])]));
  return value;
}
export function fingerprintValue(value){
  const input=JSON.stringify(stableValue(value));let left=2166136261,right=2246822519;
  for(let index=0;index<input.length;index+=1){const code=input.charCodeAt(index);left=Math.imul(left^code,16777619);right=Math.imul(right^code,3266489917);}
  return `${(left>>>0).toString(16).padStart(8,'0')}${(right>>>0).toString(16).padStart(8,'0')}`;
}
function questionFingerprint(question){return fingerprintValue(question)}
export function summarizeLocalBank(bank={}){
  const validation=validateQuestionBank(bank),questions=list(bank.questions);
  const statusCounts={active:0,draft:0,retired:0,other:0};
  for(const question of questions){const status=text(question?.status);if(status in statusCounts)statusCounts[status]+=1;else statusCounts.other+=1;}
  return {valid:validation.valid,errors:validation.errors,warnings:validation.warnings,datasetId:text(bank?.dataset?.id),datasetVersion:text(bank?.dataset?.version),title:text(bank?.dataset?.title?.ko||bank?.dataset?.title?.en||bank?.dataset?.id),updatedAt:bank?.dataset?.updatedAt||'',subjects:list(bank.subjects).length,chapters:list(bank.chapters).length,questions:questions.length,statusCounts,fingerprint:validation.valid?fingerprintValue(bank):''};
}
export function createLocalBankSnapshot({bank,label='',actor='',note='',source='manual',createdAt=new Date().toISOString()}={}){
  const validation=validateQuestionBank(bank);if(!validation.valid)throw new Error(validation.errors[0]||'유효하지 않은 문제은행입니다.');
  const cleanActor=text(actor);if(!cleanActor)throw new Error('작업자를 입력하세요.');
  const cleanLabel=text(label)||`${text(bank?.dataset?.title?.ko||bank?.dataset?.id)||'내 문제은행'} ${createdAt.slice(0,16).replace('T',' ')}`;
  const bankCopy=clone(bank),bankFingerprint=fingerprintValue(bankCopy),id=`local-${createdAt.replace(/\D/g,'').slice(0,14)}-${bankFingerprint.slice(0,8)}`;
  return {schemaVersion:LOCAL_BANK_SNAPSHOT_SCHEMA_VERSION,type:LOCAL_BANK_SNAPSHOT_TYPE,id,label:cleanLabel,source:text(source)||'manual',createdAt,actor:cleanActor,note:text(note),bankFingerprint,summary:summarizeLocalBank(bankCopy),bank:bankCopy};
}
export function validateLocalBankSnapshot(snapshot={}){
  const errors=[];
  if(snapshot?.type!==LOCAL_BANK_SNAPSHOT_TYPE)errors.push('지원하지 않는 Snapshot 유형입니다.');
  if(snapshot?.schemaVersion!==LOCAL_BANK_SNAPSHOT_SCHEMA_VERSION)errors.push('지원하지 않는 Snapshot 버전입니다.');
  if(!text(snapshot?.id))errors.push('Snapshot ID가 없습니다.');
  const bankValidation=validateQuestionBank(snapshot?.bank);
  if(!bankValidation.valid)errors.push(bankValidation.errors[0]||'Snapshot 문제은행이 유효하지 않습니다.');
  const actual=bankValidation.valid?fingerprintValue(snapshot.bank):'';
  if(snapshot?.bankFingerprint&&actual!==snapshot.bankFingerprint)errors.push('Snapshot fingerprint가 일치하지 않습니다.');
  return {valid:errors.length===0,errors,bankValidation,actualFingerprint:actual};
}
export function normalizeLocalBankSnapshots(snapshots=[]){
  const deduped=new Map();for(const snapshot of list(snapshots)){const validation=validateLocalBankSnapshot(snapshot);if(validation.valid&&!deduped.has(snapshot.id))deduped.set(snapshot.id,{...clone(snapshot),bankFingerprint:validation.actualFingerprint});}
  return [...deduped.values()].sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||''))).slice(0,LOCAL_BANK_SNAPSHOT_LIMIT);
}
export function diffQuestionBanks(currentBank={},targetBank={}){
  const currentMap=new Map(list(currentBank.questions).map(question=>[text(question?.id),question]).filter(([id])=>id));
  const targetMap=new Map(list(targetBank.questions).map(question=>[text(question?.id),question]).filter(([id])=>id));
  const added=[],removed=[],changed=[],statusChanged=[];
  for(const [id,target] of targetMap){const current=currentMap.get(id);if(!current){added.push(id);continue;}if(questionFingerprint(current)!==questionFingerprint(target)){changed.push(id);if(text(current.status)!==text(target.status))statusChanged.push(id);}}
  for(const id of currentMap.keys())if(!targetMap.has(id))removed.push(id);
  const currentSummary=summarizeLocalBank(currentBank),targetSummary=summarizeLocalBank(targetBank);
  return {added,removed,changed,statusChanged,counts:{added:added.length,removed:removed.length,changed:changed.length,statusChanged:statusChanged.length,current:currentMap.size,target:targetMap.size},datasetChanged:currentSummary.datasetId!==targetSummary.datasetId||currentSummary.datasetVersion!==targetSummary.datasetVersion,fromFingerprint:currentSummary.fingerprint,toFingerprint:targetSummary.fingerprint};
}
function collectSessionIds(sessions){return unique(list(sessions).flatMap(session=>[...list(session?.questionIds),...list(session?.wrongQuestionIds),...list(session?.result?.rows).map(row=>row?.questionId)]));}
export function analyzeLearningImpact(targetBank={},learningState={},examHistory=[]){
  const targetIds=new Set(list(targetBank.questions).map(question=>text(question?.id)).filter(Boolean));
  const state=object(learningState),resume=object(state.resume),categories={
    answers:Object.keys(object(state.answers)),wrong:list(state.wrong),favorites:list(state.favorites),flags:list(state.flags),
    studyResume:list(resume.study?.questionIds||resume.questionIds),examResume:list(resume.exam?.questionIds),sessions:collectSessionIds(state.sessions),examHistory:collectSessionIds(examHistory)
  };
  const orphanedByCategory={};for(const [name,ids] of Object.entries(categories))orphanedByCategory[name]=unique(ids).filter(id=>!targetIds.has(id));
  const all=unique(Object.values(orphanedByCategory).flat());
  return {safe:all.length===0,orphanedQuestionIds:all,orphanedByCategory,counts:Object.fromEntries(Object.entries(orphanedByCategory).map(([name,ids])=>[name,ids.length])),targetQuestionCount:targetIds.size};
}
export function buildLocalBankRollbackPlan({currentBank={},snapshot={},learningState={},examHistory=[]}={}){
  const validation=validateLocalBankSnapshot(snapshot);if(!validation.valid)throw new Error(validation.errors[0]);
  const currentValidation=validateQuestionBank(currentBank);if(!currentValidation.valid)throw new Error(currentValidation.errors[0]||'현재 문제은행이 유효하지 않습니다.');
  return {snapshotId:snapshot.id,diff:diffQuestionBanks(currentBank,snapshot.bank),impact:analyzeLearningImpact(snapshot.bank,learningState,examHistory),target:summarizeLocalBank(snapshot.bank),current:summarizeLocalBank(currentBank)};
}
export function executeLocalBankRollback({currentBank={},snapshot={},snapshots=[],history=[],learningState={},examHistory=[],actor='',note='',confirmed=false,rolledBackAt=new Date().toISOString()}={}){
  const cleanActor=text(actor),cleanNote=text(note);if(!confirmed)throw new Error('복원 확인 체크가 필요합니다.');if(!cleanActor)throw new Error('작업자를 입력하세요.');if(!cleanNote)throw new Error('복원 사유를 입력하세요.');
  const plan=buildLocalBankRollbackPlan({currentBank,snapshot,learningState,examHistory});
  const safety=createLocalBankSnapshot({bank:currentBank,label:`복원 전 자동 백업 · ${rolledBackAt.slice(0,16).replace('T',' ')}`,actor:cleanActor,note:`Snapshot ${snapshot.id} 복원 전 자동 생성`,source:'auto-before-rollback',createdAt:rolledBackAt});
  const restored=clone(snapshot.bank);restored.dataset={...object(restored.dataset),updatedAt:rolledBackAt,lastRollbackAt:rolledBackAt,lastRollbackSnapshotId:snapshot.id,lastRollbackBy:cleanActor};
  const event={type:'local-bank-rollback',at:rolledBackAt,actor:cleanActor,note:cleanNote,snapshotId:snapshot.id,safetySnapshotId:safety.id,fromFingerprint:plan.current.fingerprint,toFingerprint:plan.target.fingerprint,diff:clone(plan.diff.counts),orphanedLearningRecords:plan.impact.orphanedQuestionIds.length};
  return {bank:restored,snapshots:normalizeLocalBankSnapshots([safety,...list(snapshots)]),history:[event,...list(history)].slice(0,LOCAL_BANK_OPERATION_LIMIT),event,plan,safetySnapshot:safety};
}
export function appendLocalBankSnapshot(snapshots=[],snapshot){const validation=validateLocalBankSnapshot(snapshot);if(!validation.valid)throw new Error(validation.errors[0]);return normalizeLocalBankSnapshots([snapshot,...list(snapshots)]);}
