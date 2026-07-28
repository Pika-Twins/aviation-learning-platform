import {normalizeLearningState,writePlatformLearningState} from './platform-learning-store.js';

function unique(values=[]){return [...new Set(values.filter(Boolean))]}

export function hydrateCbtStateFromPlatform(legacyState={},platformState={}){
  const platform=normalizeLearningState(platformState);
  const answers={...(legacyState.answers||{}),...Object.fromEntries(Object.entries(platform.answers).map(([id,row])=>[id,{
    ...(legacyState.answers?.[id]||{}),
    selected:row.selected,
    checked:true,
    correct:Boolean(row.correct),
    answeredAt:row.answeredAt||null
  }]))};
  const rows=Object.values(answers),answered=rows.filter(row=>row?.checked).length,correct=rows.filter(row=>row?.checked&&row?.correct).length;
  return {
    ...legacyState,
    answers,
    wrongIds:unique([...(legacyState.wrongIds||[]),...platform.wrong]).filter(id=>answers[id]?.correct!==true),
    favoriteIds:unique([...(legacyState.favoriteIds||[]),...platform.favorites]),
    sessionQuestionIds:platform.resume.questionIds?.length?platform.resume.questionIds:(legacyState.sessionQuestionIds||[]),
    currentIndex:Number.isInteger(platform.resume.currentIndex)?platform.resume.currentIndex:(legacyState.currentIndex||0),
    stats:{answered,correct}
  };
}

export function syncCbtStateToPlatform(legacyState={},storage=globalThis.localStorage,{bankId='faa-atp-su6'}={}){
  const previous=(()=>{try{return JSON.parse(storage?.getItem('alp.platform.state.v2')||'null')||{}}catch{return {}}})();
  const answers={...normalizeLearningState(previous).answers};
  for(const [questionId,row] of Object.entries(legacyState.answers||{})){
    if(!row?.checked)continue;
    answers[questionId]={
      correct:Boolean(row.correct),
      selected:row.selected,
      bankId,
      topic:'unknown',
      durationMs:Number(row.durationMs)||0,
      answeredAt:row.answeredAt||new Date().toISOString()
    };
  }
  return writePlatformLearningState({
    ...previous,
    answers,
    wrong:unique(legacyState.wrongIds||[]),
    favorites:unique(legacyState.favoriteIds||[]),
    resume:{bankId,questionIds:legacyState.sessionQuestionIds||[],currentIndex:legacyState.currentIndex||0},
    updatedAt:legacyState.updatedAt||null
  },storage);
}
