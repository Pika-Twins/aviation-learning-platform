import test from 'node:test';
import assert from 'node:assert/strict';
import {nextGridIndex} from '../js/operations-accessibility.js';

test('moves through a grid with arrow keys',()=>{
  assert.equal(nextGridIndex({index:0,total:12,columns:4,key:'ArrowRight'}),1);
  assert.equal(nextGridIndex({index:1,total:12,columns:4,key:'ArrowDown'}),5);
  assert.equal(nextGridIndex({index:5,total:12,columns:4,key:'ArrowUp'}),1);
  assert.equal(nextGridIndex({index:5,total:12,columns:4,key:'ArrowLeft'}),4);
});

test('clamps navigation to available cells',()=>{
  assert.equal(nextGridIndex({index:0,total:5,columns:3,key:'ArrowLeft'}),0);
  assert.equal(nextGridIndex({index:4,total:5,columns:3,key:'ArrowRight'}),4);
  assert.equal(nextGridIndex({index:3,total:5,columns:3,key:'ArrowDown'}),4);
});

test('supports home and end navigation',()=>{
  assert.equal(nextGridIndex({index:3,total:8,columns:4,key:'Home'}),0);
  assert.equal(nextGridIndex({index:3,total:8,columns:4,key:'End'}),7);
  assert.equal(nextGridIndex({index:0,total:0,columns:4,key:'End'}),-1);
});
