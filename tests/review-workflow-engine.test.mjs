import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReviewRows, calculateCompleteness, summarizeReview, transitionReview } from '../js/review-workflow-engine.js';

const completeQuestion={id:'Q1',subjectId:'LAW',chapterId:'AIR',learningObjective:'Identify airspace',content:{ko:{question:'질문',choices:['1','2','3','4'],explanation:'해설'},en:{question:'Question',choices:['1','2','3','4'],explanation:'Explanation'}},answer:{correctChoice:0},tags:['airspace'],status:'draft'};

test('calculates complete review readiness',()=>{assert.equal(calculateCompleteness(completeQuestion),100);});
test('records workflow transitions with history',()=>{const store=transitionReview({},'Q1','in-review',{reviewer:'A',note:'check',at:'2026-01-01T00:00:00Z'});assert.equal(store.Q1.state,'in-review');assert.equal(store.Q1.history[0].from,'draft');assert.equal(store.Q1.history[0].to,'in-review');});
test('summarizes approval and readiness rates',()=>{const rows=buildReviewRows([completeQuestion],{Q1:{state:'approved'}});const summary=summarizeReview(rows);assert.equal(summary.approved,1);assert.equal(summary.approvalRate,100);assert.equal(summary.readyRate,100);});
