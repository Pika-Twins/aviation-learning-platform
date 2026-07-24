import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGoldenOperationsModel } from '../js/golden-operations-dashboard-engine.js';

test('builds dashboard KPIs, grid, batches, and heatmap',()=>{
  const qualityReports=[{file:'batch.json',datasetId:'batch',summary:{questionErrors:0,warnings:2},results:[{id:'FAA-ATP-SU6-001',errors:[],warnings:['w']},{id:'FAA-ATP-SU6-002',errors:[],warnings:[]}]}];
  const authoringReports=[{file:'batch.json',batchId:'GOLDEN-BATCH-01',results:[{id:'FAA-ATP-SU6-001',complete:true,authored:true,reviewApproved:true,completionRate:100,missing:[]},{id:'FAA-ATP-SU6-002',complete:false,authored:false,skeleton:false,reviewApproved:false,completionRate:70,missing:['source.reference']}]}];
  const model=buildGoldenOperationsModel({qualityReports,authoringReports,targetQuestions:3});
  assert.equal(model.kpis.created,2);
  assert.equal(model.kpis.remaining,1);
  assert.equal(model.kpis.approved,1);
  assert.equal(model.batches[0].status,'authoring');
  assert.equal(model.grid[0].state,'approved');
  assert.equal(model.grid[1].state,'authoring');
  assert.equal(model.grid[2].state,'missing');
  assert.deepEqual(model.heatmap[0],{field:'source.reference',label:'출처 Reference',count:1});
});
