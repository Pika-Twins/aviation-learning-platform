import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDueReviewPlan,buildReviewSchedule,scheduleAnswer} from '../js/platform-spaced-repetition.js';

const now=Date.parse('2026-07-28T00:00:00Z');
const state={answers:{q1:{correct:false,answeredAt:'2026-07-26T00:00:00Z'},q2:{correct:true,answeredAt:'2026-07-20T00:00:00Z'},q3:{correct:true,answeredAt:'2026-07-27T00:00:00Z'}},favorites:['q3'],flags:[]};

test('uses shorter interval after an incorrect answer',()=>{const item=scheduleAnswer('q1',state.answers.q1,now);assert.equal(item.intervalDays,1)});
test('builds due schedule ordered by due date',()=>{const rows=buildReviewSchedule(state,now);assert.equal(rows[0].questionId,'q1');assert.equal(rows.filter(row=>row.due).length,2)});
test('builds spaced review URL with due question ids',()=>{const plan=buildDueReviewPlan(state,{now,limit:10});assert.equal(plan.count,2);assert.match(plan.href,/mode=spaced/);assert.match(plan.href,/q1/)});
test('favorites receive an earlier review interval',()=>{const rows=buildReviewSchedule(state,now);assert.equal(rows.find(row=>row.questionId==='q3').intervalDays,3)});
