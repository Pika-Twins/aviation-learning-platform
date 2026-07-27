import test from 'node:test';
import assert from 'node:assert/strict';
import {readJsonSafely,recoverJsonBackup,writeJsonSafely} from '../js/resilient-storage.js';

class MemoryStorage{
  constructor(){this.map=new Map();this.failOn='';}
  getItem(key){return this.map.has(key)?this.map.get(key):null;}
  setItem(key,value){if(this.failOn===key)throw new Error('quota');this.map.set(key,String(value));}
  removeItem(key){this.map.delete(key);}
}

test('reads valid json and falls back on corruption',()=>{
  const storage=new MemoryStorage();
  storage.setItem('good',JSON.stringify({ok:true}));
  storage.setItem('bad','{');
  assert.deepEqual(readJsonSafely(storage,'good',{}).value,{ok:true});
  const result=readJsonSafely(storage,'bad',{ok:false});
  assert.deepEqual(result.value,{ok:false});
  assert.equal(result.source,'fallback');
  assert.ok(result.error);
});

test('writes with verification and preserves previous backup',()=>{
  const storage=new MemoryStorage();
  storage.setItem('profile',JSON.stringify({name:'old'}));
  const result=writeJsonSafely(storage,'profile',{name:'new'});
  assert.equal(result.ok,true);
  assert.deepEqual(JSON.parse(storage.getItem('profile')),{name:'new'});
  assert.deepEqual(JSON.parse(storage.getItem('profile.bak')),{name:'old'});
  assert.equal(storage.getItem('profile.tmp'),null);
});

test('restores previous value when commit fails',()=>{
  const storage=new MemoryStorage();
  storage.setItem('profile',JSON.stringify({name:'old'}));
  storage.failOn='profile';
  const result=writeJsonSafely(storage,'profile',{name:'new'});
  assert.equal(result.ok,false);
  storage.failOn='';
  assert.deepEqual(JSON.parse(storage.getItem('profile')),{name:'old'});
});

test('recovers a valid backup',()=>{
  const storage=new MemoryStorage();
  storage.setItem('profile.bak',JSON.stringify({name:'backup'}));
  const result=recoverJsonBackup(storage,'profile',{});
  assert.equal(result.recovered,true);
  assert.deepEqual(JSON.parse(storage.getItem('profile')),{name:'backup'});
});
