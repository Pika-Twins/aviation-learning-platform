import test from 'node:test';import assert from 'node:assert/strict';
import {normalizeLearningState,mergeLearningStates,recordPlatformAnswer} from '../js/platform-learning-store.js';

test('normalizes legacy learning fields',()=>{const state=normalizeLearningState({results:{Q1:{correct:false}},bookmarks:['Q1'],flagged:['Q2']});assert.equal(state.answers.Q1.correct,false);assert.deepEqual(state.wrong,['Q1']);assert.deepEqual(state.favorites,['Q1']);assert.deepEqual(state.flags,['Q2'])});
test('merges legacy stores without losing answer data',()=>{const state=mergeLearningStates([{answers:{Q1:{correct:true}},favorites:['Q1']},{answers:{Q2:{correct:false}},wrong:['Q2']}]);assert.equal(Object.keys(state.answers).length,2);assert.deepEqual(state.favorites,['Q1']);assert.deepEqual(state.wrong,['Q2'])});
test('records and clears wrong question status',()=>{let state=recordPlatformAnswer({}, {questionId:'Q1',correct:false,selected:0});assert.deepEqual(state.wrong,['Q1']);state=recordPlatformAnswer(state,{questionId:'Q1',correct:true,selected:1});assert.deepEqual(state.wrong,[]);assert.equal(state.answers.Q1.correct,true)});
