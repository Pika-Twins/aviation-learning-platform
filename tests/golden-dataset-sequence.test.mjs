import test from 'node:test';
import assert from 'node:assert/strict';
import { parseGoldenQuestionNumber, compactNumberRanges, analyzeGoldenSequence } from '../js/golden-dataset-sequence.js';

test('parses FAA SU6 sequence numbers',()=>{
  assert.equal(parseGoldenQuestionNumber('FAA-ATP-SU6-001'),1);
  assert.equal(parseGoldenQuestionNumber('FAA-ATP-SU6-104'),104);
  assert.equal(parseGoldenQuestionNumber('FAA-ATP-OTHER-001'),null);
});

test('compacts number ranges',()=>{
  assert.deepEqual(compactNumberRanges([1,2,3,5,8,9]),['1-3','5','8-9']);
});

test('detects missing, duplicate, invalid, and out-of-range questions',()=>{
  const documents=[
    {file:'a.json',document:{questions:[{id:'FAA-ATP-SU6-001'},{id:'FAA-ATP-SU6-002'},{id:'BAD-ID'}]}},
    {file:'b.json',document:{questions:[{id:'FAA-ATP-SU6-002'},{id:'FAA-ATP-SU6-005'},{id:'FAA-ATP-SU6-105'}]}}
  ];
  const result=analyzeGoldenSequence(documents,{targetQuestions:5});
  assert.deepEqual(result.presentRanges,['1-2','5']);
  assert.deepEqual(result.missingNumbers,[3,4]);
  assert.deepEqual(result.missingRanges,['3-4']);
  assert.equal(result.duplicateIds[0].id,'FAA-ATP-SU6-002');
  assert.equal(result.invalidIds[0].id,'BAD-ID');
  assert.deepEqual(result.outOfRange,[105]);
  assert.equal(result.valid,false);
});
