import test from 'node:test';
import assert from 'node:assert/strict';
import {buildGoldenEvidenceDashboard,filterGoldenEvidenceRows} from '../js/golden-evidence-dashboard.js';

test('builds batch evidence summaries',()=>{
  const model=buildGoldenEvidenceDashboard({total:2,ready:1,readyRate:50,pendingMedia:1,rows:[
    {questionId:'Q-001',file:'batch-a.json',ready:true,score:100,missing:[],pendingMedia:[]},
    {questionId:'Q-002',file:'batch-a.json',ready:false,score:67,missing:[{key:'reference',label:'규정·참고자료'}],pendingMedia:['figure-1']}
  ]});
  assert.equal(model.summary.blocked,1);
  assert.equal(model.batches[0].readyRate,50);
  assert.equal(model.batches[0].pendingMedia,1);
  assert.equal(model.batches[0].missingCounts['규정·참고자료'],1);
});

test('filters evidence rows by blocker type',()=>{
  const rows=[
    {ready:true,missing:[],pendingMedia:[]},
    {ready:false,missing:[{key:'reference',label:'규정·참고자료'}],pendingMedia:[]},
    {ready:false,missing:[],pendingMedia:['figure-1']}
  ];
  assert.equal(filterGoldenEvidenceRows(rows,'blocked').length,2);
  assert.equal(filterGoldenEvidenceRows(rows,'reference').length,1);
  assert.equal(filterGoldenEvidenceRows(rows,'media').length,1);
});
