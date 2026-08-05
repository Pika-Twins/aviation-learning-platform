import test from 'node:test';
import assert from 'node:assert/strict';
import {createSyntheticQuestionBank,createSyntheticLearningState} from '../scripts/lib/synthetic-question-bank.mjs';
import {validateQuestionBank,createQuestionLookup,chunkQuestionBank,estimateSerializedBytes} from '../js/question-bank-schema.js';
import {QuestionEngine} from '../js/question-engine.js';
import {buildSearchIndex,searchIndex} from '../js/search-engine.js';
import {selectExamQuestions} from '../js/exam-selection.js';
import {buildLocalEditionBackup,LOCAL_EDITION_BACKUP_MAX_BYTES} from '../js/local-edition-backup-engine.js';

for(const count of [1000,5000,10000])test(`Local Edition preserves operations at ${count} questions`,()=>{const bank=createSyntheticQuestionBank(count),validation=validateQuestionBank(bank),engine=new QuestionEngine(bank),lookup=createQuestionLookup(bank),index=buildSearchIndex({bank}),results=searchIndex(index,'Synthetic aviation question',{limit:20,types:['question']}),exam=selectExamQuestions({questions:engine.questions,count:100,random:()=>0.25}),chunks=chunkQuestionBank(bank,{maxQuestions:1000}),backup=buildLocalEditionBackup({learning:createSyntheticLearningState(bank),questionBank:bank,exportedAt:'2026-08-05T00:00:00.000Z'});assert.equal(validation.valid,true);assert.equal(engine.errors.length,0);assert.equal(engine.questions.length,count);assert.equal(lookup.size,count);assert.equal(index.length,count);assert.equal(results.length,20);assert.equal(exam.length,100);assert.equal(new Set(exam.map(row=>row.id)).size,100);assert.equal(chunks.flatMap(row=>row.questions).length,count);assert.equal(Object.keys(backup.learning.answers).length,count);assert.equal(backup.questionBank.questions.length,count);assert.ok(estimateSerializedBytes(backup)<LOCAL_EDITION_BACKUP_MAX_BYTES)});
