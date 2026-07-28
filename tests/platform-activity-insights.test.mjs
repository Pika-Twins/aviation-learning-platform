import test from 'node:test';
import assert from 'node:assert/strict';
import {buildActivityHeatmap,buildSessionTimeline,calculateStudyStreak,collectActivityDays} from '../js/platform-activity-insights.js';

const state={answers:{q1:{answeredAt:'2026-07-26T10:00:00Z'},q2:{answeredAt:'2026-07-27T10:00:00Z'},q3:{answeredAt:'2026-07-28T10:00:00Z'}},sessions:[{id:'exam-1',type:'exam',completedAt:'2026-07-28T11:00:00Z',score:80,passed:true,total:10,durationSeconds:600}]};

test('collects daily activity from answers and sessions',()=>{const days=collectActivityDays(state);assert.equal(days['2026-07-28'],11);assert.equal(days['2026-07-27'],1)});
test('calculates current and longest study streak',()=>{const streak=calculateStudyStreak(state,new Date('2026-07-28T12:00:00Z').getTime());assert.equal(streak.current,3);assert.equal(streak.longest,3);assert.equal(streak.activeDays,3)});
test('builds a bounded heatmap with activity levels',()=>{const rows=buildActivityHeatmap(state,new Date('2026-07-28T12:00:00Z').getTime(),3);assert.deepEqual(rows.map(row=>row.date),['2026-07-26','2026-07-27','2026-07-28']);assert.equal(rows.at(-1).level,2)});
test('maps sessions into a recent timeline',()=>{const timeline=buildSessionTimeline(state);assert.equal(timeline[0].title,'모의시험');assert.equal(timeline[0].score,'80%');assert.equal(timeline[0].status,'합격')});
