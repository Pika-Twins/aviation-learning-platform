import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectStorage, recoverCorruptStorage, safeParseJson, validateQuestionBankShape } from '../js/recovery-engine.js';

class MemoryStorage{constructor(entries={}){this.map=new Map(Object.entries(entries));}get length(){return this.map.size;}key(index){return [...this.map.keys()][index]??null;}getItem(key){return this.map.has(key)?this.map.get(key):null;}setItem(key,value){this.map.set(key,String(value));}removeItem(key){this.map.delete(key);}}

test('safeParseJson returns fallback on malformed JSON',()=>{const result=safeParseJson('{',{fallback:{ok:false}});assert.equal(result.ok,false);assert.deepEqual(result.value,{ok:false});});
test('inspectStorage reports corrupt ALP entries only',()=>{const storage=new MemoryStorage({'alp-good':'{"a":1}','alp-bad':'{','other':'{'});const rows=inspectStorage(storage);assert.equal(rows.length,2);assert.equal(rows.find(row=>row.key==='alp-bad').validJson,false);});
test('recoverCorruptStorage quarantines invalid JSON',()=>{const storage=new MemoryStorage({'alp-good':'{}','alp-bad':'{'});const result=recoverCorruptStorage(storage,{at:'2026-07-22T00:00:00.000Z'});assert.equal(result.count,1);assert.equal(storage.getItem('alp-bad'),null);assert.ok(storage.getItem(result.quarantined[0].quarantineKey));});
test('validateQuestionBankShape detects duplicate IDs',()=>{const result=validateQuestionBankShape({questions:[{id:'Q1'},{id:'Q1'}],subjects:[],chapters:[]});assert.equal(result.valid,false);assert.ok(result.issues.includes('duplicate:Q1'));});
