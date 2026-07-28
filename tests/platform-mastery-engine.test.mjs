import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMasterySummary,buildMasteryStudyUrl,buildTopicMastery} from '../js/platform-mastery-engine.js';

const now=Date.parse('2026-07-28T00:00:00Z');
const state={answers:{q1:{correct:true,topic:'Airspace',answeredAt:'2026-07-27T00:00:00Z'},q2:{correct:true,topic:'Airspace',answeredAt:'2026-07-26T00:00:00Z'},q3:{correct:false,topic:'Lighting',answeredAt:'2026-07-10T00:00:00Z'}},wrong:['q3'],favorites:[],flags:['q3']};

test('calculates topic mastery from accuracy coverage recency and review health',()=>{const rows=buildTopicMastery(state,{now});const airspace=rows.find(row=>row.topic==='Airspace'),lighting=rows.find(row=>row.topic==='Lighting');assert.equal(airspace.score>lighting.score,true);assert.equal(lighting.level,'weak')});
test('builds weighted readiness summary',()=>{const summary=buildMasterySummary(state,{now});assert.equal(summary.totalTopics,2);assert.equal(summary.weak>=1,true);assert.equal(summary.readiness>=0&&summary.readiness<=100,true)});
test('builds focused mastery study URL',()=>{const summary=buildMasterySummary(state,{now});const href=buildMasteryStudyUrl(summary);assert.match(href,/mode=mastery/);assert.match(href,/q3/)});
