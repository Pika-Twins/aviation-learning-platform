export const PLATFORM_STATE_KEY='alp.platform.state.v2';
export const LEGACY_STATE_KEYS=['alp.learning.v1','alp.study.v1','alp.progress.v1','alp.su6.product.v1'];

function object(value){return value&&typeof value==='object'&&!Array.isArray(value)?value:{}}
function unique(values){return [...new Set(values.filter(Boolean))]}

export function normalizeLearningState(value={}){
  const state=object(value),answers=object(state.answers||state.results||state.history);
  return {
    version:2,
    answers,
    wrong:unique(state.wrong||Object.entries(answers).filter(([,row])=>row?.correct===false).map(([id])=>id)),
    favorites:unique(state.favorites||state.bookmarks||[]),
    flags:unique(state.flags||state.flagged||[]),
    sessions:Array.isArray(state.sessions)?state.sessions:[],
    resume:object(state.resume),
    updatedAt:state.updatedAt||null
  };
}

export function mergeLearningStates(states=[]){
  return states.reduce((merged,current)=>{
    const next=normalizeLearningState(current);
    return normalizeLearningState({
      ...merged,
      answers:{...merged.answers,...next.answers},
      wrong:unique([...merged.wrong,...next.wrong]),
      favorites:unique([...merged.favorites,...next.favorites]),
      flags:unique([...merged.flags,...next.flags]),
      sessions:[...merged.sessions,...next.sessions].slice(-100),
      resume:{...merged.resume,...next.resume},
      updatedAt:next.updatedAt||merged.updatedAt
    });
  },normalizeLearningState());
}

export function readPlatformLearningState(storage=globalThis.localStorage){
  if(!storage)return normalizeLearningState();
  const read=key=>{try{return JSON.parse(storage.getItem(key)||'null')}catch{return null}};
  const current=read(PLATFORM_STATE_KEY);
  if(current)return normalizeLearningState(current);
  return mergeLearningStates(LEGACY_STATE_KEYS.map(read).filter(Boolean));
}

export function writePlatformLearningState(state,storage=globalThis.localStorage){
  const normalized={...normalizeLearningState(state),updatedAt:new Date().toISOString()};
  storage?.setItem(PLATFORM_STATE_KEY,JSON.stringify(normalized));
  return normalized;
}

export function recordPlatformAnswer(state,{questionId,correct,selected,bankId='unknown',topic='unknown',durationMs=0}){
  if(!questionId)throw new Error('questionId is required');
  const current=normalizeLearningState(state),answers={...current.answers,[questionId]:{correct:Boolean(correct),selected,bankId,topic,durationMs,answeredAt:new Date().toISOString()}};
  return normalizeLearningState({...current,answers,wrong:correct?current.wrong.filter(id=>id!==questionId):unique([...current.wrong,questionId])});
}
