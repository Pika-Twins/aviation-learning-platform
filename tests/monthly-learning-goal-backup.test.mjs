import test from 'node:test';
import assert from 'node:assert/strict';
import {buildLocalEditionBackup,normalizeLocalEditionSettings} from '../js/local-edition-backup-engine.js';

const goals=Array.from({length:26},(_,index)=>({
  month:`202${4+Math.floor(index/12)}-${String(index%12+1).padStart(2,'0')}`,
  datasetId:index%2?'bank-a':'bank-b',
  questions:200+index,
  activeDays:12,
  accuracy:80,
  updatedAt:new Date(2024,0,index+1).toISOString()
}));
goals.push({month:'2026-08',datasetId:'bank-a',questions:300,activeDays:18,accuracy:82,updatedAt:'2026-08-01T00:00:00.000Z'});
goals.push({month:'2026-08',datasetId:'bank-a',questions:420,activeDays:20,accuracy:84,updatedAt:'2026-08-02T00:00:00.000Z'});

test('normalizes and preserves bounded monthly goals in Local Edition settings',()=>{
  const settings=normalizeLocalEditionSettings({language:'ko',mode:'all',dailyGoal:20,monthlyLearningGoals:goals});
  assert.equal(settings.monthlyLearningGoals.length,24);
  const current=settings.monthlyLearningGoals.find(goal=>goal.month==='2026-08'&&goal.datasetId==='bank-a');
  assert.equal(current.questions,420);
  assert.equal(current.activeDays,20);
  assert.equal(current.accuracy,84);
});

test('includes monthly goals in complete backup summary and payload',()=>{
  const backup=buildLocalEditionBackup({learning:{},settings:{monthlyLearningGoals:goals},recent:[],questionBank:null,auxiliary:{},exportedAt:'2026-08-06T00:00:00.000Z'});
  assert.equal(backup.settings.monthlyLearningGoals.length,24);
  assert.equal(backup.summary.monthlyLearningGoals,24);
  assert.equal(backup.schemaVersion,2);
});
