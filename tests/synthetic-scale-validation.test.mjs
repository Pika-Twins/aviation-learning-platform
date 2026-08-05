import test from 'node:test';
import assert from 'node:assert/strict';
import {generateSyntheticQuestionBank,summarizeSyntheticBank} from '../scripts/lib/synthetic-question-bank.mjs';
import {runQuestionBankScaleScenario} from '../scripts/lib/question-bank-scale-scenario.mjs';

test('synthetic generator is deterministic and includes media-linked lifecycle coverage',()=>{
  const first=generateSyntheticQuestionBank({questionCount:500,datasetId:'deterministic'}),second=generateSyntheticQuestionBank({questionCount:500,datasetId:'deterministic'});
  assert.deepEqual(first,second);
  const summary=summarizeSyntheticBank(first);
  assert.equal(summary.questions,500);
  assert.ok(summary.active>0);
  assert.ok(summary.draft>0);
  assert.ok(summary.retired>0);
  assert.equal(summary.mediaLinked,25);
});

test('1k scenario completes contract, filter, state, backup, and restore round trip',()=>{
  const bank=generateSyntheticQuestionBank({questionCount:1000,datasetId:'alp-scale-test-1000'});
  const result=runQuestionBankScaleScenario(bank);
  assert.equal(result.passed,true,result.errors.join('\n'));
  assert.equal(result.questionCount,1000);
  assert.equal(result.filters.active,result.activeCount);
  assert.equal(result.chunks,1);
  assert.equal(result.state.resumeCards,2);
  assert.ok(result.backupBytes>result.bankBytes);
});
