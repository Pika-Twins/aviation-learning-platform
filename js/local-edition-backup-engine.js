import {normalizeLearningState} from './platform-learning-store.js';
import {validateFrozenQuestionBank} from './question-bank-contract.js';
import {normalizeWeeklyStudyPlan} from './study-plan-engine.js';
import {normalizeStudyPlanHistory} from './study-plan-history-engine.js';
import {normalizeMonthlyLearningGoals} from './monthly-learning-goal-engine.js';

const clean=value=>String(value??'').trim();
const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const clone=value=>JSON.parse(JSON.stringify(value??null));
const hasOwn=(value,key)=>Object.prototype.hasOwnProperty.call(value,key);

export const LOCAL_EDITION_BACKUP_TYPE='alp-local-edition-backup';
export const LOCAL_EDITION_BACKUP_SCHEMA_VERSION=2;
export const LOCAL_EDITION_BACKUP_MAX_BYTES=25*1024*1024;
export const LOCAL_EDITION_QUESTION_BANK_KEY='alp-v0.3-editor-bank';
export const LOCAL_EDITION_AUXILIARY_KEYS=Object.freeze({study:'alp-v0.2-state',activeExam:'alp-active-exam-v1',examHistory:'alp-exam-history-v1',dashboardSettings:'alp-dashboard-settings-v1',learningRecords:'alp-learning-records-v1'});

export function normalizeLocalEditionSettings(value={}){
  const settings=object(value),language=['both','en','ko'].includes(settings.language)?settings.language:'both',mode=['all','wrong','favorite'].includes(settings.mode)?settings.mode:'all';
  const normalized={language,mode,dailyGoal:Math.max(1,Math.min(200,Number(settings.dailyGoal)||20)),dark:Boolean(settings.dark),ownerTools:Boolean(settings.ownerTools)};
  if(hasOwn(settings,'weeklyStudyPlan')&&settings.weeklyStudyPlan!=null){
    const weeklyStudyPlan=normalizeWeeklyStudyPlan(settings.weeklyStudyPlan);
    if(weeklyStudyPlan.id)normalized.weeklyStudyPlan=clone(weeklyStudyPlan);
  }
  if(hasOwn(settings,'weeklyStudyPlanHistory')){
    const history=normalizeStudyPlanHistory(settings.weeklyStudyPlanHistory);
    if(history.length)normalized.weeklyStudyPlanHistory=clone(history);
  }
  if(hasOwn(settings,'monthlyLearningGoals')){
    const goals=normalizeMonthlyLearningGoals(settings.monthlyLearningGoals);
    if(goals.length)normalized.monthlyLearningGoals=clone(goals);
  }
  return normalized;
}

export function normalizeLocalEditionRecent(value=[]){
  return (Array.isArray(value)?value:[]).filter(item=>item&&typeof item==='object').slice(-100).map(item=>clone(item));
}

export function normalizeLocalEditionQuestionBank(value=null){
  if(value==null)return null;
  const validation=validateFrozenQuestionBank(value);
  if(!validation.valid){const error=new Error(`문제은행 백업 형식이 올바르지 않습니다: ${validation.errors[0]||'unknown error'}`);error.validation=validation;throw error;}
  return clone(value);
}

export function normalizeLocalEditionAuxiliary(value={}){
  const records=object(value),normalized={};
  for(const name of Object.keys(LOCAL_EDITION_AUXILIARY_KEYS))normalized[name]=hasOwn(records,name)?clone(records[name]):null;
  if(normalized.examHistory!=null&&!Array.isArray(normalized.examHistory))normalized.examHistory=[];
  return normalized;
}

export function readLocalEditionAuxiliary(storage=globalThis.localStorage){
  const records={};
  for(const [name,key] of Object.entries(LOCAL_EDITION_AUXILIARY_KEYS)){try{records[name]=JSON.parse(storage?.getItem?.(key)||'null')}catch{records[name]=null}}
  return normalizeLocalEditionAuxiliary(records);
}

export function buildLocalEditionBackup({learning={},settings={},recent=[],questionBank=null,auxiliary={},exportedAt=new Date().toISOString()}={}){
  const normalizedBank=normalizeLocalEditionQuestionBank(questionBank),normalizedAuxiliary=normalizeLocalEditionAuxiliary(auxiliary);
  const payload={schemaVersion:LOCAL_EDITION_BACKUP_SCHEMA_VERSION,type:LOCAL_EDITION_BACKUP_TYPE,edition:'local',exportedAt,learning:normalizeLearningState(learning),settings:normalizeLocalEditionSettings(settings),recent:normalizeLocalEditionRecent(recent),questionBank:normalizedBank,auxiliary:normalizedAuxiliary};
  payload.summary={answers:Object.keys(payload.learning.answers).length,wrong:payload.learning.wrong.length,favorites:payload.learning.favorites.length,flags:payload.learning.flags.length,sessions:payload.learning.sessions.length,recent:payload.recent.length,questions:normalizedBank?.questions?.length||0,activeQuestions:(normalizedBank?.questions||[]).filter(question=>question.status==='active').length,datasetId:normalizedBank?.dataset?.id||null,examHistory:normalizedAuxiliary.examHistory?.length||0,weeklyPlanTasks:payload.settings.weeklyStudyPlan?.days?.flatMap(day=>day.tasks||[]).length||0,weeklyPlanHistory:payload.settings.weeklyStudyPlanHistory?.length||0,monthlyLearningGoals:payload.settings.monthlyLearningGoals?.length||0};
  return payload;
}

export function validateLocalEditionBackup(value,options={}){
  const errors=[],warnings=[],payload=object(value),serialized=options.serialized??JSON.stringify(payload);
  if(new TextEncoder().encode(serialized).byteLength>LOCAL_EDITION_BACKUP_MAX_BYTES)errors.push('백업 파일이 25MB 제한을 초과합니다.');
  const legacy=Boolean(!payload.type&&Number(payload.schemaVersion)===2&&payload.learning);
  const local=payload.type===LOCAL_EDITION_BACKUP_TYPE;
  const localVersion=local?Number(payload.schemaVersion):null;
  if(!legacy&&!local)errors.push('지원하지 않는 ALP 백업 파일입니다.');
  if(local&&![1,LOCAL_EDITION_BACKUP_SCHEMA_VERSION].includes(localVersion))errors.push('지원하지 않는 Local Edition 백업 스키마입니다.');
  if(!payload.learning||typeof payload.learning!=='object'||Array.isArray(payload.learning))errors.push('학습 기록이 없습니다.');
  if(payload.settings!=null&&(typeof payload.settings!=='object'||Array.isArray(payload.settings)))errors.push('설정 데이터 형식이 올바르지 않습니다.');
  if(payload.recent!=null&&!Array.isArray(payload.recent))errors.push('최근 학습 데이터 형식이 올바르지 않습니다.');
  if(payload.auxiliary!=null&&(typeof payload.auxiliary!=='object'||Array.isArray(payload.auxiliary)))errors.push('보조 학습기록 형식이 올바르지 않습니다.');
  if(!clean(payload.exportedAt))warnings.push('백업 생성 시각이 없습니다.');
  const hasQuestionBank=hasOwn(payload,'questionBank'),hasAuxiliary=hasOwn(payload,'auxiliary');
  if(localVersion===LOCAL_EDITION_BACKUP_SCHEMA_VERSION&&!hasQuestionBank)errors.push('Local Edition v2 백업에 questionBank 필드가 없습니다.');
  if(hasQuestionBank&&payload.questionBank!=null){
    const bankValidation=validateFrozenQuestionBank(payload.questionBank);
    if(!bankValidation.valid)errors.push(`문제은행 백업 형식이 올바르지 않습니다: ${bankValidation.errors[0]||'unknown error'}`);
  }
  if(legacy)warnings.push('기존 ALP v2 학습기록 백업을 Local Edition 형식으로 변환합니다. 문제은행과 상세 시험기록은 현재 상태를 유지합니다.');
  if(localVersion===1)warnings.push('Local Edition v1 백업을 변환합니다. 문제은행과 상세 시험기록은 현재 상태를 유지합니다.');
  if(localVersion===2&&!hasAuxiliary)warnings.push('이 v2 백업에는 상세 CBT·시험 이력이 없습니다. 현재 상세 기록을 유지합니다.');
  const questionBankMode=hasQuestionBank?'replace':'preserve',auxiliaryMode=hasAuxiliary?'replace':'preserve';
  const normalized=errors.length?null:buildLocalEditionBackup({learning:payload.learning,settings:payload.settings,recent:payload.recent,questionBank:hasQuestionBank?payload.questionBank:null,auxiliary:hasAuxiliary?payload.auxiliary:{},exportedAt:payload.exportedAt||new Date().toISOString()});
  return {valid:errors.length===0,errors,warnings,legacy,sourceSchemaVersion:legacy?'platform-2':localVersion,questionBankMode,auxiliaryMode,normalized};
}

export function restoreLocalEditionBackup(value,storage,keys={}){
  if(!storage?.setItem)throw new Error('브라우저 저장소를 사용할 수 없습니다.');
  const validation=validateLocalEditionBackup(value);if(!validation.valid)throw new Error(validation.errors[0]);
  const payload=validation.normalized,learningKey=keys.learningKey||'alp.platform.state.v2',settingsKey=keys.settingsKey||'alp.platform.settings.v1',recentKey=keys.recentKey||'alp.platform.recent.v1',questionBankKey=keys.questionBankKey||LOCAL_EDITION_QUESTION_BANK_KEY;
  storage.setItem(learningKey,JSON.stringify(payload.learning));storage.setItem(settingsKey,JSON.stringify(payload.settings));storage.setItem(recentKey,JSON.stringify(payload.recent));
  if(validation.questionBankMode==='replace'){
    if(payload.questionBank)storage.setItem(questionBankKey,JSON.stringify(payload.questionBank));
    else storage.removeItem?.(questionBankKey);
  }
  if(validation.auxiliaryMode==='replace')for(const [name,key] of Object.entries(LOCAL_EDITION_AUXILIARY_KEYS)){const record=payload.auxiliary[name];if(record==null)storage.removeItem?.(key);else storage.setItem(key,JSON.stringify(record));}
  return {payload,validation,questionBankRestored:validation.questionBankMode==='replace',auxiliaryRestored:validation.auxiliaryMode==='replace'};
}
