import test from 'node:test';
import assert from 'node:assert/strict';
import {buildOcrIntakeState,buildOcrParserHandoff,buildOcrWorkspace,composeOcrParserText,composePdfTextItems,countOcrCharacters,isOcrHandoffExpired,normalizeOcrLanguage,normalizeOcrPageRange,normalizeOcrText,ocrLanguageCodes,shouldUseTextLayer,summarizeOcrWorkspace,updateOcrPage} from '../js/pdf-ocr-engine.js';

test('normalizes OCR text and counts visible characters',()=>{
  assert.equal(normalizeOcrText('A  \r\nB\n\n\nC\u00ad'),'A\nB\n\nC');
  assert.equal(countOcrCharacters('A B\nC'),3);
});

test('normalizes supported OCR languages',()=>{
  assert.equal(normalizeOcrLanguage('ENG+KOR'),'eng+kor');
  assert.equal(normalizeOcrLanguage('fra'),'eng');
  assert.deepEqual(ocrLanguageCodes('eng+kor'),['eng','kor']);
});

test('caps one OCR workspace at fifty pages',()=>{
  const range=normalizeOcrPageRange(10,90,120);
  assert.deepEqual({start:range.start,end:range.end,count:range.count,limited:range.limited},{start:10,end:59,count:50,limited:true});
});

test('composes PDF text items using end-of-line markers',()=>{
  const text=composePdfTextItems([{str:'Question 1',hasEOL:true},{str:'A. Alpha',hasEOL:true},{str:'B. Bravo'}]);
  assert.equal(text,'Question 1\nA. Alpha\nB. Bravo');
  assert.equal(shouldUseTextLayer(text,10),true);
  assert.equal(shouldUseTextLayer('short',10),false);
});

test('builds and updates a deterministic page queue',()=>{
  let workspace=buildOcrWorkspace({fileName:'scan.pdf',fileSize:1000,checksum:'sha256:abc',pageCount:4,pageStart:2,pageEnd:4,language:'eng',renderScale:2});
  assert.deepEqual(workspace.pages.map(page=>page.pageNumber),[2,3,4]);
  workspace=updateOcrPage(workspace,2,{status:'ocr-complete',source:'ocr',text:'Question 1',confidence:91.24});
  assert.equal(workspace.pages[0].confidence,91.2);
  assert.equal(workspace.pages[0].characterCount,9);
});

test('summarizes completion, errors, skips, and review requirements',()=>{
  let workspace=buildOcrWorkspace({fileName:'scan.pdf',fileSize:1000,checksum:'sha256:abc',pageCount:3,pageStart:1,pageEnd:3});
  workspace=updateOcrPage(workspace,1,{status:'text-layer',source:'text-layer',text:'Question one',reviewed:true});
  workspace=updateOcrPage(workspace,2,{status:'ocr-complete',source:'ocr',text:'Question two'});
  workspace=updateOcrPage(workspace,3,{status:'skipped',skipped:true});
  const summary=summarizeOcrWorkspace(workspace);
  assert.equal(summary.complete,2);
  assert.equal(summary.skipped,1);
  assert.equal(summary.reviewRemaining,1);
  assert.equal(summary.usable,2);
  assert.equal(summary.readyForParser,false);
  assert.throws(()=>buildOcrParserHandoff(workspace),/Parser 전달 조건/);
});

test('composes parser text with stable page evidence markers',()=>{
  let workspace=buildOcrWorkspace({fileName:'scan.pdf',fileSize:1000,checksum:'sha256:abc',pageCount:3,pageStart:1,pageEnd:3});
  workspace=updateOcrPage(workspace,1,{status:'reviewed',source:'ocr',text:'Q1. First',reviewed:true});
  workspace=updateOcrPage(workspace,2,{status:'skipped',skipped:true});
  workspace=updateOcrPage(workspace,3,{status:'reviewed',source:'manual',text:'Q2. Second',reviewed:true});
  assert.equal(composeOcrParserText(workspace),'--- Page 1 ---\nQ1. First\n\n--- Page 3 ---\nQ2. Second');
  const handoff=buildOcrParserHandoff(workspace,'2026-08-04T00:00:00.000Z');
  assert.equal(handoff.source.checksum,'sha256:abc');
  assert.equal(handoff.summary.readyForParser,true);
  assert.equal(isOcrHandoffExpired(handoff,new Date(handoff.expiresAt).getTime()-1),false);
  assert.equal(isOcrHandoffExpired(handoff,new Date(handoff.expiresAt).getTime()),true);
});

test('preserves matching intake metadata and clears stale source metadata',()=>{
  const base={intake:{intakeId:'PDF-OLD',source:{fileName:'old.pdf',checksum:'sha256:old',title:'Old',publisher:'Publisher',edition:'1'},target:{bankId:'FAA-ATP'},createdAt:'2026-01-01T00:00:00.000Z'}};
  const same=buildOcrWorkspace({fileName:'old.pdf',fileSize:500,checksum:'sha256:old',pageCount:10,pageStart:2,pageEnd:4});
  const preserved=buildOcrIntakeState(base,same,'FAA-ATP');
  assert.equal(preserved.intake.intakeId,'PDF-OLD');
  assert.equal(preserved.intake.source.publisher,'Publisher');
  const next=buildOcrWorkspace({fileName:'new.pdf',fileSize:600,checksum:'sha256:new',pageCount:10,pageStart:5,pageEnd:6});
  const reset=buildOcrIntakeState(base,next,'ATPL');
  assert.ok(reset.intake.intakeId.startsWith('PDF-OCR-'));
  assert.equal(reset.intake.source.publisher,'');
  assert.equal(reset.intake.source.title,'new');
  assert.equal(reset.intake.target.bankId,'ATPL');
});
