import test from 'node:test';
import assert from 'node:assert/strict';
import { withinDays, collectAttempts, buildExamTrend, groupPerformance, toAnalyticsCsv } from '../js/analytics-drilldown.js';

const now = new Date('2026-07-22T12:00:00Z');

test('filters attempts by selected period', () => {
  const records=[{questionId:'Q1',history:[{at:'2026-07-22T01:00:00Z',correct:true},{at:'2026-06-01T01:00:00Z',correct:false}]}];
  assert.equal(withinDays('2026-07-22T01:00:00Z',7,now),true);
  assert.equal(collectAttempts(records,7,now).length,1);
  assert.equal(collectAttempts(records,'all',now).length,2);
});

test('builds chronological exam trend', () => {
  const rows=buildExamTrend([
    {submittedAt:'2026-07-20T00:00:00Z',result:{percentage:80,passed:true}},
    {submittedAt:'2026-07-18T00:00:00Z',result:{percentage:60,passed:false}}
  ],30,now);
  assert.deepEqual(rows.map(row=>row.score),[60,80]);
});

test('groups performance and exports csv', () => {
  const map=new Map([['Q1',{subjectId:'LAW',chapterId:'AIR'}]]);
  const attempts=[{questionId:'Q1',at:'2026-07-22',correct:true,mode:'study'}];
  assert.deepEqual(groupPerformance(attempts,map,'subjectId'),[{id:'LAW',total:1,correct:1,score:100}]);
  const csv=toAnalyticsCsv({attempts,exams:[{at:'2026-07-22',score:80,passed:true}],questionMap:map});
  assert.match(csv,/subjectId/);
  assert.match(csv,/LAW/);
  assert.match(csv,/80/);
});
