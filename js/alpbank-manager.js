import {parseAlpBank} from './alpbank-package.js';
import {ACTIVE_BANK_STORAGE_KEY,getBookshelfState,putBankInBookshelf,removeBookshelfBank} from './bookshelf-store.js';
import {getAlpBankPackage,removeAlpBankPackageData,saveAlpBankPackage} from './alpbank-install-store.js';

const clone=value=>value==null?value:structuredClone(value);

export function normalizeAlpBankForRuntime(bank){
  const normalized=clone(bank);
  for(const question of normalized?.questions||[]){
    question.media=(question.media||[]).map(ref=>ref?.path&&!ref.assetId?{...ref,assetId:ref.path}:ref);
  }
  normalized.dataset=normalized.dataset||{};
  normalized.dataset.installSource='alpbank';
  return normalized;
}

export async function inspectAlpBankFile(file,{indexedDBImpl=globalThis.indexedDB}={}){
  const parsed=await parseAlpBank(file),state=indexedDBImpl?await getBookshelfState({indexedDBImpl}):{banks:[]},existing=state.banks.find(item=>item.id===parsed.bank.dataset.id)||null,installed=indexedDBImpl?await getAlpBankPackage(parsed.bank.dataset.id,{indexedDBImpl}):null;
  return {...parsed,bank:normalizeAlpBankForRuntime(parsed.bank),action:existing?'update':'install',existing,installed};
}

export async function installAlpBankFile(file,{collectionId,activate=false,storage=globalThis.localStorage,indexedDBImpl=globalThis.indexedDB}={}){
  const inspected=await inspectAlpBankFile(file,{indexedDBImpl}),id=inspected.bank.dataset.id;
  const record=await putBankInBookshelf(inspected.bank,{collectionId,activate,storage,indexedDBImpl});
  await saveAlpBankPackage(id,{manifest:inspected.manifest,packageInfo:inspected.packageInfo,assets:inspected.assets},{indexedDBImpl});
  const state=await getBookshelfState({indexedDBImpl});
  if(state.activeBankId===id)storage?.setItem?.(ACTIVE_BANK_STORAGE_KEY,JSON.stringify(inspected.bank));
  return {action:inspected.action,bankId:id,title:record.title,version:String(inspected.manifest.version||''),questionCount:record.totalQuestions,assetCount:inspected.assets.length,previousVersion:inspected.installed?.packageInfo?.version||''};
}

export async function deleteInstalledAlpBank(bankId,{storage=globalThis.localStorage,indexedDBImpl=globalThis.indexedDB}={}){
  const installed=await getAlpBankPackage(bankId,{indexedDBImpl});if(!installed)throw new Error('Bank Studio에서 설치한 .alpbank 문제은행이 아닙니다.');
  await removeBookshelfBank(bankId,{storage,indexedDBImpl});await removeAlpBankPackageData(bankId,{indexedDBImpl});return true;
}
