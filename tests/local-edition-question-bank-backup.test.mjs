import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildLocalEditionBackup,LOCAL_EDITION_QUESTION_BANK_KEY,restoreLocalEditionBackup,validateLocalEditionBackup} from '../js/local-edition-backup-engine.js';

const bank=JSON.parse(fs.readFileSync(new URL('../data/questions.json',import.meta.url),'utf8'));
class MemoryStorage{constructor(){this.map=new Map()}getItem(key){return this.map.get(key)??null}setItem(key,value){this.map.set(key,String(value))}removeItem(key){this.map.delete(key)}}

test('Local Edition v2 backup contains the imported question bank and exam history',()=>{
  const payload=buildLocalEditionBackup({learning:{answers:{Q1:{correct:false}},wrong:['Q1']},questionBank:bank,auxiliary:{study:{answers:{}},examHistory:[{id:'exam-1'}]},exportedAt:'2026-08-05T00:00:00.000Z'});
  assert.equal(payload.schemaVersion,2);assert.equal(payload.questionBank.dataset.id,bank.dataset.id);assert.equal(payload.summary.questions,bank.questions.length);assert.equal(payload.summary.activeQuestions,bank.questions.length);assert.equal(payload.summary.examHistory,1);
  const validation=validateLocalEditionBackup(payload);assert.equal(validation.valid,true);assert.equal(validation.questionBankMode,'replace');assert.equal(validation.auxiliaryMode,'replace');
});

test('restores the question bank, learning data, CBT state, and exam history together',()=>{
  const storage=new MemoryStorage(),payload=buildLocalEditionBackup({learning:{answers:{Q1:{correct:false}},wrong:['Q1']},questionBank:bank,auxiliary:{study:{wrongIds:['Q1']},examHistory:[{id:'exam-1'}],learningRecords:{Q1:{attempts:1}}}});
  const result=restoreLocalEditionBackup(payload,storage);assert.equal(result.questionBankRestored,true);assert.equal(result.auxiliaryRestored,true);assert.equal(JSON.parse(storage.getItem(LOCAL_EDITION_QUESTION_BANK_KEY)).questions.length,bank.questions.length);assert.deepEqual(JSON.parse(storage.getItem('alp.platform.state.v2')).wrong,['Q1']);assert.deepEqual(JSON.parse(storage.getItem('alp-v0.2-state')).wrongIds,['Q1']);assert.equal(JSON.parse(storage.getItem('alp-exam-history-v1'))[0].id,'exam-1');assert.equal(JSON.parse(storage.getItem('alp-learning-records-v1')).Q1.attempts,1);
});

test('an explicit empty v2 bank removes the current local bank and empty auxiliary records',()=>{
  const storage=new MemoryStorage();storage.setItem(LOCAL_EDITION_QUESTION_BANK_KEY,JSON.stringify(bank));storage.setItem('alp-exam-history-v1',JSON.stringify([{id:'old'}]));
  restoreLocalEditionBackup(buildLocalEditionBackup({learning:{},questionBank:null}),storage);assert.equal(storage.getItem(LOCAL_EDITION_QUESTION_BANK_KEY),null);assert.equal(storage.getItem('alp-exam-history-v1'),null);
});

test('older backups preserve the current local question bank and detailed records',()=>{
  const storage=new MemoryStorage();storage.setItem(LOCAL_EDITION_QUESTION_BANK_KEY,JSON.stringify(bank));storage.setItem('alp-exam-history-v1',JSON.stringify([{id:'existing'}]));
  const v1={type:'alp-local-edition-backup',schemaVersion:1,exportedAt:'2026-08-05T00:00:00.000Z',learning:{answers:{}},settings:{},recent:[]};
  const result=restoreLocalEditionBackup(v1,storage);assert.equal(result.validation.valid,true);assert.equal(result.validation.questionBankMode,'preserve');assert.equal(result.validation.auxiliaryMode,'preserve');assert.equal(JSON.parse(storage.getItem(LOCAL_EDITION_QUESTION_BANK_KEY)).dataset.id,bank.dataset.id);assert.equal(JSON.parse(storage.getItem('alp-exam-history-v1'))[0].id,'existing');
});

test('rejects a backup containing an invalid question bank',()=>{
  const payload={type:'alp-local-edition-backup',schemaVersion:2,exportedAt:'2026-08-05T00:00:00.000Z',learning:{answers:{}},settings:{},recent:[],questionBank:{...bank,schemaVersion:'9.0.0'},auxiliary:{}};
  const result=validateLocalEditionBackup(payload);assert.equal(result.valid,false);assert.ok(result.errors.some(message=>message.includes('문제은행 백업')));
});
