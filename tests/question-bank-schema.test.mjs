import test from 'node:test';
import assert from 'node:assert/strict';
import {QUESTION_PROFILES,validateCanonicalQuestion,validateQuestionBank,createQuestionLookup,chunkQuestionBank,estimateSerializedBytes} from '../js/question-bank-schema.js';
import {createSyntheticQuestionBank} from '../scripts/lib/synthetic-question-bank.mjs';

const bank=createSyntheticQuestionBank(12,{subjectCount:2,chaptersPerSubject:2});

test('strict bank profile validates the frozen bilingual schema',()=>{const result=validateQuestionBank(bank);assert.equal(result.valid,true);assert.deepEqual(result.counts,{subjects:2,chapters:4,questions:12,active:12})});
test('import profile accepts a single-language draft while bank profile blocks it',()=>{const question=structuredClone(bank.questions[0]);question.content.ko={question:'',choices:[],explanation:''};delete question.difficulty;const draft=validateCanonicalQuestion(question,{profile:QUESTION_PROFILES.IMPORT,label:question.id});const strict=validateCanonicalQuestion(question,{profile:QUESTION_PROFILES.BANK,label:question.id});assert.equal(draft.valid,true);assert.equal(strict.valid,false);assert.ok(strict.errors.some(row=>row.includes('content.ko')))});
test('strict validation rejects taxonomy drift, duplicates, and bilingual choice mismatch',()=>{const invalid=structuredClone(bank);invalid.questions[1].id=invalid.questions[0].id;invalid.questions[2].chapterId='MISSING';invalid.questions[3].content.ko.choices.pop();const result=validateQuestionBank(invalid);assert.equal(result.valid,false);assert.ok(result.errors.some(row=>row.includes('duplicate id')));assert.ok(result.errors.some(row=>row.includes('chapterId')));assert.ok(result.errors.some(row=>row.includes('보기 수')))});
test('lookup, byte estimation, and chunking preserve every question',()=>{const lookup=createQuestionLookup(bank),chunks=chunkQuestionBank(bank,{maxQuestions:5});assert.equal(lookup.size,12);assert.equal(chunks.length,3);assert.equal(chunks.flatMap(row=>row.questions).length,12);assert.ok(estimateSerializedBytes(bank)>1000)});
