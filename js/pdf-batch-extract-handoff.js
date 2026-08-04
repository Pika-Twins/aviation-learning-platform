import {PDF_RENDER_DB_NAME,PDF_RENDER_STORE_NAME} from './pdf-page-render-handoff.js';
import {buildPdfBatchHandoff,isPdfBatchHandoffExpired} from './pdf-batch-extract-engine.js';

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

export async function savePdfBatchHandoff(input={}){const record=buildPdfBatchHandoff(input);await purgeExpiredPdfBatchHandoffs();await transact('readwrite',store=>store.put(record));return record;}
export async function readPdfBatchHandoff(id=''){
  const key=String(id||'').trim();if(!key)return null;const record=await transact('readonly',store=>store.get(key));
  if(!record||record.type!=='alp-pdf-batch-extract-handoff')return null;
  if(isPdfBatchHandoffExpired(record)){await deletePdfBatchHandoff(key);return null;}return record;
}
export async function deletePdfBatchHandoff(id=''){const key=String(id||'').trim();if(key)await transact('readwrite',store=>store.delete(key));}
export async function purgeExpiredPdfBatchHandoffs(now=Date.now()){
  const database=await openDatabase();return new Promise((resolve,reject)=>{
    const transaction=database.transaction(PDF_RENDER_STORE_NAME,'readwrite'),store=transaction.objectStore(PDF_RENDER_STORE_NAME),request=store.openCursor();let removed=0;
    request.onsuccess=()=>{const cursor=request.result;if(!cursor)return;const value=cursor.value;if(value?.type==='alp-pdf-batch-extract-handoff'&&isPdfBatchHandoffExpired(value,now)){cursor.delete();removed+=1;}cursor.continue();};
    request.onerror=()=>reject(request.error||new Error('indexeddb-cursor-failed'));transaction.oncomplete=()=>{database.close();resolve(removed);};transaction.onerror=()=>{database.close();reject(transaction.error||new Error('indexeddb-purge-failed'));};
  });
}
