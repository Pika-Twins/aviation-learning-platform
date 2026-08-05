import test from 'node:test';
import assert from 'node:assert/strict';
import {QUESTION_BANK_CONTRACT,assessQuestionBankCompatibility,validateFrozenQuestionBank,buildQuestionBankContractSummary} from '../js/question-bank-contract.js';
import {generateSyntheticQuestionBank} from '../scripts/lib/synthetic-question-bank.mjs';

test('frozen v1 contract accepts a complete canonical bank',()=>{
  const bank=generateSyntheticQuestionBank({questionCount:12});
  const validation=validateFrozenQuestionBank(bank),summary=buildQuestionBankContractSummary(bank);
  assert.equal(validation.valid,true);
  assert.equal(validation.compatibility.exact,true);
  assert.equal(summary.questions,12);
  assert.equal(summary.valid,true);
  assert.deepEqual(QUESTION_BANK_CONTRACT.testedQuestionCounts,[1000,5000,10000]);
});

test('schema compatibility is exact-version-only',()=>{
  assert.equal(assessQuestionBankCompatibility({schemaVersion:'1.0.0'}).supported,true);
  assert.equal(assessQuestionBankCompatibility({schemaVersion:'1.0.1'}).reason,'future-version');
  assert.equal(assessQuestionBankCompatibility({schemaVersion:'0.9.0'}).reason,'major-version-mismatch');
  assert.equal(assessQuestionBankCompatibility({}).reason,'missing-or-invalid-version');
});

test('frozen contract rejects missing canonical provenance and revision fields',()=>{
  const bank=generateSyntheticQuestionBank({questionCount:3});
  delete bank.dataset.title.ko;
  delete bank.questions[0].bank;
  delete bank.questions[1].source.reference;
  bank.questions[2].revision.version=0;
  const validation=validateFrozenQuestionBank(bank);
  assert.equal(validation.valid,false);
  assert.ok(validation.errors.some(error=>error.includes('dataset.title.ko')));
  assert.ok(validation.errors.some(error=>error.includes('bank is required')));
  assert.ok(validation.errors.some(error=>error.includes('source.reference is required')));
  assert.ok(validation.errors.some(error=>error.includes('revision.version')));
});
