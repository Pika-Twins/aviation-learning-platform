import {buildPdfRenderHandoff,isPdfRenderHandoffExpired} from './pdf-page-render-engine.js';

export const PDF_RENDER_DB_NAME='alp-binary-assets-v1';
export const PDF_RENDER_STORE_NAME='pdf-render-handoffs';

function openDatabase(){
  return new Promise((resolve,reject)=>{
    if(!globalThis.indexedDB){reject(new Error('indexeddb-unavailable'));return;}
    const request=indexedDB.open(PDF_RENDER_DB_NAME,1);
    request.onupgradeneeded=()=>{
      const database=request.result;
      if(!database.objectStoreNames.contains(PDF_RENDER_STORE_NAME))database.createObjectStore(PDF_RENDER_STORE_NAME,{keyPath:'id'});
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error||new Error('indexeddb-open-failed'));
  });
}

function transact(mode,operation){
  return openDatabase().then(database=>new Promise((resolve,reject)=>{
    const transaction=database.transaction(PDF_RENDER_STORE_NAME,mode);
    const store=transaction.objectStore(PDF_RENDER_STORE_NAME);
    let result;
    try{result=operation(store);}catch(error){database.close();reject(error);return;}
    transaction.oncomplete=()=>{database.close();resolve(result?.result);};
    transaction.onerror=()=>{database.close();reject(transaction.error||new Error('indexeddb-transaction-failed'));};
    transaction.onabort=transaction.onerror;
  }));
}

export async function savePdfRenderHandoff(input={}){
  const record=buildPdfRenderHandoff(input);
  await purgeExpiredPdfRenderHandoffs();
  await transact('readwrite',store=>store.put(record));
  return record;
}

export async function readPdfRenderHandoff(id=''){
  const key=String(id||'').trim();
  if(!key)return null;
  const record=await transact('readonly',store=>store.get(key));
  if(!record)return null;
  if(isPdfRenderHandoffExpired(record)){
    await deletePdfRenderHandoff(key);
    return null;
  }
  return record;
}

export async function consumePdfRenderHandoff(id=''){
  const record=await readPdfRenderHandoff(id);
  if(record)await deletePdfRenderHandoff(record.id);
  return record;
}

export async function deletePdfRenderHandoff(id=''){
  const key=String(id||'').trim();
  if(!key)return;
  await transact('readwrite',store=>store.delete(key));
}

export async function purgeExpiredPdfRenderHandoffs(now=Date.now()){
  const database=await openDatabase();
  return new Promise((resolve,reject)=>{
    const transaction=database.transaction(PDF_RENDER_STORE_NAME,'readwrite');
    const store=transaction.objectStore(PDF_RENDER_STORE_NAME);
    const request=store.openCursor();
    let removed=0;
    request.onsuccess=()=>{
      const cursor=request.result;
      if(!cursor)return;
      if(isPdfRenderHandoffExpired(cursor.value,now)){cursor.delete();removed+=1;}
      cursor.continue();
    };
    request.onerror=()=>reject(request.error||new Error('indexeddb-cursor-failed'));
    transaction.oncomplete=()=>{database.close();resolve(removed);};
    transaction.onerror=()=>{database.close();reject(transaction.error||new Error('indexeddb-purge-failed'));};
  });
}
