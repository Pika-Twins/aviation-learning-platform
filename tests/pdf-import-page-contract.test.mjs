import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('PDF intake page loads required assets and parser controls',()=>{
  const html=fs.readFileSync(new URL('../pdf-import.html',import.meta.url),'utf8');
  for(const token of ['id="pdfFile"','id="pdfIntakeForm"','id="downloadDraft"','id="pdfExtractedText"','id="parsePdfText"','id="downloadParsedDraft"','js/pdf-import.js','css/pdf-import.css'])assert.ok(html.includes(token),token);
});

test('service worker caches PDF intake and parser workspace',()=>{
  const source=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  for(const path of ['./pdf-import.html','./js/pdf-import-engine.js','./js/pdf-question-parser.js','./js/pdf-import.js','./css/pdf-import.css'])assert.ok(source.includes(path),path);
});
