import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSu6Scope,evaluateSu6Coverage} from '../js/su6-content-scope.js';

const manifest={targetQuestions:104,prefix:'FAA-ATP-SU6-',sections:[
  {code:'6.1',start:1,end:35},{code:'6.2',start:36,end:56},{code:'6.3',start:57,end:86},{code:'6.4',start:87,end:91},
  {code:'6.5',start:92,end:94},{code:'6.6',start:95,end:99},{code:'6.7',start:100,end:103},{code:'6.8',start:104,end:104}
]};

test('builds the complete 104-question SU6 scope',()=>{
  const scope=buildSu6Scope(manifest);
  assert.equal(scope.complete,true);
  assert.equal(scope.allIds.length,104);
  assert.equal(scope.allIds[0],'FAA-ATP-SU6-001');
  assert.equal(scope.allIds.at(-1),'FAA-ATP-SU6-104');
});

test('reports coverage by SU6 section',()=>{
  const datasets=[{questions:[{id:'FAA-ATP-SU6-001'},{id:'FAA-ATP-SU6-036'},{id:'FAA-ATP-SU6-104'}]}];
  const coverage=evaluateSu6Coverage(manifest,datasets);
  assert.equal(coverage.uniqueQuestions,3);
  assert.equal(coverage.sections[0].present,1);
  assert.equal(coverage.sections[1].present,1);
  assert.equal(coverage.sections[7].completionRate,100);
  assert.equal(coverage.missing.length,101);
});

test('blocks duplicate or out-of-scope IDs',()=>{
  const datasets=[{questions:[{id:'FAA-ATP-SU6-001'},{id:'FAA-ATP-SU6-001'},{id:'FAA-ATP-SU6-105'}]}];
  const coverage=evaluateSu6Coverage(manifest,datasets);
  assert.deepEqual(coverage.duplicates,['FAA-ATP-SU6-001']);
  assert.deepEqual(coverage.unexpected,['FAA-ATP-SU6-105']);
  assert.equal(coverage.ready,false);
});
