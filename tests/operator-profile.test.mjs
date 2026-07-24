import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeOperatorProfile,operatorLabel,readOperatorProfile,writeOperatorProfile} from '../js/operator-profile.js';

function storage(){const map=new Map();return{getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)};}

test('normalizes missing operator fields',()=>{
  assert.deepEqual(normalizeOperatorProfile({name:' Kim '}),{name:'Kim',role:'operator',team:'ALP'});
});

test('persists and reads operator profile',()=>{
  const target=storage();
  writeOperatorProfile({name:'Kim',role:'author',team:'FAA'},target);
  assert.deepEqual(readOperatorProfile(target),{name:'Kim',role:'author',team:'FAA'});
  assert.equal(operatorLabel(readOperatorProfile(target)),'Kim · author · FAA');
});
