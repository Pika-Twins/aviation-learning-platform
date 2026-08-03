import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {resolve} from 'node:path';

const root=resolve(process.cwd());
const readJson=async path=>JSON.parse(await readFile(resolve(root,path),'utf8'));

function extractCacheVersion(source){
  const match=source.match(/const\s+CACHE_NAME\s*=\s*['"]alp-v([^'"]+)['"]/);
  return match?.[1]??null;
}

function extractAppShell(source){
  const match=source.match(/const\s+APP_SHELL\s*=\s*\[([\s\S]*?)\];/);
  if(!match)return [];
  return [...match[1].matchAll(/['"](\.\/[^'"]+)['"]/g)].map(item=>item[1].replace(/^\.\//,''));
}

test('release package versions stay synchronized',async()=>{
  const [pkg,lock,manifest,sw]=await Promise.all([
    readJson('package.json'),
    readJson('package-lock.json'),
    readJson('release-manifest.json'),
    readFile(resolve(root,'sw.js'),'utf8')
  ]);
  const versions=[pkg.version,lock.version,lock.packages?.['']?.version,manifest.packageVersion,extractCacheVersion(sw)];
  assert.equal(new Set(versions).size,1,`version mismatch: ${versions.join(', ')}`);
});

test('every release entry point exists and is available offline',async()=>{
  const [manifest,sw]=await Promise.all([
    readJson('release-manifest.json'),
    readFile(resolve(root,'sw.js'),'utf8')
  ]);
  const shell=new Set(extractAppShell(sw));
  const missingFiles=[];
  const missingCache=[];
  for(const entry of manifest.entryPoints??[]){
    try{await access(resolve(root,entry));}catch{missingFiles.push(entry);}
    if(!shell.has(entry))missingCache.push(entry);
  }
  assert.deepEqual(missingFiles,[],`missing release entry points: ${missingFiles.join(', ')}`);
  assert.deepEqual(missingCache,[],`entry points absent from APP_SHELL: ${missingCache.join(', ')}`);
});
