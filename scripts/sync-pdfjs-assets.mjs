import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';

const VERSION='6.1.200';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const TARGET=path.join(ROOT,'vendor','pdfjs');
const BASE=`https://cdn.jsdelivr.net/npm/pdfjs-dist@${VERSION}`;
const ASSETS=[
  {source:`${BASE}/build/pdf.mjs`,target:'pdf.mjs',minimumBytes:500000,versioned:true},
  {source:`${BASE}/build/pdf.worker.mjs`,target:'pdf.worker.mjs',minimumBytes:1000000,versioned:true},
  {source:`${BASE}/legacy/build/pdf.mjs`,target:'legacy/pdf.mjs',minimumBytes:500000,versioned:true},
  {source:`${BASE}/legacy/build/pdf.worker.mjs`,target:'legacy/pdf.worker.mjs',minimumBytes:1000000,versioned:true},
  {source:`${BASE}/LICENSE`,target:'LICENSE',minimumBytes:5000,versioned:false}
];

async function download(asset){
  const response=await fetch(asset.source,{headers:{'user-agent':'ALP PDF.js vendor sync'}});
  if(!response.ok)throw new Error(`${asset.source} 다운로드 실패: ${response.status}`);
  const content=Buffer.from(await response.arrayBuffer());
  if(content.length<asset.minimumBytes)throw new Error(`${asset.target} 크기가 예상보다 작습니다: ${content.length}`);
  if(asset.versioned&&!content.includes(Buffer.from(VERSION)))throw new Error(`${asset.target}에서 PDF.js ${VERSION} 버전을 확인하지 못했습니다.`);
  const output=path.join(TARGET,asset.target);
  await fs.mkdir(path.dirname(output),{recursive:true});
  await fs.writeFile(output,content);
  return {file:asset.target,bytes:content.length,source:asset.source};
}

async function main(){
  await fs.mkdir(TARGET,{recursive:true});
  const files=[];
  for(const asset of ASSETS)files.push(await download(asset));
  const manifest={schemaVersion:'1.0',library:'Mozilla PDF.js',version:VERSION,license:'Apache-2.0',syncedAt:new Date().toISOString(),files};
  await fs.writeFile(path.join(TARGET,'manifest.json'),`${JSON.stringify(manifest,null,2)}\n`,'utf8');
  console.log(`PDF.js ${VERSION} modern/legacy 로컬 자산 동기화 완료: ${TARGET}`);
}

main().catch(error=>{console.error(error.message);process.exitCode=1;});
