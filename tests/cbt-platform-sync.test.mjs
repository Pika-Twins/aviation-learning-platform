import test from 'node:test';
import assert from 'node:assert/strict';
import {hydrateCbtStateFromPlatform,syncCbtStateToPlatform} from '../js/cbt-platform-sync.js';

class MemoryStorage{constructor(){this.data=new Map()}getItem(key){return this.data.get(key)??null}setItem(key,value){this.data.set(key,String(value))}}

test('hydrates legacy CBT state from the unified platform state',()=>{
  const state=hydrateCbtStateFromPlatform({answers:{},wrongIds:[],favoriteIds:[],stats:{}},{answers:{Q1:{selected:2,correct:false,answeredAt:'now'}},wrong:['Q1'],favorites:['Q1'],resume:{questionIds:['Q1','Q2'],currentIndex:1}});
  assert.equal(state.answers.Q1.checked,true);
  assert.equal(state.answers.Q1.correct,false);
  assert.deepEqual(state.wrongIds,['Q1']);
  assert.deepEqual(state.favoriteIds,['Q1']);
  assert.equal(state.currentIndex,1);
  assert.equal(state.stats.answered,1);
});

test('writes CBT answers, review lists, and resume state to the platform store',()=>{
  const storage=new MemoryStorage();
  const result=syncCbtStateToPlatform({answers:{Q1:{selected:1,checked:true,correct:true,answeredAt:'now'}},wrongIds:[],favoriteIds:['Q1'],sessionQuestionIds:['Q1','Q2'],currentIndex:1},storage);
  assert.equal(result.answers.Q1.correct,true);
  assert.deepEqual(result.favorites,['Q1']);
  assert.deepEqual(result.resume.questionIds,['Q1','Q2']);
  assert.equal(result.resume.currentIndex,1);
  assert.ok(storage.getItem('alp.platform.state.v2'));
});
