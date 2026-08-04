import {PDFJS_VERSION} from './pdf-page-render-engine.js';

export const PDFJS_LOCAL_MODULE='../vendor/pdfjs/pdf.mjs';
export const PDFJS_LOCAL_WORKER='../vendor/pdfjs/pdf.worker.mjs';
export const PDFJS_LOCAL_LEGACY_MODULE='../vendor/pdfjs/legacy/pdf.mjs';
export const PDFJS_LOCAL_LEGACY_WORKER='../vendor/pdfjs/legacy/pdf.worker.mjs';
export const PDFJS_CDN_MODULE=`https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build/pdf.min.mjs`;
export const PDFJS_CDN_WORKER=`https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build/pdf.worker.min.mjs`;
export const PDFJS_CDN_LEGACY_MODULE=`https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/legacy/build/pdf.min.mjs`;
export const PDFJS_CDN_LEGACY_WORKER=`https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/legacy/build/pdf.worker.min.mjs`;

async function importLocal(modulePath,workerPath,variant){
  const module=await import(modulePath);
  module.GlobalWorkerOptions.workerSrc=new URL(workerPath,import.meta.url).href;
  return {module,source:'local',variant,version:module.version||PDFJS_VERSION};
}

async function importCdn(modulePath,workerPath,variant,previousErrors=[]){
  const module=await import(modulePath);
  module.GlobalWorkerOptions.workerSrc=workerPath;
  return {module,source:'cdn',variant,version:module.version||PDFJS_VERSION,previousErrors};
}

export async function loadPdfJs(){
  const errors=[];
  try{return await importLocal(PDFJS_LOCAL_MODULE,PDFJS_LOCAL_WORKER,'modern');}catch(error){errors.push(error);}
  try{return await importLocal(PDFJS_LOCAL_LEGACY_MODULE,PDFJS_LOCAL_LEGACY_WORKER,'legacy');}catch(error){errors.push(error);}
  try{return await importCdn(PDFJS_CDN_MODULE,PDFJS_CDN_WORKER,'modern',errors);}catch(error){errors.push(error);}
  try{return await importCdn(PDFJS_CDN_LEGACY_MODULE,PDFJS_CDN_LEGACY_WORKER,'legacy',errors);}catch(error){errors.push(error);}
  const failure=new Error('PDF.js를 불러오지 못했습니다. 로컬 vendor 자산을 동기화하거나 네트워크 연결을 확인하세요.');
  failure.cause=errors;
  throw failure;
}
