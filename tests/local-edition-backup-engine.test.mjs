import test from 'node:test';
import assert from 'node:assert/strict';
import {buildLocalEditionBackup,restoreLocalEditionBackup,validateLocalEditionBackup} from '../js/local-edition-backup-engine.js';

class MemoryStorage{constructor(){this.map=new Map()}getItem(key){return this.map.get(key)??null}setItem(key,value){this.map.set(key,String(value))}}

const weeklyStudyPlan={id:'weekly-test-bank-2026-08-05',type:'weekly-study-plan',schemaVersion:1,datasetId:'test-bank',options:{startDate:'2026-08-05',days:7,dailyQuestions:20,includeMockExam:true},days:[{index:0,date:'2026-08-05',focus:'기상',tasks:[{id:'day-1-review',type:'review',title:'복습',count:2,questionIds:['Q1','Q2'],target:'index.html?mode=spaced'}],total:2}],completions:{'day-1-review':'2026-08-05T03:00:00.000Z'}};

test('builds a normalized Local Edition backup',()=>{
  const payload=buildLocalEditionBackup({learning:{answers:{Q1:{correct:false}},wrong:['Q1'],favorites:['Q2']},settings:{language:'ko',mode:'wrong',dailyGoal:999,dark:1,weeklyStudyPlan},recent:[{title:'Study'}],exportedAt:'2026-08-05T02:00:00.000Z'});
  assert.equal(payload.type,'alp-local-edition-backup');assert.equal(payload.edition,'local');assert.equal(payload.settings.dailyGoal,200);assert.equal(payload.summary.answers,1);assert.equal(payload.summary.wrong,1);assert.equal(payload.summary.favorites,1);assert.equal(payload.settings.weeklyStudyPlan.id,weeklyStudyPlan.id);assert.equal(payload.summary.weeklyPlanTasks,1);
});

test('keeps the previous settings shape when no weekly plan exists',()=>{
  const payload=buildLocalEditionBackup({learning:{},settings:{language:'ko',mode:'all',dailyGoal:20,dark:false,ownerTools:true}});
  assert.deepEqual(payload.settings,{language:'ko',mode:'all',dailyGoal:20,dark:false,ownerTools:true});
  assert.equal(Object.hasOwn(payload.settings,'weeklyStudyPlan'),false);
  assert.equal(payload.summary.weeklyPlanTasks,0);
});

test('accepts the previous platform schema 2 export as a migration source',()=>{
  const validation=validateLocalEditionBackup({schemaVersion:2,exportedAt:'2026-08-05T02:00:00.000Z',learning:{answers:{Q1:{correct:true}}},settings:{language:'en'},recent:[]});
  assert.equal(validation.valid,true);assert.equal(validation.legacy,true);assert.equal(validation.normalized.type,'alp-local-edition-backup');assert.ok(validation.warnings.some(item=>item.includes('기존 ALP v2')));
});

test('rejects malformed and oversized backups',()=>{
  assert.equal(validateLocalEditionBackup({type:'wrong',schemaVersion:1}).valid,false);
  const payload=buildLocalEditionBackup({learning:{}}),validation=validateLocalEditionBackup(payload,{serialized:'x'.repeat(25*1024*1024+1)});assert.equal(validation.valid,false);assert.ok(validation.errors.some(item=>item.includes('25MB')));
});

test('restores learning settings recent activity and weekly plan into browser storage',()=>{
  const storage=new MemoryStorage(),payload=buildLocalEditionBackup({learning:{wrong:['Q1'],answers:{Q1:{correct:false}}},settings:{language:'both',mode:'favorite',dailyGoal:30,dark:true,weeklyStudyPlan},recent:[{title:'Session A'}]});
  const result=restoreLocalEditionBackup(payload,storage),restoredSettings=JSON.parse(storage.getItem('alp.platform.settings.v1'));
  assert.equal(result.validation.valid,true);assert.deepEqual(JSON.parse(storage.getItem('alp.platform.state.v2')).wrong,['Q1']);assert.equal(restoredSettings.mode,'favorite');assert.equal(restoredSettings.weeklyStudyPlan.id,weeklyStudyPlan.id);assert.equal(restoredSettings.weeklyStudyPlan.completions['day-1-review'],'2026-08-05T03:00:00.000Z');assert.equal(JSON.parse(storage.getItem('alp.platform.recent.v1')).length,1);
});
