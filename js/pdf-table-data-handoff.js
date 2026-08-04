import {normalizeTableCrop} from './pdf-table-data-engine.js';

export const PDF_TABLE_DATA_HANDOFF_TTL_MS=24*60*60*1000;
const DB_NAME='alp-binary-assets-v1';
const STORE_NAME='pdf-render-handoffs';

function clean(value){return String(value??'').trim();}
function clone(value){return JSON.parse(JSON.stringify(value??{}));}

function openDatabase(){
  return new Promise((resolve,reject)=>{
    if(!globalThis.indexedDB){reject(new Error('indexeddb-unavailable'));return;}
    const request=indexedDB.open(DB_NAME,1);
    request.onupgradeneeded=()=>{const database=request.result;if(!database.objectStoreNames.contains(STORE_NAME))database.createObjectStore(STORE_NAME,{keyPath:'id'});};
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error||new Error('indexeddb-open-failed'));
  });
}

function transact(mode,operation){
  return openDatabase().then(database=>new Promise((resolve,reject)=>{
    const transaction=database.transaction(STORE_NAME,mode),store=transaction.objectStore(STORE_NAME);let request;
    try{request=operation(store);}catch(error){database.close();reject(error);return;}
    transaction.oncomplete=()=>{database.close();resolve(request?.result);};
    transaction.onerror=()=>{database.close();reject(transaction.error||new Error('indexeddb-transaction-failed'));};
    transaction.onabort=transaction.onerror;
  }));
}

export function buildPdfTableDataHandoff(input={}){
  if(!(input.blob instanceof Blob))throw new Error('table-page-blob-missing');
  const width=Math.max(1,Math.floor(Number(input.source?.renderedWidth)||1)),height=Math.max(1,Math.floor(Number(input.source?.renderedHeight)||1));
  const selected=input.table||{};if(selected.kind!=='table'||!selected.crop)throw new Error('table-selection-missing');
  const createdAt=input.createdAt||new Date().toISOString(),id=clean(input.id)||`pdf-table-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
  return {
    id,schemaVersion:'1.0',type:'alp-pdf-table-data-handoff',createdAt,expiresAt:new Date(new Date(createdAt).getTime()+PDF_TABLE_DATA_HANDOFF_TTL_MS).toISOString(),
    blob:input.blob,fileName:clean(input.fileName)||'pdf-table-page.png',mimeType:clean(input.mimeType)||input.blob.type||'image/png',
    source:{...clone(input.source),renderedWidth:width,renderedHeight:height,pageNumber:Math.max(1,Math.floor(Number(input.source?.pageNumber)||1))},
    table:{...clone(selected),crop:normalizeTableCrop(selected.crop,width,height)},
    textLayout:{...clone(input.textLayout),items:Array.isArray(input.textLayout?.items)?clone(input.textLayout.items).slice(0,1800):[]},
    returnUrl:clean(input.returnUrl),reviewRequired:true
  };
}

export function isPdfTableDataHandoffExpired(record={},now=Date.now()){const expiresAt=new Date(record.expiresAt||0).getTime();return !expiresAt||expiresAt<=Number(now);}

export async function savePdfTableDataHandoff(input={}){const record=buildPdfTableDataHandoff(input);await transact('readwrite',store=>store.put(record));return record;}
export async function readPdfTableDataHandoff(id=''){
  const key=clean(id);if(!key)return null;const record=await transact('readonly',store=>store.get(key));
  if(!record||record.type!=='alp-pdf-table-data-handoff')return null;
  if(isPdfTableDataHandoffExpired(record)){await deletePdfTableDataHandoff(key);return null;}
  return record;
}
export async function deletePdfTableDataHandoff(id=''){const key=clean(id);if(key)await transact('readwrite',store=>store.delete(key));}
