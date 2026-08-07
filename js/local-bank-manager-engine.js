import {validateFrozenQuestionBank} from './question-bank-contract.js';
import {LOCAL_QUESTION_BANK_KEY} from './content-loader.js';
import {queueBankIntoBookshelf} from './bookshelf-store.js';

export const LOCAL_BANK_SNAPSHOT_KEY='alp-local-bank-snapshot-v1';
const clone=value=>JSON.parse(JSON.stringify(value));
const list=value=>Array.isArray(value)?value:[];

export function analyzeLocalBank(bank){
  if(!bank)return {valid:false,empty:true,errors:['저장된 개인 문제은행이 없습니다.'],warnings:[],summary:{questions:0,active:0,draft:0,archived:0,subjects:0,chapters:0}};
  const validation=validateFrozenQuestionBank(bank),questions=list(bank.questions),counts={active:0,draft:0,retired:0};
  for(const question of questions){
    const status=question.status||'draft';
    if(status==='retired'||status==='archived')counts.retired+=1;
    else counts[status]=(counts[status]||0)+1;
  }
  const ids=new Set(),duplicates=[];
  for(const question of questions){if(ids.has(question.id))duplicates.push(question.id);ids.add(question.id);}
  const warnings=[];
  if(!counts.active)warnings.push('활성 문제가 없어 학습·시험 화면에 표시되지 않습니다.');
  if(counts.draft)warnings.push(`초안 ${counts.draft}문항은 학습 대상에서 제외됩니다.`);
  if(duplicates.length)warnings.push(`중복 ID: ${[...new Set(duplicates)].join(', ')}`);
  return {
    valid:validation.valid&&!duplicates.length,
    empty:false,
    errors:[...(validation.errors||[]),...duplicates.map(id=>`duplicate question id: ${id}`)],
    warnings,
    summary:{questions:questions.length,active:counts.active||0,draft:counts.draft||0,archived:counts.retired||0,subjects:list(bank.subjects).length,chapters:list(bank.chapters).length},
    dataset:{id:bank.dataset?.id||'',title:bank.dataset?.title?.ko||bank.dataset?.title?.en||bank.dataset?.id||'내 문제은행',version:bank.dataset?.version||bank.contractVersion||'',updatedAt:bank.dataset?.updatedAt||''}
  };
}

export function readStoredBank(storage=globalThis.localStorage){
  try{return JSON.parse(storage?.getItem?.(LOCAL_QUESTION_BANK_KEY)||'null')}catch{return null}
}

export function createBankSnapshot(storage=globalThis.localStorage){
  const current=readStoredBank(storage);if(!current)return null;
  const snapshot={type:'alp-local-bank-snapshot',schemaVersion:1,createdAt:new Date().toISOString(),bank:clone(current)};
  storage.setItem(LOCAL_BANK_SNAPSHOT_KEY,JSON.stringify(snapshot));return snapshot;
}

export function replaceLocalBank(candidate,storage=globalThis.localStorage){
  const analysis=analyzeLocalBank(candidate);if(!analysis.valid){const error=new Error('유효하지 않은 문제은행은 적용할 수 없습니다.');error.analysis=analysis;throw error;}
  const snapshot=createBankSnapshot(storage);storage.setItem(LOCAL_QUESTION_BANK_KEY,JSON.stringify(candidate));
  queueBankIntoBookshelf(candidate,{storage,activate:true});
  return {bank:clone(candidate),analysis,snapshotCreated:Boolean(snapshot)};
}

export function removeLocalBank(storage=globalThis.localStorage){
  const snapshot=createBankSnapshot(storage);storage.removeItem(LOCAL_QUESTION_BANK_KEY);return {snapshotCreated:Boolean(snapshot)};
}

export function restoreBankSnapshot(storage=globalThis.localStorage){
  const raw=storage.getItem(LOCAL_BANK_SNAPSHOT_KEY);if(!raw)throw new Error('복원할 자동 스냅샷이 없습니다.');
  const snapshot=JSON.parse(raw),analysis=analyzeLocalBank(snapshot.bank);if(!analysis.valid)throw new Error('자동 스냅샷이 손상되었습니다.');
  storage.setItem(LOCAL_QUESTION_BANK_KEY,JSON.stringify(snapshot.bank));queueBankIntoBookshelf(snapshot.bank,{storage,activate:true});return {bank:clone(snapshot.bank),analysis,snapshot};
}

export function buildBankExport(bank=readStoredBank()){
  const analysis=analyzeLocalBank(bank);if(!analysis.valid)throw new Error('내보낼 수 있는 유효한 문제은행이 없습니다.');
  return {fileName:`${(analysis.dataset.id||'alp-local-bank').replace(/[^a-z0-9._-]+/gi,'-')}.json`,content:`${JSON.stringify(bank,null,2)}\n`,analysis};
}
