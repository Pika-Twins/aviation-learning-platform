import {PDFJS_VERSION} from './pdf-page-render-engine.js';

export const PDFJS_LOCAL_MODULE='./vendor/pdfjs/pdf.mjs';
export const PDFJS_LOCAL_WORKER='./vendor/pdfjs/pdf.worker.mjs';
export const PDFJS_CDN_MODULE=`https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build/pdf.min.mjs`;
export const PDFJS_CDN_WORKER=`https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build/pdf.worker.min.mjs`;

function sameOriginUrl(path){return new URL(path,document.baseURI).href;}

async function importLocal(){
  const module=await import(PDFJS_LOCAL_MODULE);
  module.GlobalWorkerOptions.workerSrc=sameOriginUrl(PDFJS_LOCAL_WORKER);
  return {module,source:'local',version:module.version||PDFJS_VERSION};
}

async function importCdn(localError){
  const module=await import(PDFJS_CDN_MODULE);
  module.GlobalWorkerOptions.workerSrc=PDFJS_CDN_WORKER;
  return {module,source:'cdn',version:module.version||PDFJS_VERSION,localError};
}

export async function loadPdfJs(){
  try{return await importLocal();}
  catch(localError){
    try{return await importCdn(localError);}
    catch(cdnError){
      const error=new Error('PDF.js를 불러오지 못했습니다. 로컬 vendor 자산을 동기화하거나 네트워크 연결을 확인하세요.');
      error.cause={localError,cdnError};
      throw error;
    }
  }
}
