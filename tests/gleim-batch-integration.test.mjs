import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';

const here=dirname(fileURLToPath(import.meta.url));
const root=join(here,'..');
const read=path=>readFileSync(join(root,path),'utf8');

test('Gleim batch browser modules pass syntax checks',()=>{
  for(const path of ['js/gleim-batch-engine.js','js/gleim-batch-import.js'])execFileSync(process.execPath,['--check',join(root,path)],{stdio:'pipe'});
});

test('Gleim manifest and engine agree on eight units and 1006 questions',async()=>{
  const manifest=JSON.parse(read('data/gleim/manifest.json'));
  const {GLEIM_ATP_EXPECTED_TOTAL,GLEIM_ATP_UNITS}=await import('../js/gleim-batch-engine.js');
  assert.equal(manifest.expectedTotalQuestions,1006);
  assert.equal(manifest.expectedTotalQuestions,GLEIM_ATP_EXPECTED_TOTAL);
  assert.deepEqual(manifest.units.map(row=>[row.unit,row.expectedQuestions]),GLEIM_ATP_UNITS.map(row=>[row.unit,row.expectedQuestions]));
  assert.equal(manifest.units.reduce((sum,row)=>sum+row.expectedQuestions,0),1006);
});

test('Gleim batch page exposes gated extraction save and download controls',()=>{
  const html=read('gleim-import.html');
  for(const id of ['gleimPdfFiles','extractGleim','unitGrid','batchIssues','saveGleim','downloadGleim'])assert.match(html,new RegExp(`id="${id}"`));
  assert.match(html,/1,006문항/);
  assert.match(html,/translation-pending/);
  assert.match(html,/js\/gleim-batch-import\.js/);
});

test('bookshelf links to Gleim import and PWA caches all batch assets',()=>{
  const manager=read('local-bank-manager.html'),sw=read('sw.js'),release=JSON.parse(read('release-manifest.json'));
  assert.match(manager,/gleim-import\.html/);
  for(const token of ['gleim-import.html','css/gleim-import.css','js/gleim-batch-engine.js','js/gleim-batch-import.js','data/gleim/manifest.json'])assert.match(sw,new RegExp(token.replaceAll('.','\\.')));
  assert.ok(release.entryPoints.includes('gleim-import.html'));
});
