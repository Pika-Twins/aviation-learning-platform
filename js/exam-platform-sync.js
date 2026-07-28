import { normalizeLearningState } from './platform-learning-store.js';

const unique=values=>[...new Set(values.filter(Boolean))];

export function applyExamRecordToPlatformState(state,record,{bankId='faa-atp-su6'}={}){
  if(!record?.result?.rows)throw new Error('valid exam record is required');
  const current=normalizeLearningState(state);
  const questionMap=new Map((record.questionIds||[]).map((id,index)=>[id,index]));
  const answers={...current.answers};
  let wrong=[...current.wrong];

  for(const row of record.result.rows){
    const source=record.answers?.[row.questionId]||{};
    answers[row.questionId]={
      correct:Boolean(row.correct),
      selected:row.selected,
      bankId,
      topic:record.settings?.chapterId||record.settings?.subjectId||'exam',
      durationMs:0,
      answeredAt:source.answeredAt||record.submittedAt
    };
    wrong=row.correct?wrong.filter(id=>id!==row.questionId):unique([...wrong,row.questionId]);
  }

  const session={
    id:record.id,
    type:'exam',
    bankId,
    startedAt:record.startedAt,
    completedAt:record.submittedAt,
    score:record.result.percentage,
    passed:Boolean(record.result.passed),
    total:record.result.total,
    correct:record.result.correctCount,
    wrong:record.result.wrongCount,
    unanswered:record.result.unansweredCount,
    durationSeconds:record.result.elapsedSeconds,
    questionIds:[...questionMap.keys()]
  };

  return normalizeLearningState({
    ...current,
    answers,
    wrong,
    flags:unique([...current.flags,...(record.flagged||[])]),
    sessions:[...current.sessions,session].slice(-100),
    resume:{...current.resume,exam:null},
    updatedAt:record.submittedAt
  });
}

export function createActiveExamResume(session){
  if(!session||session.status!=='active')return null;
  return {
    sessionId:session.id,
    currentIndex:session.currentIndex||0,
    questionIds:(session.questions||[]).map(question=>question.id),
    startedAt:session.startedAt,
    durationSeconds:session.durationSeconds,
    updatedAt:session.lastSavedAt||new Date().toISOString()
  };
}
