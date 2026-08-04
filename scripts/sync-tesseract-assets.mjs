import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';

const VERSION='7.0.0';
const CORE_VERSION='7.0.0';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const TARGET=path.join(ROOT,'vendor','tesseract');
const CORE_TARGET=path.join(TARGET,'core');
const LANG_TARGET=path.join(TARGET,'lang-data');
const PACKAGE_BASE=`https://cdn.jsdelivr.net/npm/tesseract.js@${VERSION}`;
const CORE_BASE=`https://cdn.jsdelivr.net/npm/tesseract.js-core@${CORE_VERSION}`;
const LANG_BASE='https://tessdata.projectnaptha.com/4.0.0';
const languageArgument=process.argv.find(value=>value.startsWith('--languages='))?.split('=')[1]||process.env.TESSERACT_LANGUAGES||'eng';
const languages=[...new Set(languageArgument.split(',').map(value=>value.trim().toLowerCase()).filter(Boolean))];
const CORE_FILES=[
  'tesseract-core-lstm.wasm.js','tesseract-core-lstm.wasm',
  'tesseract-core-simd-lstm.wasm.js','tesseract-core-simd-lstm.wasm',
  'tesseract-core-relaxedsimd-lstm.wasm.js','tesseract-core-relaxedsimd-lstm.wasm'
];
const ASSETS=[
  {source:`${PACKAGE_BASE}/dist/tesseract.esm.min.js`,target:path.join(TARGET,'tesseract.esm.min.js'),minimumBytes:50000},
  {source:`${PACKAGE_BASE}/dist/worker.min.js`,target:path.join(TARGET,'worker.min.js'),minimumBytes:50000},
  {source:`${PACKAGE_BASE}/LICENSE.md`,target:path.join(TARGET,'LICENSE.md'),minimumBytes:5000},
  {source:`${CORE_BASE}/LICENSE`,target:path.join(CORE_TARGET,'LICENSE'),minimumBytes:5000},
  ...CORE_FILES.map(file=>({source:`${CORE_BASE}/${file}`,target:path.join(CORE_TARGET,file),minimumBytes:file.endsWith('.wasm')?1000000:50000})),
  ...languages.map(language=>({source:`${LANG_BASE}/${language}.traineddata.gz`,target:path.join(LANG_TARGET,`${language}.traineddata.gz`),minimumBytes:1000000}))
];

async function download(asset){
  const response=await fetch(asset.source,{headers:{'user-agent':'ALP Tesseract vendor sync'}});
  if(!response.ok)throw new Error(`${asset.source} 다운로드 실패: ${response.status}`);
  const content=Buffer.from(await response.arrayBuffer());
  if(content.length<asset.minimumBytes)throw new Error(`${path.basename(asset.target)} 크기가 예상보다 작습니다: ${content.length}`);
  await fs.mkdir(path.dirname(asset.target),{recursive:true});
  await fs.writeFile(asset.target,content);
  return {file:path.relative(TARGET,asset.target).replaceAll(path.sep,'/'),bytes:content.length,source:asset.source};
}

async function main(){
  await fs.mkdir(TARGET,{recursive:true});
  const files=[];
  for(const asset of ASSETS)files.push(await download(asset));
  const manifest={schemaVersion:'1.0',library:'Tesseract.js',version:VERSION,coreVersion:CORE_VERSION,license:'Apache-2.0',languageData:'tessdata.projectnaptha.com/4.0.0',languages,syncedAt:new Date().toISOString(),files};
  await fs.writeFile(path.join(TARGET,'manifest.json'),`${JSON.stringify(manifest,null,2)}\n`,'utf8');
  console.log(`Tesseract.js ${VERSION} 로컬 자산 동기화 완료: ${languages.join(', ')} · ${TARGET}`);
}

main().catch(error=>{console.error(error.message);process.exitCode=1;});
