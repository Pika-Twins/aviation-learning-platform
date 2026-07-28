import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAchievementSummary,buildDailyGoal,evaluateAchievements} from '../js/platform-achievement-engine.js';

const now=Date.parse('2026-07-28T12:00:00Z');

test('tracks daily question goal from answer activity',()=>{
  const state={answers:{q1:{answeredAt:'2026-07-28T01:00:00Z'},q2:{answeredAt:'2026-07-28T02:00:00Z'}}};
  const goal=buildDailyGoal(state,5,now);
  assert.equal(goal.count,2);
  assert.equal(goal.remaining,3);
  assert.equal(goal.progress,40);
});

test('unlocks cumulative and exam achievements',()=>{
  const answers=Object.fromEntries(Array.from({length:104},(_,index)=>[`q${index}`,{answeredAt:'2026-07-28T01:00:00Z'}]));
  const state={answers,sessions:[{type:'exam',passed:true,score:100,completedAt:'2026-07-28T03:00:00Z'}]};
  const achievements=evaluateAchievements(state,now);
  assert.equal(achievements.find(item=>item.id==='hundred').unlocked,true);
  assert.equal(achievements.find(item=>item.id==='first-pass').unlocked,true);
  assert.equal(achievements.find(item=>item.id==='perfect-exam').unlocked,true);
  assert.equal(achievements.find(item=>item.id==='su6-complete').unlocked,true);
});

test('returns achievement and daily goal summary',()=>{
  const summary=buildAchievementSummary({answers:{q1:{answeredAt:'2026-07-28T01:00:00Z'}}},1,now);
  assert.equal(summary.dailyGoal.complete,true);
  assert.ok(summary.unlocked>=1);
  assert.equal(summary.total,7);
});
