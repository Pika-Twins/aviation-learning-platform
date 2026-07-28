import test from 'node:test';import assert from 'node:assert/strict';
import {loadBankRegistry,normalizeBank,buildStudyUrl} from '../js/platform-bank-loader.js';

test('normalizes registry entries',()=>{const bank=normalizeBank({id:'su6',questionCount:'104',status:'available'});assert.equal(bank.id,'su6');assert.equal(bank.questionCount,104);assert.equal(bank.status,'available')});
test('loads bank registry through injected fetch',async()=>{const banks=await loadBankRegistry({fetchImpl:async()=>({ok:true,json:async()=>({banks:[{id:'su6'}]})})});assert.equal(banks.length,1);assert.equal(banks[0].id,'su6')});
test('builds routed study url with platform settings',()=>{const url=buildStudyUrl({id:'faa-atp-su6',studyUrl:'index.html?source=golden-airspace'},{mode:'wrong',language:'ko'});assert.match(url,/source=golden-airspace/);assert.match(url,/bank=faa-atp-su6/);assert.match(url,/mode=wrong/);assert.match(url,/language=ko/)})
