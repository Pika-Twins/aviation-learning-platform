import {TESSERACT_CORE_VERSION,TESSERACT_VERSION,ocrLanguageCodes} from './pdf-ocr-engine.js';

export const TESSERACT_LOCAL_MODULE='../vendor/tesseract/tesseract.esm.min.js';
export const TESSERACT_LOCAL_WORKER='../vendor/tesseract/worker.min.js';
export const TESSERACT_LOCAL_CORE='../vendor/tesseract/core';
export const TESSERACT_LOCAL_LANG='../vendor/tesseract/lang-data';
export const TESSERACT_LOCAL_MANIFEST='../vendor/tesseract/manifest.json';
export const TESSERACT_CDN_MODULE=`https://cdn.jsdelivr.net/npm/tesseract.js@${TESSERACT_VERSION}/dist/tesseract.esm.min.js`;
export const TESSERACT_CDN_WORKER=`https://cdn.jsdelivr.net/npm/tesseract.js@${TESSERACT_VERSION}/dist/worker.min.js`;
export const TESSERACT_CDN_CORE=`https://cdn.jsdelivr.net/npm/tesseract.js-core@${TESSERACT_CORE_VERSION}`;
export const TESSERACT_CDN_LANG='https://tessdata.projectnaptha.com/4.0.0';

function absolute(path){
  if(typeof document==='undefined')return path;
  return new URL(path,document.baseURI).href.replace(/\/$/,'');
}

async function localManifestSupports(languages=[]){
  if(typeof fetch!=='function')return false;
  try{
    const response=await fetch(absolute(TESSERACT_LOCAL_MANIFEST),{cache:'no-store'});
    if(!response.ok)return false;
    const manifest=await response.json();
    const available=new Set(Array.isArray(manifest.languages)?manifest.languages:[]);
    return manifest.version===TESSERACT_VERSION&&manifest.coreVersion===TESSERACT_CORE_VERSION&&languages.every(language=>available.has(language));
  }catch{return false;}
}

async function createWorkerFrom(module,{languages,logger,errorHandler,source}){
  const local=source==='local';
  const options={
    logger:typeof logger==='function'?logger:undefined,
    errorHandler:typeof errorHandler==='function'?errorHandler:undefined,
    workerPath:local?absolute(TESSERACT_LOCAL_WORKER):TESSERACT_CDN_WORKER,
    corePath:local?absolute(TESSERACT_LOCAL_CORE):TESSERACT_CDN_CORE,
    langPath:local?absolute(TESSERACT_LOCAL_LANG):TESSERACT_CDN_LANG
  };
  const worker=await module.createWorker(languages,module.OEM?.LSTM_ONLY??1,options);
  return {worker,module,source,version:module.version||TESSERACT_VERSION,languages:[...languages]};
}

export async function createTesseractWorker({language='eng',logger,errorHandler}={}){
  const languages=ocrLanguageCodes(language);
  let localError=null;
  if(await localManifestSupports(languages)){
    try{
      const module=await import(TESSERACT_LOCAL_MODULE);
      return await createWorkerFrom(module,{languages,logger,errorHandler,source:'local'});
    }catch(error){localError=error;}
  }
  try{
    const module=await import(TESSERACT_CDN_MODULE);
    const result=await createWorkerFrom(module,{languages,logger,errorHandler,source:'cdn'});
    return {...result,localError};
  }catch(cdnError){
    const error=new Error('OCR 엔진을 불러오지 못했습니다. 로컬 Tesseract 자산을 동기화하거나 네트워크 연결을 확인하세요.');
    error.cause={localError,cdnError};
    throw error;
  }
}
