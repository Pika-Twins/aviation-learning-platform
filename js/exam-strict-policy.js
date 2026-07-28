export const EXAM_PRESETS=Object.freeze({
  practice:{id:'practice',label:'연습 시험',count:20,minutes:30,strict:false,allowBackNavigation:true,allowResume:true,maxVisibilityLosses:null,passPercent:70},
  faaSu6:{id:'faa-su6',label:'FAA SU6 실전',count:104,minutes:90,strict:true,allowBackNavigation:false,allowResume:false,maxVisibilityLosses:3,passPercent:70},
  airline:{id:'airline',label:'항공사 필기 모의',count:50,minutes:45,strict:true,allowBackNavigation:false,allowResume:false,maxVisibilityLosses:3,passPercent:70},
  custom:{id:'custom',label:'사용자 설정',count:20,minutes:30,strict:false,allowBackNavigation:true,allowResume:true,maxVisibilityLosses:null,passPercent:70}
});

export function getExamPreset(id='practice'){
  const preset=Object.values(EXAM_PRESETS).find(item=>item.id===id)||EXAM_PRESETS.practice;
  return {...preset};
}

export function normalizeExamPolicy(value={}){
  const strict=Boolean(value.strict);
  const maxRaw=Number(value.maxVisibilityLosses);
  return {
    strict,
    allowBackNavigation:value.allowBackNavigation===undefined?!strict:Boolean(value.allowBackNavigation),
    allowResume:value.allowResume===undefined?!strict:Boolean(value.allowResume),
    maxVisibilityLosses:Number.isFinite(maxRaw)&&maxRaw>0?Math.floor(maxRaw):null,
    requireFullscreen:Boolean(value.requireFullscreen),
    passPercent:Math.max(0,Math.min(100,Number(value.passPercent)||70))
  };
}

export function createIntegrityEvent(type,{now=Date.now(),detail=''}={}){
  return {type:String(type||'unknown'),at:new Date(now).toISOString(),detail:String(detail||'')};
}

export function shouldTerminateForIntegrity(events=[],policy={}){
  const normalized=normalizeExamPolicy(policy);
  if(!normalized.strict||!normalized.maxVisibilityLosses)return false;
  return events.filter(event=>event?.type==='visibility-loss').length>=normalized.maxVisibilityLosses;
}

export function buildStrictExamSummary(policy={},events=[]){
  const normalized=normalizeExamPolicy(policy);
  const visibilityLosses=events.filter(event=>event?.type==='visibility-loss').length;
  return {strict:normalized.strict,visibilityLosses,limit:normalized.maxVisibilityLosses,integrityPassed:!shouldTerminateForIntegrity(events,normalized)};
}
