import test from 'node:test';
import assert from 'node:assert/strict';
import {buildLocalEditionBackup,restoreLocalEditionBackup,validateLocalEditionBackup} from '../js/local-edition-backup-engine.js';

class MemoryStorage{constructor(){this.map=new Map()}getItem(key){return this.map.get(key)??null}setItem(key,value){this.map.set(key,String(value))}}

test('builds a normalized Local Edition backup',()=>{
  const payload=buildLocalEditionBackup({learning:{answers:{Q1:{correct:false}},wrong:['Q1'],favorites:['Q2']},settings:{language:'ko',mode:'wrong',dailyGoal:999,dark:1},recent:[{title:'Study'}],exportedAt:'2026-08-05T02:00:00.000Z'});
  assert.equal(payload.type,'alp-local-edition-backup');assert.equal(payload.edition,'local');assert.equal(payload.settings.dailyGoal,200);assert.equal(payload.summary.answers,1);assert.equal(payload.summary.wrong,1);assert.equal(payload.summary.favorites,1);
});

test('accepts the previous platform schema 2 export as a migration source',()=>{
  const validation=validateLocalEditionBackup({schemaVersion:2,exportedAt:'2026-08-05T02:00:00.000Z',learning:{answers:{Q1:{correct:true}}},settings:{language:'en'},recent:[]});
  assert.equal(validation.valid,true);assert.equal(validation.legacy,true);assert.equal(validation.normalized.type,'alp-local-edition-backup');assert.ok(validation.warnings.some(item=>item.includes('기존 ALP v2')));
});

test('rejects malformed and oversized backups',()=>{
  assert.equal(validateLocalEditionBackup({type:'wrong',schemaVersion:1}).valid,false);
  const payload=buildLocalEditionBackup({learning:{}}),validation=validateLocalEditionBackup(payload,{serialized:'x'.repeat(25*1024*1024+1)});assert.equal(validation.valid,false);assert.ok(validation.errors.some(item=>item.includes('25MB')));
});

test('restores learning settings and recent activity into browser storage',()=>{
  const storage=new MemoryStorage(),payload=buildLocalEditionBackup({learning:{wrong:['Q1'],answers:{Q1:{correct:false}}},settings:{language:'both',mode:'favorite',dailyGoal:30,dark:true},recent:[{title:'Session A'}]});
  const result=restoreLocalEditionBackup(payload,storage);assert.equal(result.validation.valid,true);assert.deepEqual(JSON.parse(storage.getItem('alp.platform.state.v2')).wrong,['Q1']);assert.equal(JSON.parse(storage.getItem('alp.platform.settings.v1')).mode,'favorite');assert.equal(JSON.parse(storage.getItem('alp.platform.recent.v1')).length,1);
});
