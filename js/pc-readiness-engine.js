import {buildLocalEditionBackup,LOCAL_EDITION_QUESTION_BANK_KEY,readLocalEditionAuxiliary,validateLocalEditionBackup} from './local-edition-backup-engine.js';
import {readPlatformLearningState} from './platform-learning-store.js';
import {QUESTION_BANK_CONTRACT,validateFrozenQuestionBank} from './question-bank-contract.js';

export const PC_READINESS_REPORT_TYPE='alp-local-edition-pc-acceptance';
export const PC_READINESS_REPORT_SCHEMA_VERSION=1;
export const PC_READINESS_MANUAL_KEY='alp.pc.acceptance.manual.v1';
export const EXPECTED_PC_ORIGIN='http://127.0.0.1:4173';
export const PC_READINESS_CACHE_ASSETS=Object.freeze([
  '/platform.html','/pc-readiness.html','/css/pc-readiness.css','/js/pc-readiness.js','/js/pc-readiness-engine.js'
]);
export const PC_MANUAL_CHECKS=Object.freeze([
  {id:'launcher',label:'ALP-Local-Start.cmd를 더블클릭했을 때 브라우저가 자동으로 열렸다.'},
  {id:'restart',label:'서버 창을 닫고 다시 실행해도 문제은행과 학습기록이 유지됐다.'},
  {id:'backup-file',label:'전체 백업 JSON을 내려받아 별도 폴더에 보관했다.'}
]);

const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const clone=value=>JSON.parse(JSON.stringify(value??null));
const bytes=value=>new TextEncoder().encode(typeof value==='string'?value:JSON.stringify(value)).byteLength;
const parseJson=(value,fallback=null)=>{try{return JSON.parse(value??'null')??fallback}catch{return fallback}};

export function createReadinessCheck({id,label,status='passed',blocking=true,detail='',meta={}}){
  if(!['passed','warning','failed'].includes(status))throw new Error(`Unsupported readiness status: ${status}`);
  return {id,label,status,blocking:Boolean(blocking),detail:String(detail||''),meta:clone(meta)||{}};
}

export function normalizeManualAcceptance(value={}){
  const source=object(value),items={};
  for(const item of PC_MANUAL_CHECKS)items[item.id]=Boolean(source.items?.[item.id]??source[item.id]);
  return {schemaVersion:1,items,updatedAt:String(source.updatedAt||'')||null};
}

export function readManualAcceptance(storage=globalThis.localStorage){
  return normalizeManualAcceptance(parseJson(storage?.getItem?.(PC_READINESS_MANUAL_KEY),{}));
}

export function writeManualAcceptance(storage=globalThis.localStorage,value={}){
  if(!storage?.setItem)throw new Error('브라우저 저장소를 사용할 수 없습니다.');
  const normalized=normalizeManualAcceptance(value),payload={...normalized,updatedAt:new Date().toISOString()};
  storage.setItem(PC_READINESS_MANUAL_KEY,JSON.stringify(payload));
  return payload;
}

export function summarizeReadiness(checks=[],manual=normalizeManualAcceptance()){
  const blockingFailures=checks.filter(item=>item.blocking&&item.status==='failed');
  const failures=checks.filter(item=>item.status==='failed');
  const warnings=checks.filter(item=>item.status==='warning');
  const passed=checks.filter(item=>item.status==='passed');
  const manualComplete=PC_MANUAL_CHECKS.every(item=>manual.items[item.id]);
  const technicalReady=blockingFailures.length===0;
  const overall=!technicalReady?'not-ready':warnings.length||failures.length?'ready-with-warnings':'ready';
  return {overall,technicalReady,manualComplete,counts:{passed:passed.length,warnings:warnings.length,failed:failures.length,blockingFailed:blockingFailures.length,total:checks.length}};
}

function add(checks,definition){checks.push(createReadinessCheck(definition));}

async function findMissingCacheAssets(cachesLike,cacheNames,origin){
  const missing=[];
  for(const asset of PC_READINESS_CACHE_ASSETS){
    let found=false;
    const absolute=new URL(asset,origin).href;
    for(const name of cacheNames){const cache=await cachesLike.open(name);if(await cache.match(absolute)){found=true;break;}}
    if(!found)missing.push(asset);
  }
  return missing;
}

async function checkOfflineCache({navigatorLike,cachesLike,locationLike}){
  if(!navigatorLike?.serviceWorker||!cachesLike?.keys)return createReadinessCheck({id:'offline-cache',label:'오프라인 앱 셸',status:'failed',detail:'Service Worker 또는 CacheStorage를 사용할 수 없습니다.'});
  try{
    await navigatorLike.serviceWorker.register('./sw.js');
    await navigatorLike.serviceWorker.ready;
    let cacheNames=(await cachesLike.keys()).filter(name=>name.startsWith('alp-'));
    let missing=await findMissingCacheAssets(cachesLike,cacheNames,locationLike.origin),prepared=0;
    if(missing.length){
      const targetName=cacheNames[0]||'alp-pc-readiness-v1',cache=await cachesLike.open(targetName);
      await cache.addAll(missing.map(asset=>new URL(asset,locationLike.origin).href));
      prepared=missing.length;cacheNames=(await cachesLike.keys()).filter(name=>name.startsWith('alp-'));
      missing=await findMissingCacheAssets(cachesLike,cacheNames,locationLike.origin);
    }
    return createReadinessCheck({id:'offline-cache',label:'오프라인 앱 셸',status:missing.length?'failed':'passed',detail:missing.length?`캐시에 없는 파일: ${missing.join(', ')}`:`필수 ${PC_READINESS_CACHE_ASSETS.length}개 자산이 오프라인 캐시에 있습니다.${prepared?` 이번 점검에서 ${prepared}개를 준비했습니다.`:''}`,meta:{cacheNames,missing,prepared}});
  }catch(error){return createReadinessCheck({id:'offline-cache',label:'오프라인 앱 셸',status:'failed',detail:error.message});}
}

export async function runPcReadinessChecks({
  storage=globalThis.localStorage,
  locationLike=globalThis.location,
  navigatorLike=globalThis.navigator,
  cachesLike=globalThis.caches,
  fetchImpl=globalThis.fetch,
  secureContext=globalThis.isSecureContext,
  runtime=globalThis
}={}){
  const checks=[];
  const origin=String(locationLike?.origin||'');
  const exactOrigin=origin===EXPECTED_PC_ORIGIN;
  add(checks,{id:'origin',label:'고정 Local Edition 주소',status:exactOrigin?'passed':origin.includes('localhost')?'warning':'failed',blocking:!origin.includes('localhost'),detail:exactOrigin?`${EXPECTED_PC_ORIGIN}에서 실행 중입니다.`:`현재 주소는 ${origin||'확인 불가'}입니다. 일상 사용은 ${EXPECTED_PC_ORIGIN}을 사용해야 브라우저 저장소가 분리되지 않습니다.`,meta:{origin,expected:EXPECTED_PC_ORIGIN}});
  add(checks,{id:'secure-context',label:'안전한 브라우저 컨텍스트',status:secureContext?'passed':'failed',detail:secureContext?'Service Worker와 파일 기능을 사용할 수 있습니다.':'브라우저가 현재 주소를 안전한 컨텍스트로 인정하지 않습니다.'});

  try{
    const response=await fetchImpl('/__alp_health',{cache:'no-store'}),health=response.ok?await response.json():null;
    const valid=health?.type==='alp-local-server'&&health?.host==='127.0.0.1';
    add(checks,{id:'local-server',label:'ALP PC 로컬 서버',status:valid?'passed':'failed',detail:valid?`PID ${health.pid} · 포트 ${health.port} · 시작 ${health.startedAt}`:'ALP-Local-Start.cmd가 제공하는 상태 응답을 확인하지 못했습니다.',meta:health||{httpStatus:response.status}});
  }catch(error){add(checks,{id:'local-server',label:'ALP PC 로컬 서버',status:'failed',detail:error.message});}

  const storageProbe=`alp.pc.readiness.probe.${Date.now()}`;
  try{
    storage.setItem(storageProbe,'ok');
    const valid=storage.getItem(storageProbe)==='ok';
    storage.removeItem(storageProbe);
    add(checks,{id:'local-storage',label:'브라우저 로컬 저장소',status:valid?'passed':'failed',detail:valid?'문제은행과 학습기록을 읽고 쓸 수 있습니다.':'LocalStorage 쓰기 또는 읽기 확인에 실패했습니다.'});
  }catch(error){try{storage?.removeItem?.(storageProbe)}catch{}add(checks,{id:'local-storage',label:'브라우저 로컬 저장소',status:'failed',detail:error.message});}

  let questionBank=null;
  const rawBank=storage?.getItem?.(LOCAL_EDITION_QUESTION_BANK_KEY);
  if(!rawBank){
    add(checks,{id:'question-bank',label:'개인 문제은행 계약',status:'warning',blocking:false,detail:'아직 개인 문제은행이 없습니다. 플랫폼 점검은 가능하지만 실제 학습 승인은 문제은행을 넣은 뒤 다시 실행하세요.',meta:{contract:QUESTION_BANK_CONTRACT}});
  }else{
    try{
      questionBank=JSON.parse(rawBank);
      const validation=validateFrozenQuestionBank(questionBank);
      add(checks,{id:'question-bank',label:'개인 문제은행 계약',status:validation.valid?'passed':'failed',detail:validation.valid?`${validation.counts?.total||questionBank.questions?.length||0}문제 · ${validation.counts?.active||0}개 활성 · ${validation.bytes} bytes`:`${validation.errors.length}개 오류: ${validation.errors[0]||'unknown error'}`,meta:{contract:validation.contract,compatibility:validation.compatibility,counts:validation.counts,bytes:validation.bytes,errors:validation.errors.slice(0,10),warnings:validation.warnings.slice(0,10)}});
    }catch(error){add(checks,{id:'question-bank',label:'개인 문제은행 계약',status:'failed',detail:`저장된 문제은행 JSON을 읽을 수 없습니다: ${error.message}`});}
  }

  let backupBytes=0;
  try{
    const settings=parseJson(storage?.getItem?.('alp.platform.settings.v1'),{}),recent=parseJson(storage?.getItem?.('alp.platform.recent.v1'),[]);
    const backup=buildLocalEditionBackup({learning:readPlatformLearningState(storage),settings,recent,questionBank,auxiliary:readLocalEditionAuxiliary(storage)});
    const serialized=JSON.stringify(backup),validation=validateLocalEditionBackup(backup,{serialized});
    backupBytes=bytes(serialized);
    add(checks,{id:'complete-backup',label:'전체 백업 왕복 검증',status:validation.valid?'passed':'failed',detail:validation.valid?`${backup.summary.questions}문제 · ${backup.summary.answers}개 풀이 · ${(backupBytes/1024/1024).toFixed(2)}MB`:`${validation.errors[0]||'백업 검증 실패'}`,meta:{bytes:backupBytes,summary:backup.summary,warnings:validation.warnings,settings:backup.settings}});
  }catch(error){add(checks,{id:'complete-backup',label:'전체 백업 왕복 검증',status:'failed',detail:error.message});}

  try{
    const estimate=await navigatorLike?.storage?.estimate?.();
    if(!estimate||!Number.isFinite(estimate.quota))add(checks,{id:'storage-capacity',label:'저장공간 여유',status:'warning',blocking:false,detail:'브라우저가 저장공간 용량 정보를 제공하지 않습니다.'});
    else{
      const remaining=Math.max(0,estimate.quota-(estimate.usage||0)),required=Math.max(5*1024*1024,backupBytes*2),enough=remaining>=required;
      add(checks,{id:'storage-capacity',label:'저장공간 여유',status:enough?'passed':'failed',detail:`남은 공간 ${(remaining/1024/1024).toFixed(1)}MB · 권장 ${(required/1024/1024).toFixed(1)}MB 이상`,meta:{quota:estimate.quota,usage:estimate.usage||0,remaining,required}});
    }
  }catch(error){add(checks,{id:'storage-capacity',label:'저장공간 여유',status:'warning',blocking:false,detail:error.message});}

  const fileApis=Boolean(runtime?.Blob&&runtime?.URL?.createObjectURL&&runtime?.FileReader);
  add(checks,{id:'file-apis',label:'백업 파일 입출력 기능',status:fileApis?'passed':'failed',detail:fileApis?'JSON 백업 다운로드와 파일 복원을 지원합니다.':'필수 File API를 사용할 수 없습니다.'});
  checks.push(await checkOfflineCache({navigatorLike,cachesLike,locationLike}));

  const platform=String(navigatorLike?.userAgentData?.platform||navigatorLike?.platform||'unknown');
  add(checks,{id:'windows-target',label:'Windows 대상 환경',status:/win/i.test(platform)?'passed':'warning',blocking:false,detail:/win/i.test(platform)?`${platform} 환경입니다.`:`현재 ${platform} 환경입니다. 자동 검증은 가능하지만 최종 승인 보고서는 Windows PC에서 다시 생성하세요.`,meta:{platform,userAgent:String(navigatorLike?.userAgent||'')}});

  try{
    const persisted=await navigatorLike?.storage?.persisted?.();
    add(checks,{id:'persistent-storage',label:'저장소 유지 보호',status:persisted?'passed':'warning',blocking:false,detail:persisted?'브라우저가 이 사이트의 저장소를 유지 대상으로 표시했습니다.':'브라우저 설정이나 데이터 정리로 로컬 기록이 삭제될 수 있습니다. 정기 백업을 유지하세요.'});
  }catch(error){add(checks,{id:'persistent-storage',label:'저장소 유지 보호',status:'warning',blocking:false,detail:error.message});}

  const manual=readManualAcceptance(storage),summary=summarizeReadiness(checks,manual);
  return {type:PC_READINESS_REPORT_TYPE,schemaVersion:PC_READINESS_REPORT_SCHEMA_VERSION,generatedAt:new Date().toISOString(),environment:{origin,expectedOrigin:EXPECTED_PC_ORIGIN,platform,userAgent:String(navigatorLike?.userAgent||''),language:String(navigatorLike?.language||''),secureContext:Boolean(secureContext)},contract:QUESTION_BANK_CONTRACT,summary,checks,manual};
}
