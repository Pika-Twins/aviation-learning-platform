import test from 'node:test';
import assert from 'node:assert/strict';
import {readdir,readFile,stat} from 'node:fs/promises';
import path from 'node:path';

const ROOT=process.cwd();
const ATTRIBUTE_RE=/\b(?:href|src)\s*=\s*["']([^"']+)["']/gi;
const SKIP_RE=/^(?:https?:|mailto:|tel:|data:|blob:|javascript:|#)/i;

async function exists(filePath){
  try{return (await stat(filePath)).isFile();}catch{return false;}
}

function localTarget(page,raw){
  const clean=raw.split('#')[0].split('?')[0].trim();
  if(!clean||SKIP_RE.test(clean)||clean.startsWith('//'))return null;
  const decoded=decodeURIComponent(clean);
  return decoded.startsWith('/')
    ? path.join(ROOT,decoded.replace(/^\/+/,''))
    : path.resolve(path.dirname(page),decoded);
}

test('all static HTML navigation and asset references resolve to repository files',async()=>{
  const pages=(await readdir(ROOT,{withFileTypes:true}))
    .filter(entry=>entry.isFile()&&entry.name.endsWith('.html'))
    .map(entry=>path.join(ROOT,entry.name));
  assert.ok(pages.length>0,'No root HTML entry points found.');

  const missing=[];
  for(const page of pages){
    const html=await readFile(page,'utf8');
    for(const match of html.matchAll(ATTRIBUTE_RE)){
      const target=localTarget(page,match[1]);
      if(target&&!(await exists(target))){
        missing.push(`${path.basename(page)} -> ${match[1]}`);
      }
    }
  }

  assert.deepEqual(missing,[],`Broken static references:\n${missing.join('\n')}`);
});
