import test from 'node:test';
import assert from 'node:assert/strict';
import {buildLocalEditionBackup,restoreLocalEditionBackup} from '../js/local-edition-backup-engine.js';
import {EXPECTED_PC_ORIGIN,PC_MANUAL_CHECKS,PC_READINESS_MANUAL_KEY,readManualAcceptance,runPcReadinessChecks,summarizeReadiness,writeManualAcceptance} from '../js/pc-readiness-engine.js';

class MemoryStorage{
  constructor(seed={}){this.values=new Map(Object.entries(seed));}
  getItem(key){return this.values.has(key)?this.values.get(key):null;}
  setItem(key,value){this.values.set(key,String(value));}
  removeItem(key){this.values.delete(key);}
  clear(){this.values.clear();}
}

function createCaches(){
  const stores=new Map();
  return {
    async keys(){return [...stores.keys()];},
    async open(name){
      if(!stores.has(name))stores.set(name,new Set());
      const entries=stores.get(name);
      return {async match(request){const value=typeof request==='string'?request:request.url;return entries.has(value)?{ok:true}:undefined;},async addAll(items){for(const item of items)entries.add(String(item));}};
    }
  };
}

test('readiness summary separates technical blockers from manual acceptance',()=>{
  const checks=[{status:'passed',blocking:true},{status:'warning',blocking:false},{status:'failed',blocking:false}];
  const manual={items:Object.fromEntries(PC_MANUAL_CHECKS.map(item=>[item.id,true]))};
  const summary=summarizeReadiness(checks,manual);
  assert.equal(summary.technicalReady,true);assert.equal(summary.manualComplete,true);assert.equal(summary.overall,'ready-with-warnings');assert.equal(summary.counts.failed,1);
  const blocked=summarizeReadiness([...checks,{status:'failed',blocking:true}],manual);assert.equal(blocked.technicalReady,false);assert.equal(blocked.overall,'not-ready');
});

test('manual Windows confirmations persist in browser-local storage',()=>{
  const storage=new MemoryStorage(),items=Object.fromEntries(PC_MANUAL_CHECKS.map(item=>[item.id,true]));
  const written=writeManualAcceptance(storage,{items});
  assert.ok(written.updatedAt);assert.deepEqual(readManualAcceptance(storage).items,items);assert.ok(storage.getItem(PC_READINESS_MANUAL_KEY));
});

test('complete backups preserve the owner tools display preference',()=>{
  const backup=buildLocalEditionBackup({settings:{language:'ko',mode:'wrong',dailyGoal:35,dark:true,ownerTools:true}});
  assert.deepEqual(backup.settings,{language:'ko',mode:'wrong',dailyGoal:35,dark:true,ownerTools:true});
  const storage=new MemoryStorage();restoreLocalEditionBackup(backup,storage);
  assert.equal(JSON.parse(storage.getItem('alp.platform.settings.v1')).ownerTools,true);
  const legacy=buildLocalEditionBackup({settings:{}});assert.equal(legacy.settings.ownerTools,false);
});

test('PC readiness engine passes blocking checks on the fixed ALP local origin',async()=>{
  const storage=new MemoryStorage(),caches=createCaches();
  const navigatorLike={
    platform:'Win32',userAgent:'Synthetic Chrome on Windows',language:'ko-KR',
    serviceWorker:{async register(){return {scope:`${EXPECTED_PC_ORIGIN}/`};},ready:Promise.resolve({scope:`${EXPECTED_PC_ORIGIN}/`})},
    storage:{async estimate(){return {quota:200*1024*1024,usage:2*1024*1024};},async persisted(){return true;}}
  };
  const report=await runPcReadinessChecks({
    storage,cachesLike:caches,navigatorLike,locationLike:{origin:EXPECTED_PC_ORIGIN},secureContext:true,
    fetchImpl:async()=>({ok:true,status:200,async json(){return {type:'alp-local-server',host:'127.0.0.1',port:4173,pid:1234,startedAt:'2026-08-05T00:00:00.000Z'};}}),
    runtime:{Blob:class{},URL:{createObjectURL(){}},FileReader:class{}}
  });
  assert.equal(report.summary.technicalReady,true);assert.equal(report.environment.origin,EXPECTED_PC_ORIGIN);
  assert.equal(report.checks.find(check=>check.id==='local-server').status,'passed');
  assert.equal(report.checks.find(check=>check.id==='offline-cache').status,'passed');
  assert.equal(report.checks.find(check=>check.id==='question-bank').status,'warning');
  assert.equal(report.checks.some(check=>check.status==='failed'&&check.blocking),false);
});
