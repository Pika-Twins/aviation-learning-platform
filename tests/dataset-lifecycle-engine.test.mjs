import test from 'node:test';
import assert from 'node:assert/strict';
import {compareDatasetVersions,parseDatasetVersion,rollbackDataset,summarizeSnapshot,validateNextDatasetVersion} from '../js/dataset-lifecycle-engine.js';

test('parses and compares semantic versions',()=>{
  assert.equal(parseDatasetVersion('1.2.3').minor,2);
  assert.ok(compareDatasetVersions('1.2.0','1.1.9')>0);
  assert.equal(parseDatasetVersion('v1.2.3'),null);
});

test('rejects duplicate and non-incrementing versions',()=>{
  assert.equal(validateNextDatasetVersion('1.0.0',{currentVersion:'1.0.0'}).valid,false);
  assert.equal(validateNextDatasetVersion('1.1.0',{currentVersion:'1.0.0',history:[{version:'1.1.0'}]}).valid,false);
  assert.equal(validateNextDatasetVersion('1.2.0',{currentVersion:'1.1.0'}).valid,true);
});

test('summarizes snapshots and rolls back without mutating source',()=>{
  const snapshot={id:'s1',createdAt:'2026-01-01T00:00:00Z',bank:{dataset:{version:'1.0.0'},questions:[{id:'Q1'}],subjects:[],chapters:[]}};
  assert.equal(summarizeSnapshot(snapshot).questionCount,1);
  const current={dataset:{version:'1.1.0'},questions:[{id:'Q2'}]};
  const result=rollbackDataset({currentBank:current,snapshot,actor:'Admin',rolledBackAt:'2026-01-02T00:00:00Z'});
  assert.equal(result.bank.dataset.version,'1.0.0');
  assert.equal(result.bank.questions[0].id,'Q1');
  assert.equal(current.questions[0].id,'Q2');
  assert.equal(result.history[0].type,'rollback');
});
