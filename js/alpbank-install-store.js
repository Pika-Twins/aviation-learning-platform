export const ALPBANK_INSTALL_DB='alp-alpbank-packages-v1';
export const ALPBANK_INSTALL_DB_VERSION=1;
const objectUrls=new Set();

function requestPromise(request){return new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error('IndexedDB request failed'));});}
function transactionDone(transaction){return new Promise((resolve,reject)=>{transaction.oncomplete=()=>resolve();transaction.onerror=()=>reject(transaction.error||new Error('IndexedDB transaction failed'));transaction.onabort=()=>reject(transaction.error||new Error('IndexedDB transaction aborted'));});}

export function openAlpBankInstallDb(indexedDBImpl=globalThis.indexedDB){
  if(!indexedDBImpl)return Promise.reject(new Error('이 브라우저는 IndexedDB를 지원하지 않습니다.'));
  return new Promise((resolve,reject)=>{
    const request=indexedDBImpl.open(ALPBANK_INSTALL_DB,ALPBANK_INSTALL_DB_VERSION);
    request.onupgradeneeded=()=>{
      const db=request.result;
      if(!db.objectStoreNames.contains('packages'))db.createObjectStore('packages',{keyPath:'bankId'});
      if(!db.objectStoreNames.contains('assets')){const store=db.createObjectStore('assets',{keyPath:'key'});store.createIndex('bankId','bankId',{unique:false});}
    };
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error('.alpbank 저장소를 열지 못했습니다.'));
  });
}
async function readPackageAndAssetKeys(db,id){
  const tx=db.transaction(['packages','assets'],'readonly'),packages=tx.objectStore('packages'),assets=tx.objectStore('assets');
  const [previous,keys]=await Promise.all([requestPromise(packages.get(id)),requestPromise(assets.index('bankId').getAllKeys(id))]);await transactionDone(tx);return {previous,keys};
}

export async function saveAlpBankPackage(bankId,{manifest,packageInfo,assets=[]}={}, {indexedDBImpl=globalThis.indexedDB}={}){
  const id=String(bankId||'').trim();if(!id)throw new Error('bankId가 필요합니다.');
  const db=await openAlpBankInstallDb(indexedDBImpl),{previous,keys}=await readPackageAndAssetKeys(db,id),timestamp=new Date().toISOString();
  const tx=db.transaction(['packages','assets'],'readwrite'),packages=tx.objectStore('packages'),assetStore=tx.objectStore('assets');
  for(const key of keys)assetStore.delete(key);
  packages.put({bankId:id,manifest,packageInfo:{...packageInfo,installedAt:previous?.packageInfo?.installedAt||packageInfo?.installedAt||timestamp,updatedAt:timestamp}});
  for(const asset of assets){const path=String(asset.path||'');if(!path.startsWith('assets/'))continue;assetStore.put({key:`${id}:${path}`,bankId:id,path,mimeType:asset.mimeType||asset.blob?.type||'application/octet-stream',size:Number(asset.size||asset.blob?.size||0),blob:asset.blob});}
  await transactionDone(tx);db.close();return getAlpBankPackage(id,{indexedDBImpl});
}

export async function getAlpBankPackage(bankId,{indexedDBImpl=globalThis.indexedDB}={}){const db=await openAlpBankInstallDb(indexedDBImpl),tx=db.transaction('packages','readonly'),record=await requestPromise(tx.objectStore('packages').get(bankId));await transactionDone(tx);db.close();return record||null;}
export async function listAlpBankPackages({indexedDBImpl=globalThis.indexedDB}={}){const db=await openAlpBankInstallDb(indexedDBImpl),tx=db.transaction('packages','readonly'),records=await requestPromise(tx.objectStore('packages').getAll());await transactionDone(tx);db.close();return records||[];}
export async function listAlpBankAssets(bankId,{indexedDBImpl=globalThis.indexedDB}={}){const db=await openAlpBankInstallDb(indexedDBImpl),tx=db.transaction('assets','readonly'),records=await requestPromise(tx.objectStore('assets').index('bankId').getAll(bankId));await transactionDone(tx);db.close();return records||[];}

export async function removeAlpBankPackageData(bankId,{indexedDBImpl=globalThis.indexedDB}={}){
  if(!indexedDBImpl)return;const db=await openAlpBankInstallDb(indexedDBImpl),{keys}=await readPackageAndAssetKeys(db,bankId),tx=db.transaction(['packages','assets'],'readwrite'),assetStore=tx.objectStore('assets');for(const key of keys)assetStore.delete(key);tx.objectStore('packages').delete(bankId);await transactionDone(tx);db.close();
}

export async function buildAlpBankMediaAssets(bankId,{indexedDBImpl=globalThis.indexedDB,urlApi=globalThis.URL}={}){
  if(!bankId||!indexedDBImpl||!urlApi?.createObjectURL)return [];
  const rows=await listAlpBankAssets(bankId,{indexedDBImpl});
  return rows.map(row=>{const url=urlApi.createObjectURL(row.blob);objectUrls.add(url);return {id:row.path,title:{ko:row.path.split('/').pop(),en:row.path.split('/').pop()},caption:{ko:'Bank Studio 문제 Figure',en:'Bank Studio question figure'},delivery:{path:url,alt:{ko:'문제 Figure',en:'Question figure'}},source:{type:'alpbank',bankId,path:row.path}};});
}

export function revokeAlpBankObjectUrls(urlApi=globalThis.URL){for(const url of objectUrls)urlApi?.revokeObjectURL?.(url);objectUrls.clear();}
if(typeof window!=='undefined')window.addEventListener('pagehide',()=>revokeAlpBankObjectUrls(),{once:true});
