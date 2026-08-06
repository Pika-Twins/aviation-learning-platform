import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('PDF import page exposes the simple PDF to CBT flow',()=>{
  const html=fs.readFileSync(new URL('../pdf-import.html',import.meta.url),'utf8');
  for(const token of ['id="pdfTitle"','id="pdfFile"','id="pdfLanguage"','id="extractPdf"','id="pdfExtractedText"','id="parserCandidates"','id="translateAll"','id="saveQuestionBank"','js/pdf-import.js','css/pdf-import.css'])assert.ok(html.includes(token),token);
  assert.match(html,/제목과 PDF만 선택하세요/);
  assert.match(html,/PDF → CBT/);
  assert.doesNotMatch(html,/문제은행 ID|출판사|판본|예상 문항 수/);
});

test('service worker caches the simple PDF import engine and workspace',()=>{
  const source=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  for(const path of ['./pdf-import.html','./js/pdf-question-parser.js','./js/simple-pdf-cbt-engine.js','./js/pdf-import.js','./js/pdfjs-loader.js','./css/pdf-import.css'])assert.ok(source.includes(path),path);
});
