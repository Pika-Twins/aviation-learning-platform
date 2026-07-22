import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { normalizeImportPayload, validateImportContract, createImportContractReport } from '../js/import-contract.js';

const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/import-contract-valid.json', import.meta.url), 'utf8'));

test('normalizes array and envelope payloads', () => {
  const arrayPayload = normalizeImportPayload(fixture.questions);
  assert.equal(arrayPayload.questions.length, 1);
  assert.equal(arrayPayload.contractVersion, '1.0.0');
  const envelope = normalizeImportPayload(fixture);
  assert.equal(envelope.source.authority, 'FAA');
});

test('accepts a complete bilingual FAA fixture', () => {
  const result = validateImportContract(fixture);
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test('rejects duplicate ids and missing answer contracts', () => {
  const question = structuredClone(fixture.questions[0]);
  delete question.answer;
  const result = validateImportContract({ questions: [question, structuredClone(question)] });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(message => message.includes('중복 ID')));
  assert.ok(result.errors.some(message => message.includes('correctChoice')));
});

test('creates a stable import report with staging classifications', () => {
  const report = createImportContractReport(fixture, [
    { classification: 'new' },
    { classification: 'review' },
    { classification: 'review' }
  ]);
  assert.equal(report.type, 'alp-import-contract-report');
  assert.equal(report.counts.questions, 1);
  assert.equal(report.counts.review, 2);
  assert.equal(report.valid, true);
});
