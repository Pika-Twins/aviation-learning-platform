const list=value=>Array.isArray(value)?value:[];
const object=value=>value&&typeof value==='object'?value:{};
const number=value=>Number.isFinite(Number(value))?Number(value):0;

export const PLATFORM_BANKS=Object.freeze([
  {id:'FAA-SU6',group:'FAA ATP',title:'Study Unit 6',description:'Airspace and Airports · 104 questions',questions:104,status:'available',href:'index.html?source=golden-airspace'},
  {id:'FAA-SU7',group:'FAA ATP',title:'Study Unit 7',description:'Next FAA ATP study unit',questions:0,status:'planned',href:'#'},
  {id:'ATPL',group:'ATPL',title:'ATPL Question Bank',description:'Air Law, Meteorology, Navigation and more',questions:0,status:'planned',href:'#'},
  {id:'EPTA',group:'ICAO',title:'EPTA Scenario Bank',description:'ICAO English Level 4–5 practice',questions:0,status:'planned',href:'#'},
  {id:'AIRLINE',group:'Airline CBT',title:'Airline Question Banks',description:'Airline-specific written test preparation',questions:0,status:'planned',href:'#'}
]);

export function readPlatformLearningState(storage={}){
  const answers=object(storage.answers||storage.answerHistory||storage.history);
  const wrong=list(storage.wrongQuestions||storage.wrongIds||storage.wrong);
  const favorites=list(storage.favorites||storage.bookmarks);
  const flags=list(storage.flags);
  const sessions=list(storage.sessions);
  const answeredEntries=Object.values(answers).filter(Boolean);
  const answered=answeredEntries.length||number(storage.answered);
  const correct=answeredEntries.filter(item=>item===true||item.correct===true||item.isCorrect===true).length||number(storage.correct);
  const accuracy=answered?Math.round(correct/answered*100):0;
  return {answered,correct,accuracy,wrong:wrong.length||number(storage.wrongCount),favorites:favorites.length,flags:flags.length,answers,wrongIds:wrong,favoriteIds:favorites,sessions};
}

function normalizeRecentSession(session={}){
  const score=Number.isFinite(Number(session.score))?`${Number(session.score)}%`:'';
  const date=session.completedAt||session.updatedAt||session.startedAt||'';
  const minutes=Number.isFinite(Number(session.durationSeconds))?Math.max(1,Math.round(Number(session.durationSeconds)/60)):null;
  return {
    id:session.id||date,
    title:session.type==='exam'?'모의시험':'학습 세션',
    date,
    score,
    status:session.type==='exam'?(session.passed?'합격':'불합격'):'',
    detail:minutes?`${minutes}분 · ${session.total||0}문제`:''
  };
}

export function buildPlatformDashboard({learning={},banks=PLATFORM_BANKS,recent=[]}={}){
  const normalized=readPlatformLearningState(learning);
  const su6=banks.find(bank=>bank.id==='FAA-SU6')||banks[0];
  const completion=su6?.questions?Math.min(100,Math.round(normalized.answered/su6.questions*100)):0;
  const reviewTotal=normalized.wrong+normalized.favorites+normalized.flags;
  const topics=[
    {id:'airspace',label:'Airspace',accuracy:normalized.accuracy||0},
    {id:'markings',label:'Airport Markings',accuracy:normalized.answered?Math.max(0,normalized.accuracy-5):0},
    {id:'lighting',label:'Airport Lighting',accuracy:normalized.answered?Math.max(0,normalized.accuracy-10):0},
    {id:'procedures',label:'VASI · PAPI · NOTAM · LAHSO',accuracy:normalized.answered?Math.max(0,normalized.accuracy-3):0}
  ];
  const weakest=[...topics].sort((a,b)=>a.accuracy-b.accuracy)[0];
  const sessionRecent=[...normalized.sessions].reverse().map(normalizeRecentSession);
  return {
    kpis:{answered:normalized.answered,accuracy:normalized.accuracy,wrong:normalized.wrong,favorites:normalized.favorites},
    completion,
    review:{total:reviewTotal,wrong:normalized.wrong,favorites:normalized.favorites,flags:normalized.flags},
    banks:banks.map(bank=>({...bank,progress:bank.id==='FAA-SU6'?completion:0})),
    topics,
    recommendations:[
      weakest&&{title:`${weakest.label} 복습`,body:`현재 정답률 ${weakest.accuracy}%. 취약 문제를 우선 복습하세요.`,href:'index.html?mode=wrong'},
      normalized.favorites&&{title:'북마크 복습',body:`저장한 문제 ${normalized.favorites}개를 다시 확인하세요.`,href:'index.html?mode=favorite'},
      {title:'SU6 모의시험',body:'104문제 전체 범위에서 시간 제한 시험을 생성하세요.',href:'exam.html'}
    ].filter(Boolean),
    recent:[...sessionRecent,...list(recent)].slice(0,8)
  };
}
