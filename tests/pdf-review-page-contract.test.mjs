import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('PDF review page exposes editing and handoff controls',()=>{
  const html=fs.readFileSync(new URL('../pdf-review.html',import.meta.url),'utf8');
  for(const token of ['id="questionList"','id="questionEditor"','id="downloadImport"','id="sendImport"','js/pdf-review.js','css/pdf-review.css'])assert.ok(html.includes(token),token);
});

test('Import Preview loads the handoff adapter after its main controller',()=>{
  const html=fs.readFileSync(new URL('../import.html',import.meta.url),'utf8');
  const main=html.indexOf('js/import-preview.js'),handoff=html.indexOf('js/import-handoff.js');
  assert.ok(main>=0,'main controller');
  assert.ok(handoff>main,'handoff adapter order');
});

test('service worker caches the PDF review workflow',()=>{
  const source=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  for(const path of ['./pdf-review.html','./css/pdf-review.css','./js/pdf-review-engine.js','./js/pdf-review.js','./js/import-handoff.js'])assert.ok(source.includes(path),path);
});
