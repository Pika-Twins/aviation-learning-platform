import {normalizeLearningState} from './platform-learning-store.js';

const clean=value=>String(value??'').trim();
const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const clone=value=>JSON.parse(JSON.stringify(value??null));

export const LOCAL_EDITION_BACKUP_TYPE='alp-local-edition-backup';
export const LOCAL_EDITION_BACKUP_SCHEMA_VERSION=1;
export const LOCAL_EDITION_BACKUP_MAX_BYTES=25*1024*1024;

export function normalizeLocalEditionSettings(value={}){
  const settings=object(value),language=['both','en','ko'].includes(settings.language)?settings.language:'both',mode=['all','wrong','favorite'].includes(settings.mode)?settings.mode:'all';
  return {language,mode,dailyGoal:Math.max(1,Math.min(200,Number(settings.dailyGoal)||20)),dark:Boolean(settings.dark)};
}

export function normalizeLocalEditionRecent(value=[]){
  return (Array.isArray(value)?value:[]).filter(item=>item&&typeof item==='object').slice(-100).map(item=>clone(item));
}

export function buildLocalEditionBackup({learning={},settings={},recent=[],exportedAt=new Date().toISOString()}={}){
  const payload={schemaVersion:LOCAL_EDITION_BACKUP_SCHEMA_VERSION,type:LOCAL_EDITION_BACKUP_TYPE,edition:'local',exportedAt,learning:normalizeLearningState(learning),settings:normalizeLocalEditionSettings(settings),recent:normalizeLocalEditionRecent(recent)};
  payload.summary={answers:Object.keys(payload.learning.answers).length,wrong:payload.learning.wrong.length,favorites:payload.learning.favorites.length,flags:payload.learning.flags.length,sessions:payload.learning.sessions.length,recent:payload.recent.length};
  return payload;
}

export function validateLocalEditionBackup(value,options={}){
  const errors=[],warnings=[],payload=object(value),serialized=options.serialized??JSON.stringify(payload);
  if(new TextEncoder().encode(serialized).byteLength>LOCAL_EDITION_BACKUP_MAX_BYTES)errors.push('백업 파일이 25MB 제한을 초과합니다.');
  const legacy=Boolean(!payload.type&&Number(payload.schemaVersion)===2&&payload.learning);
  if(!legacy&&payload.type!==LOCAL_EDITION_BACKUP_TYPE)errors.push('지원하지 않는 ALP 백업 파일입니다.');
  if(!legacy&&Number(payload.schemaVersion)!==LOCAL_EDITION_BACKUP_SCHEMA_VERSION)errors.push('지원하지 않는 Local Edition 백업 스키마입니다.');
  if(!payload.learning||typeof payload.learning!=='object'||Array.isArray(payload.learning))errors.push('학습 기록이 없습니다.');
  if(payload.settings!=null&&(typeof payload.settings!=='object'||Array.isArray(payload.settings)))errors.push('설정 데이터 형식이 올바르지 않습니다.');
  if(payload.recent!=null&&!Array.isArray(payload.recent))errors.push('최근 학습 데이터 형식이 올바르지 않습니다.');
  if(!clean(payload.exportedAt))warnings.push('백업 생성 시각이 없습니다.');
  if(legacy)warnings.push('기존 ALP v2 백업 형식을 Local Edition 형식으로 변환합니다.');
  const normalized=errors.length?null:buildLocalEditionBackup({learning:payload.learning,settings:payload.settings,recent:payload.recent,exportedAt:payload.exportedAt||new Date().toISOString()});
  return {valid:errors.length===0,errors,warnings,legacy,normalized};
}

export function restoreLocalEditionBackup(value,storage,keys={}){
  if(!storage?.setItem)throw new Error('브라우저 저장소를 사용할 수 없습니다.');
  const validation=validateLocalEditionBackup(value);if(!validation.valid)throw new Error(validation.errors[0]);
  const payload=validation.normalized,learningKey=keys.learningKey||'alp.platform.state.v2',settingsKey=keys.settingsKey||'alp.platform.settings.v1',recentKey=keys.recentKey||'alp.platform.recent.v1';
  storage.setItem(learningKey,JSON.stringify(payload.learning));storage.setItem(settingsKey,JSON.stringify(payload.settings));storage.setItem(recentKey,JSON.stringify(payload.recent));
  return {payload,validation};
}
