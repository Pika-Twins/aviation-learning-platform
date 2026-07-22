import test from 'node:test';
import assert from 'node:assert/strict';
import { enqueueToast, normalizeToastDetail } from '../js/ux-shell.js';

test('normalizes toast details and bounds duration',()=>{
  assert.deepEqual(normalizeToastDetail({message:'Saved',tone:'success',duration:99999,id:'save'}),{message:'Saved',tone:'success',duration:8000,id:'save',actionLabel:'',action:null});
});

test('deduplicates adjacent toast messages',()=>{
  let queue=[];
  queue=enqueueToast(queue,{message:'Saved',id:'save'});
  queue=enqueueToast(queue,{message:'Saved again',id:'save'});
  assert.equal(queue.length,1);
  queue=enqueueToast(queue,{message:'Updated',id:'update'});
  assert.equal(queue.length,2);
});
