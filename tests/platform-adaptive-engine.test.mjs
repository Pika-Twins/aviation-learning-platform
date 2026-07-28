import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAdaptivePlan,buildTopicWeakness,rankAdaptiveQuestions} from '../js/platform-adaptive-engine.js';

const state={answers:{q1:{correct:false,topic:'Airspace',answeredAt:'2026-07-01T00:00:00Z'},q2:{correct:true,topic:'Airspace',answeredAt:'2026-07-20T00:00:00Z'},q3:{correct:false,topic:'Lighting',answeredAt:'2026-07-27T00:00:00Z'}},wrong:['q1','q3'],favorites:['q2'],flags:['q3']};

test('calculates topic weakness from answer history',()=>{const rows=buildTopicWeakness(state);assert.equal(rows[0].total>=1,true);assert.equal(rows.some(row=>row.topic==='Airspace'),true)});
test('ranks wrong and flagged questions in the adaptive queue',()=>{const rows=rankAdaptiveQuestions(state,3),topIds=rows.slice(0,2).map(row=>row.questionId);assert.equal(rows.length,3);assert.equal(topIds.includes('q1'),true);assert.equal(topIds.includes('q3'),true)});
test('builds adaptive study URL and summary',()=>{const plan=buildAdaptivePlan(state,{limit:10});assert.equal(plan.count,3);assert.match(plan.href,/mode=adaptive/);assert.equal(plan.topics.length>0,true)});
