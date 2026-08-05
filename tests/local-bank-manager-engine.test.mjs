import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {analyzeLocalBank,replaceLocalBank,removeLocalBank,restoreBankSnapshot,buildBankExport,LOCAL_BANK_SNAPSHOT_KEY} from '../js/local-bank-manager-engine.js';
import {LOCAL_QUESTION_BANK_KEY} from '../js/content-loader.js';

class MemoryStorage{constructor(){this.map=new Map()}getItem(key){return this.map.has(key)?this.map.get(key):null}setItem(key,value){this.map.set(key,String(value))}removeItem(key){this.map.delete(key)}}
const sample=JSON.parse(fs.readFileSync(new URL('../data/questions.json',import.meta.url),'utf8'));

test('analyzes a valid local bank and status counts',()=>{const result=analyzeLocalBank(sample);assert.equal(result.valid,true);assert.equal(result.summary.questions,sample.questions.length);assert.ok(result.summary.active>0)});
test('counts retired canonical questions in the archived UI bucket',()=>{const retired={...sample,questions:sample.questions.map((question,index)=>({...question,status:index===0?'retired':question.status}))};const result=analyzeLocalBank(retired);assert.equal(result.valid,true);assert.equal(result.summary.archived,1);assert.equal(result.summary.active+result.summary.draft+result.summary.archived,result.summary.questions)});
test('rejects duplicate IDs before replacement',()=>{const duplicate={...sample,questions:[...sample.questions,sample.questions[0]]};const storage=new MemoryStorage();assert.throws(()=>replaceLocalBank(duplicate,storage));assert.equal(storage.getItem(LOCAL_QUESTION_BANK_KEY),null)});
test('replace, remove and snapshot restore preserve the previous bank',()=>{const storage=new MemoryStorage();replaceLocalBank(sample,storage);const changed={...sample,dataset:{...sample.dataset,id:'changed-bank'}};replaceLocalBank(changed,storage);assert.ok(storage.getItem(LOCAL_BANK_SNAPSHOT_KEY));removeLocalBank(storage);assert.equal(storage.getItem(LOCAL_QUESTION_BANK_KEY),null);const restored=restoreBankSnapshot(storage);assert.equal(restored.bank.dataset.id,'changed-bank')});
test('builds a standalone canonical bank export',()=>{const output=buildBankExport(sample);assert.match(output.fileName,/\.json$/);assert.equal(JSON.parse(output.content).questions.length,sample.questions.length)});
