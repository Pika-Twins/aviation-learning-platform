import {validateFrozenQuestionBank} from './question-bank-contract.js';

export const BOOKSHELF_DB_NAME='alp-bookshelf-v1';
export const BOOKSHELF_DB_VERSION=1;
export const ACTIVE_BANK_STORAGE_KEY='alp-v0.3-editor-bank';
export const BOOKSHELF_BACKUP_TYPE='alp-bookshelf-backup';
export const BOOKSHELF_BACKUP_SCHEMA_VERSION=2;
const LIBRARY_SETTINGS_KEY='library';
const DEFAULT_COLLECTION=Object.freeze({id:'asa',name:'ASA',createdAt:'2026-08-07'});
const BANK_SCOPED_STORAGE_KEYS=Object.freeze(['alp-v0.2-state','alp.platform.state.v2','alp-active-exam-v1','alp-exam-history-v1','alp.learning.v1','alp.study.v1','alp.progress.v1','alp.su6.product.v1']);

const clone=value=>value==null?value:JSON.parse(JSON.stringify(value));
const now=()=>new Date().toISOString();
const list=value=>Array.isArray(value)?value:[];
const slug=value=>String(value||'collection').trim().toLowerCase().replace(/[^a-z0-9가-힣]+/g,'-').replace(/^-+|-+$/g,'').slice(0,48)||'collection';
const bankTitle=bank=>bank?.dataset?.title?.ko||bank?.dataset?.title?.en||bank?.dataset?.id||'문제은행';
const bankId=bank=>String(bank?.dataset?.id||'').trim();
const questionCount=bank=>list(bank?.questions).filter(question=>question.status==='active').length;

function requestPromise(request){return new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error('IndexedDB request failed'));});}
function transactionDone(transaction){return new Promise((resolve,reject)=>{transaction.oncomplete=()=>resolve();transaction.onerror=()=>reject(transaction.error||new Error('IndexedDB transaction failed'));transaction.onabort=()=>reject(transaction.error||new Error('IndexedDB transaction aborted'));});}

export function openBookshelfDb(indexedDBImpl=globalThis.indexedDB){
  if(!indexedDBImpl)return Promise.reject(new Error('이 브라우저는 IndexedDB를 지원하지 않습니다.'));
  return new Promise((resolve,reject)=>{
    const request=indexedDBImpl.open(BOOKSHELF_DB_NAME,BOOKSHELF_DB_VERSION);
    request.onupgradeneeded=()=>{
      const db=request.result;
      if(!db.objectStoreNames.contains('banks')){const store=db.createObjectStore('banks',{keyPath:'id'});store.createIndex('collectionId','collectionId',{unique:false});store.createIndex('checksum','checksum',{unique:false});}
      if(!db.objectStoreNames.contains('progress'))db.createObjectStore('progress',{keyPath:'bankId'});
      if(!db.objectStoreNames.contains('settings'))db.createObjectStore('settings',{keyPath:'key'});
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error||new Error('책장 데이터베이스를 열지 못했습니다.'));
  });
}

async function readSettings(db){const tx=db.transaction('settings','readonly');const value=await requestPromise(tx.objectStore('settings').get(LIBRARY_SETTINGS_KEY));await transactionDone(tx);return value||null;}
async function writeSettings(db,value){const tx=db.transaction('settings','readwrite');tx.objectStore('settings').put(value);await transactionDone(tx);return value;}
async function allBanks(db){const tx=db.transaction('banks','readonly');const value=await requestPromise(tx.objectStore('banks').getAll());await transactionDone(tx);return value||[];}
async function getBankRecord(db,id){const tx=db.transaction('banks','readonly');const value=await requestPromise(tx.objectStore('banks').get(id));await transactionDone(tx);return value||null;}
async function putBankRecord(db,record){const tx=db.transaction('banks','readwrite');tx.objectStore('banks').put(record);await transactionDone(tx);return record;}
async function deleteBankRecord(db,id){const tx=db.transaction('banks','readwrite');tx.objectStore('banks').delete(id);await transactionDone(tx);}
async function getProgressRecord(db,id){const tx=db.transaction('progress','readonly');const value=await requestPromise(tx.objectStore('progress').get(id));await transactionDone(tx);return value||null;}
async function putProgressRecord(db,record){const tx=db.transaction('progress','readwrite');tx.objectStore('progress').put(record);await transactionDone(tx);return record;}

function normalizeSettings(settings){
  const collections=list(settings?.collections).map(item=>({id:String(item.id),name:String(item.name||item.id),createdAt:item.createdAt||now()}));
  if(!collections.some(item=>item.id===DEFAULT_COLLECTION.id))collections.unshift(clone(DEFAULT_COLLECTION));
  return {key:LIBRARY_SETTINGS_KEY,schemaVersion:BOOKSHELF_BACKUP_SCHEMA_VERSION,collections,activeCollectionId:settings?.activeCollectionId||DEFAULT_COLLECTION.id,activeBankId:settings?.activeBankId||null,updatedAt:now()};
}
function ensureCollection(settings,nameOrId){
  const raw=String(nameOrId||'').trim();if(!raw)return DEFAULT_COLLECTION.id;
  const existing=settings.collections.find(item=>item.id===raw||item.name.toLowerCase()===raw.toLowerCase());if(existing)return existing.id;
  let id=slug(raw),suffix=2;while(settings.collections.some(item=>item.id===id)){id=`${slug(raw)}-${suffix}`;suffix+=1;}settings.collections.push({id,name:raw,createdAt:now()});return id;
}
function collectionForBank(bank,preferred,settings){
  if(preferred)return ensureCollection(settings,preferred);
  const haystack=`${bankId(bank)} ${bankTitle(bank)} ${bank?.authority||''}`.toLowerCase();
  if(haystack.includes('gleim'))return ensureCollection(settings,'Gleim');
  if(haystack.includes('tway')||haystack.includes('티웨이')||haystack.includes('airline'))return ensureCollection(settings,'항공사 기출');
  return DEFAULT_COLLECTION.id;
}
function buildRecord(bank,collectionId,previous={}){return {id:bankId(bank),title:bankTitle(bank),collectionId,checksum:bank?.dataset?.checksum||bank?.dataset?.source?.checksum||bank?.source?.checksum||previous.checksum||'',questionCount:questionCount(bank),totalQuestions:list(bank?.questions).length,updatedAt:now(),createdAt:previous.createdAt||now(),bank:clone(bank)};}
function captureScopedStorage(storage){const values={};for(const key of BANK_SCOPED_STORAGE_KEYS){const value=storage?.getItem?.(key);if(value!==null&&value!==undefined)values[key]=value;}return values;}
function restoreScopedStorage(storage,values={}){for(const key of BANK_SCOPED_STORAGE_KEYS){if(Object.prototype.hasOwnProperty.call(values,key))storage?.setItem?.(key,values[key]);else storage?.removeItem?.(key);}}
async function saveCurrentProgress(db,bankIdValue,storage){if(!bankIdValue)return;await putProgressRecord(db,{bankId:bankIdValue,storage:captureScopedStorage(storage),updatedAt:now()});}
async function restoreBankProgress(db,bankIdValue,storage){const record=bankIdValue?await getProgressRecord(db,bankIdValue):null;restoreScopedStorage(storage,record?.storage||{});return record;}

export async function ensureBookshelf({storage=globalThis.localStorage,indexedDBImpl=globalThis.indexedDB}={}){
  const db=await openBookshelfDb(indexedDBImpl);let settings=normalizeSettings(await readSettings(db));const activeRaw=storage?.getItem?.(ACTIVE_BANK_STORAGE_KEY);
  if(activeRaw){
    try{
      const bank=JSON.parse(activeRaw);if(validateFrozenQuestionBank(bank).valid&&bankId(bank)){
        const previous=await getBankRecord(db,bankId(bank));const collectionId=collectionForBank(bank,previous?.collectionId,settings);await putBankRecord(db,buildRecord(bank,collectionId,previous||{}));settings.activeBankId=bankId(bank);settings.activeCollectionId=collectionId;
        if(!(await getProgressRecord(db,bankId(bank))))await saveCurrentProgress(db,bankId(bank),storage);
      }
    }catch(error){console.warn('ALP bookshelf migration skipped',error);}
  }
  await writeSettings(db,settings);db.close();return getBookshelfState({indexedDBImpl});
}

export async function getBookshelfState({indexedDBImpl=globalThis.indexedDB}={}){
  const db=await openBookshelfDb(indexedDBImpl);const settings=normalizeSettings(await readSettings(db));const records=await allBanks(db);db.close();const banks=records.map(({bank,...record})=>record).sort((a,b)=>a.title.localeCompare(b.title,'ko'));
  return {...settings,banks,collections:settings.collections.map(collection=>({...collection,bankCount:banks.filter(bank=>bank.collectionId===collection.id).length,questionCount:banks.filter(bank=>bank.collectionId===collection.id).reduce((sum,bank)=>sum+bank.questionCount,0)}))};
}

export async function putBankInBookshelf(bank,{collectionId,storage=globalThis.localStorage,indexedDBImpl=globalThis.indexedDB,activate=false}={}){
  const validation=validateFrozenQuestionBank(bank);if(!validation.valid)throw new Error(validation.errors?.[0]||'유효하지 않은 문제은행입니다.');if(!bankId(bank))throw new Error('문제은행 dataset.id가 필요합니다.');
  const db=await openBookshelfDb(indexedDBImpl);const settings=normalizeSettings(await readSettings(db));const previous=await getBankRecord(db,bankId(bank));const targetCollection=collectionForBank(bank,collectionId||previous?.collectionId,settings);const record=buildRecord(bank,targetCollection,previous||{});
  if(record.checksum){const duplicate=(await allBanks(db)).find(item=>item.id!==record.id&&item.checksum&&item.checksum===record.checksum);if(duplicate){db.close();throw new Error(`같은 PDF에서 만든 문제은행이 이미 있습니다: ${duplicate.title}`);}}
  await putBankRecord(db,record);
  if(activate||!settings.activeBankId){
    const switching=Boolean(settings.activeBankId&&settings.activeBankId!==record.id),firstActivation=!settings.activeBankId;
    if(switching)await saveCurrentProgress(db,settings.activeBankId,storage);
    settings.activeBankId=record.id;settings.activeCollectionId=targetCollection;
    if(switching||firstActivation)await restoreBankProgress(db,record.id,storage);else await saveCurrentProgress(db,record.id,storage);
    storage?.setItem?.(ACTIVE_BANK_STORAGE_KEY,JSON.stringify(record.bank));
  }
  await writeSettings(db,settings);db.close();return clone(record);
}

export function queueBankIntoBookshelf(bank,options={}){if(!globalThis.indexedDB)return Promise.resolve(null);return putBankInBookshelf(bank,options).catch(error=>{console.warn('ALP bookshelf sync failed',error);return null;});}

export async function activateBookshelfBank(id,{storage=globalThis.localStorage,indexedDBImpl=globalThis.indexedDB}={}){
  const db=await openBookshelfDb(indexedDBImpl);const record=await getBankRecord(db,id);if(!record){db.close();throw new Error('문제은행을 찾을 수 없습니다.');}const settings=normalizeSettings(await readSettings(db));if(settings.activeBankId&&settings.activeBankId!==id)await saveCurrentProgress(db,settings.activeBankId,storage);settings.activeBankId=id;settings.activeCollectionId=record.collectionId;await restoreBankProgress(db,id,storage);storage?.setItem?.(ACTIVE_BANK_STORAGE_KEY,JSON.stringify(record.bank));await writeSettings(db,settings);db.close();return clone(record.bank);
}

export async function readActiveBookshelfBank({storage=globalThis.localStorage,indexedDBImpl=globalThis.indexedDB}={}){
  if(!indexedDBImpl)return null;const db=await openBookshelfDb(indexedDBImpl);const settings=normalizeSettings(await readSettings(db));const record=settings.activeBankId?await getBankRecord(db,settings.activeBankId):null;db.close();if(!record)return null;storage?.setItem?.(ACTIVE_BANK_STORAGE_KEY,JSON.stringify(record.bank));return clone(record.bank);
}

export async function createCollection(name,{indexedDBImpl=globalThis.indexedDB}={}){
  const normalized=String(name||'').trim();if(!normalized)throw new Error('컬렉션 이름을 입력하세요.');const db=await openBookshelfDb(indexedDBImpl);const settings=normalizeSettings(await readSettings(db));if(settings.collections.some(item=>item.name.toLowerCase()===normalized.toLowerCase())){db.close();throw new Error('같은 이름의 컬렉션이 이미 있습니다.');}const id=ensureCollection(settings,normalized);settings.activeCollectionId=id;await writeSettings(db,settings);db.close();return id;
}
export async function renameCollection(id,name,{indexedDBImpl=globalThis.indexedDB}={}){
  const normalized=String(name||'').trim();if(!normalized)throw new Error('컬렉션 이름을 입력하세요.');const db=await openBookshelfDb(indexedDBImpl);const settings=normalizeSettings(await readSettings(db));const collection=settings.collections.find(item=>item.id===id);if(!collection){db.close();throw new Error('컬렉션을 찾을 수 없습니다.');}collection.name=normalized;await writeSettings(db,settings);db.close();return clone(collection);
}
export async function deleteEmptyCollection(id,{indexedDBImpl=globalThis.indexedDB}={}){
  if(id===DEFAULT_COLLECTION.id)throw new Error('기본 ASA 컬렉션은 삭제할 수 없습니다.');const db=await openBookshelfDb(indexedDBImpl);const settings=normalizeSettings(await readSettings(db));const records=await allBanks(db);if(records.some(bank=>bank.collectionId===id)){db.close();throw new Error('문제은행이 들어 있는 컬렉션은 삭제할 수 없습니다.');}settings.collections=settings.collections.filter(item=>item.id!==id);if(settings.activeCollectionId===id)settings.activeCollectionId=DEFAULT_COLLECTION.id;await writeSettings(db,settings);db.close();
}
export async function renameBookshelfBank(id,title,{storage=globalThis.localStorage,indexedDBImpl=globalThis.indexedDB}={}){
  const normalized=String(title||'').trim();if(!normalized)throw new Error('문제은행 이름을 입력하세요.');const db=await openBookshelfDb(indexedDBImpl);const settings=normalizeSettings(await readSettings(db));const record=await getBankRecord(db,id);if(!record){db.close();throw new Error('문제은행을 찾을 수 없습니다.');}record.title=normalized;record.updatedAt=now();record.bank.dataset=record.bank.dataset||{};record.bank.dataset.title={...(record.bank.dataset.title||{}),en:normalized,ko:normalized};await putBankRecord(db,record);if(settings.activeBankId===id)storage?.setItem?.(ACTIVE_BANK_STORAGE_KEY,JSON.stringify(record.bank));db.close();return clone(record);
}
export async function moveBookshelfBank(id,collectionId,{indexedDBImpl=globalThis.indexedDB}={}){
  const db=await openBookshelfDb(indexedDBImpl);const settings=normalizeSettings(await readSettings(db));if(!settings.collections.some(item=>item.id===collectionId)){db.close();throw new Error('대상 컬렉션을 찾을 수 없습니다.');}const record=await getBankRecord(db,id);if(!record){db.close();throw new Error('문제은행을 찾을 수 없습니다.');}record.collectionId=collectionId;record.updatedAt=now();await putBankRecord(db,record);if(settings.activeBankId===id)settings.activeCollectionId=collectionId;await writeSettings(db,settings);db.close();return clone(record);
}
export async function removeBookshelfBank(id,{storage=globalThis.localStorage,indexedDBImpl=globalThis.indexedDB}={}){
  const db=await openBookshelfDb(indexedDBImpl);const settings=normalizeSettings(await readSettings(db));if(settings.activeBankId===id)await saveCurrentProgress(db,id,storage);await deleteBankRecord(db,id);if(settings.activeBankId===id){settings.activeBankId=null;storage?.removeItem?.(ACTIVE_BANK_STORAGE_KEY);restoreScopedStorage(storage,{});}await writeSettings(db,settings);db.close();
}
export async function getBookshelfBank(id,{indexedDBImpl=globalThis.indexedDB}={}){const db=await openBookshelfDb(indexedDBImpl);const record=await getBankRecord(db,id);db.close();return record?clone(record.bank):null;}

export async function buildBookshelfBackup({storage=globalThis.localStorage,indexedDBImpl=globalThis.indexedDB}={}){
  const db=await openBookshelfDb(indexedDBImpl);const settings=normalizeSettings(await readSettings(db));if(settings.activeBankId)await saveCurrentProgress(db,settings.activeBankId,storage);const records=await allBanks(db);const tx=db.transaction('progress','readonly');const progress=await requestPromise(tx.objectStore('progress').getAll());await transactionDone(tx);db.close();return {type:BOOKSHELF_BACKUP_TYPE,schemaVersion:BOOKSHELF_BACKUP_SCHEMA_VERSION,createdAt:now(),collections:clone(settings.collections),activeCollectionId:settings.activeCollectionId,activeBankId:settings.activeBankId,banks:records.map(record=>clone(record)),progress:clone(progress||[])};
}
export async function restoreBookshelfBackup(payload,{storage=globalThis.localStorage,indexedDBImpl=globalThis.indexedDB}={}){
  if(payload?.type!==BOOKSHELF_BACKUP_TYPE||![1,2].includes(Number(payload.schemaVersion)))throw new Error('지원하지 않는 책장 백업 파일입니다.');const db=await openBookshelfDb(indexedDBImpl);const settings=normalizeSettings({collections:payload.collections,activeCollectionId:payload.activeCollectionId,activeBankId:payload.activeBankId});const tx=db.transaction(['banks','progress'],'readwrite');const bankStore=tx.objectStore('banks'),progressStore=tx.objectStore('progress');bankStore.clear();progressStore.clear();for(const record of list(payload.banks))bankStore.put(record);for(const record of list(payload.progress))progressStore.put(record);await transactionDone(tx);await writeSettings(db,settings);const active=settings.activeBankId?await getBankRecord(db,settings.activeBankId):null;if(active){await restoreBankProgress(db,settings.activeBankId,storage);storage?.setItem?.(ACTIVE_BANK_STORAGE_KEY,JSON.stringify(active.bank));}else{storage?.removeItem?.(ACTIVE_BANK_STORAGE_KEY);restoreScopedStorage(storage,{})}db.close();return getBookshelfState({indexedDBImpl});
}

export const bookshelfStorageKeys=Object.freeze({activeBank:ACTIVE_BANK_STORAGE_KEY,bankScoped:[...BANK_SCOPED_STORAGE_KEYS]});
