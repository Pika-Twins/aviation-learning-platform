import {PDF_RENDER_DB_NAME,PDF_RENDER_STORE_NAME} from './pdf-page-render-handoff.js';
import {PDF_BATCH_HANDOFF_TTL_MS,PDF_BATCH_PAGE_LIMIT,reindexBatchQueue} from './pdf-batch-extract-engine.js';

const clean=value=>String(value??'').trim();
const clone=value=>JSON.parse(JSON.stringify(value??{}));
export const PDF_CROSS_PAGE_SESSION_TYPE='alp-pdf-cross-page-batch-session';

function openDatabase(){
  return new Promise((resolve,reject)=>{
    if(!globalThis.indexedDB){reject(new Error('indexeddb-unavailable'));return;}
    const request=indexedDB.open(PDF_RENDER_DB_NAME,1);
    request.onupgradeneeded=()=>{const database=request.result;if(!database.objectStoreNames.contains(PDF_RENDER_STORE_NAME))database.createObjectStore(PDF_RENDER_STORE_NAME,{keyPath:'id'});};
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error('indexeddb-open-failed'));
  });
}
function transact(mode,operation){return openDatabase().then(database=>new Promise((resolve,reject)=>{
  const transaction=database.transaction(PDF_RENDER_STORE_NAME,mode),store=transaction.objectStore(PDF_RENDER_STORE_NAME);let request;
  try{request=operation(store);}catch(error){database.close();reject(error);return;}
  transaction.oncomplete=()=>{database.close();resolve(request?.result);};transaction.onerror=()=>{database.close();reject(transaction.error||new Error('indexeddb-transaction-failed'));};transaction.onabort=transaction.onerror;
}));}

export function crossPageSessionId(pdfChecksum=''){const value=clean(pdfChecksum).replace(/[^A-Za-z0-9]/g,'').slice(-24)||'unknown';return `pdf-cross-page-session-${value}`;}
export function buildCrossPageSession(input={}){
  const createdAt=input.createdAt||new Date().toISOString(),updatedAt=input.updatedAt||new Date().toISOString(),id=clean(input.id)||crossPageSessionId(input.pdfChecksum),pages=[];
  for(const page of Array.isArray(input.pages)?input.pages:[]){if(!(page?.blob instanceof Blob)||!clean(page.pageKey)||pages.some(item=>item.pageKey===page.pageKey))continue;pages.push({...page});if(pages.length>=PDF_BATCH_PAGE_LIMIT)break;}
  return {id,type:PDF_CROSS_PAGE_SESSION_TYPE,schemaVersion:'1.0',createdAt,updatedAt,expiresAt:new Date(new Date(createdAt).getTime()+PDF_BATCH_HANDOFF_TTL_MS).toISOString(),pdfChecksum:clean(input.pdfChecksum),pdfFileName:clean(input.pdfFileName),pageCount:Math.max(1,Number(input.pageCount)||1),pages,queue:reindexBatchQueue(input.queue||[]),currentPageNumber:Math.max(1,Number(input.currentPageNumber)||1)};
}
export function isCrossPageSessionExpired(record={},now=Date.now()){const expiresAt=new Date(record.expiresAt||0).getTime();return !expiresAt||expiresAt<=Number(now);}
export async function saveCrossPageBatchSession(input={}){const record=buildCrossPageSession(input);await purgeExpiredCrossPageBatchSessions();await transact('readwrite',store=>store.put(record));return record;}
export async function readCrossPageBatchSession(id=''){
  const key=clean(id);if(!key)return null;const record=await transact('readonly',store=>store.get(key));if(!record||record.type!==PDF_CROSS_PAGE_SESSION_TYPE)return null;
  if(isCrossPageSessionExpired(record)){await deleteCrossPageBatchSession(key);return null;}return record;
}
export async function deleteCrossPageBatchSession(id=''){const key=clean(id);if(key)await transact('readwrite',store=>store.delete(key));}
export async function purgeExpiredCrossPageBatchSessions(now=Date.now()){
  const database=await openDatabase();return new Promise((resolve,reject)=>{
    const transaction=database.transaction(PDF_RENDER_STORE_NAME,'readwrite'),store=transaction.objectStore(PDF_RENDER_STORE_NAME),request=store.openCursor();let removed=0;
    request.onsuccess=()=>{const cursor=request.result;if(!cursor)return;const value=cursor.value;if(value?.type===PDF_CROSS_PAGE_SESSION_TYPE&&isCrossPageSessionExpired(value,now)){cursor.delete();removed+=1;}cursor.continue();};
    request.onerror=()=>reject(request.error||new Error('indexeddb-cursor-failed'));transaction.oncomplete=()=>{database.close();resolve(removed);};transaction.onerror=()=>{database.close();reject(transaction.error||new Error('indexeddb-purge-failed'));};
  });
}
export function pageMetadata(pages=[]){return (Array.isArray(pages)?pages:[]).map(({blob,...page})=>clone(page));}
