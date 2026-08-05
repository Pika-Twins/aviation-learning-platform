const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const list=value=>Array.isArray(value)?value:[];
const integer=value=>Number.isInteger(Number(value))?Number(value):0;

function studyResumeTitle(source={}){
  const bankId=String(source.bankId||'').toLowerCase();
  return bankId==='faa-atp-su6'?'FAA ATP · Study Unit 6':'내 문제은행 · 학습';
}

function studyResume(resume={}){
  const source=object(resume.study&&Object.keys(resume.study).length?resume.study:resume);
  const questionIds=list(source.questionIds);
  if(!questionIds.length)return null;
  const currentIndex=Math.min(Math.max(0,integer(source.currentIndex)),Math.max(0,questionIds.length-1));
  return {
    type:'study',
    title:studyResumeTitle(source),
    subtitle:`Question ${currentIndex+1} / ${questionIds.length}`,
    progress:Math.round(((currentIndex+1)/questionIds.length)*100),
    href:'index.html?resume=1',
    updatedAt:source.updatedAt||null,
    currentIndex,
    total:questionIds.length
  };
}

function examResume(resume={},now=Date.now()){
  const source=object(resume.exam);
  const questionIds=list(source.questionIds);
  if(!source.sessionId||!questionIds.length)return null;
  const currentIndex=Math.min(Math.max(0,integer(source.currentIndex)),Math.max(0,questionIds.length-1));
  const durationSeconds=Math.max(0,Number(source.durationSeconds)||0);
  const started=Date.parse(source.startedAt||'');
  const elapsed=Number.isFinite(started)?Math.max(0,Math.floor((now-started)/1000)):0;
  const remainingSeconds=Math.max(0,durationSeconds-elapsed);
  return {
    type:'exam',
    title:'진행 중인 모의시험',
    subtitle:`Question ${currentIndex+1} / ${questionIds.length}`,
    progress:Math.round(((currentIndex+1)/questionIds.length)*100),
    href:'exam.html?resume=1',
    remainingSeconds,
    remainingLabel:`${Math.floor(remainingSeconds/60)}분 남음`,
    updatedAt:source.updatedAt||null,
    currentIndex,
    total:questionIds.length
  };
}

export function buildResumeCards(state={},now=Date.now()){
  const resume=object(state.resume);
  return [studyResume(resume),examResume(resume,now)].filter(Boolean);
}

export function selectPrimaryResume(cards=[]){
  return [...cards].sort((a,b)=>Date.parse(b.updatedAt||0)-Date.parse(a.updatedAt||0))[0]||null;
}
