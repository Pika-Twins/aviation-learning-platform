import {normalizeLearningState} from './platform-learning-store.js';
import {calculateStudyStreak,collectActivityDays} from './platform-activity-insights.js';

export const DEFAULT_DAILY_GOAL=20;

const definitions=[
  {id:'first-answer',icon:'✈️',title:'첫 이륙',description:'첫 문제를 풀었습니다.',target:1,metric:'answered'},
  {id:'twenty-five',icon:'🧭',title:'항로 진입',description:'누적 25문제를 풀었습니다.',target:25,metric:'answered'},
  {id:'hundred',icon:'🏅',title:'100 Questions',description:'누적 100문제를 풀었습니다.',target:100,metric:'answered'},
  {id:'first-pass',icon:'✅',title:'첫 합격',description:'모의시험에 처음 합격했습니다.',target:1,metric:'passedExams'},
  {id:'perfect-exam',icon:'💯',title:'Perfect Score',description:'모의시험에서 100점을 달성했습니다.',target:1,metric:'perfectExams'},
  {id:'seven-streak',icon:'🔥',title:'7 Day Streak',description:'7일 연속 학습했습니다.',target:7,metric:'longestStreak'},
  {id:'su6-complete',icon:'🎓',title:'SU6 Complete',description:'SU6 104문제를 모두 풀었습니다.',target:104,metric:'answered'}
];

function todayKey(now=Date.now()){
  const date=new Date(now),pad=value=>String(value).padStart(2,'0');
  return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`;
}

export function buildAchievementMetrics(state={},now=Date.now()){
  const current=normalizeLearningState(state),sessions=current.sessions||[],streak=calculateStudyStreak(current,now);
  return {
    answered:Object.keys(current.answers).length,
    passedExams:sessions.filter(session=>session.type==='exam'&&session.passed).length,
    perfectExams:sessions.filter(session=>session.type==='exam'&&Number(session.score)===100).length,
    longestStreak:streak.longest
  };
}

export function evaluateAchievements(state={},now=Date.now()){
  const metrics=buildAchievementMetrics(state,now);
  return definitions.map(item=>{
    const value=Math.max(0,Number(metrics[item.metric])||0),unlocked=value>=item.target;
    return {...item,value,unlocked,progress:Math.min(100,Math.round(value/item.target*100))};
  });
}

export function buildDailyGoal(state={},goal=DEFAULT_DAILY_GOAL,now=Date.now()){
  const target=Math.max(1,Math.round(Number(goal)||DEFAULT_DAILY_GOAL));
  const count=collectActivityDays(state)[todayKey(now)]||0;
  return {target,count,remaining:Math.max(0,target-count),complete:count>=target,progress:Math.min(100,Math.round(count/target*100))};
}

export function buildAchievementSummary(state={},goal=DEFAULT_DAILY_GOAL,now=Date.now()){
  const achievements=evaluateAchievements(state,now),dailyGoal=buildDailyGoal(state,goal,now);
  return {achievements,dailyGoal,unlocked:achievements.filter(item=>item.unlocked).length,total:achievements.length};
}
