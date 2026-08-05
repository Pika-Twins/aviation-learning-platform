import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {describeQuestionBankSource,loadQuestionBank,LOCAL_QUESTION_BANK_KEY,readLocalQuestionBank} from '../js/content-loader.js';

const bundled=JSON.parse(fs.readFileSync(new URL('../data/questions.json',import.meta.url),'utf8'));
class MemoryStorage{constructor(value=null){this.map=new Map();if(value)this.setItem(LOCAL_QUESTION_BANK_KEY,JSON.stringify(value))}getItem(key){return this.map.get(key)??null}setItem(key,value){this.map.set(key,String(value))}removeItem(key){this.map.delete(key)}}
const fetchBundled=async path=>({ok:path==='data/questions.json',json:async()=>structuredClone(bundled)});

test('prefers a valid imported Local Edition question bank',async()=>{
  const local=structuredClone(bundled);local.dataset.id='local-e2e-bank';local.dataset.title={en:'Local E2E Bank',ko:'로컬 E2E 문제은행'};
  const storage=new MemoryStorage(local),loaded=await loadQuestionBank({fetchImpl:fetchBundled,storage});
  assert.equal(loaded.dataset.id,'local-e2e-bank');assert.equal(readLocalQuestionBank(storage).questions.length,bundled.questions.length);
  const source=describeQuestionBankSource(storage);assert.equal(source.type,'local');assert.equal(source.questionCount,bundled.questions.length);assert.equal(source.label,'로컬 E2E 문제은행');
});

test('falls back to the bundled bank when local storage is malformed or invalid',async()=>{
  const malformed=new MemoryStorage();malformed.setItem(LOCAL_QUESTION_BANK_KEY,'{broken');
  assert.equal((await loadQuestionBank({fetchImpl:fetchBundled,storage:malformed})).dataset.id,bundled.dataset.id);
  const invalid=new MemoryStorage({...bundled,schemaVersion:'9.0.0'});
  assert.equal(readLocalQuestionBank(invalid),null);assert.equal((await loadQuestionBank({fetchImpl:fetchBundled,storage:invalid})).dataset.id,bundled.dataset.id);
});
