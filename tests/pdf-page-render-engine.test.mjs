import test from 'node:test';
import assert from 'node:assert/strict';
import {Blob} from 'node:buffer';
import {PDFJS_VERSION,buildPdfRenderHandoff,buildPdfRenderIntakeState,calculatePdfRenderPlan,isPdfRenderHandoffExpired,normalizePdfPageNumber,normalizePdfRotation,pdfRenderFileName} from '../js/pdf-page-render-engine.js';

test('PDF.js version is pinned',()=>assert.equal(PDFJS_VERSION,'6.1.200'));

test('page numbers are clamped to the loaded document',()=>{
  assert.equal(normalizePdfPageNumber(0,12),1);
  assert.equal(normalizePdfPageNumber(7.8,12),7);
  assert.equal(normalizePdfPageNumber(99,12),12);
});

test('rotation is normalized to right angles',()=>{
  assert.equal(normalizePdfRotation(-90),270);
  assert.equal(normalizePdfRotation(100),90);
  assert.equal(normalizePdfRotation(450),90);
});

test('render plan respects rotation and pixel cap',()=>{
  const plan=calculatePdfRenderPlan({pageWidth:1000,pageHeight:2000,requestedScale:4,maxPixels:2000000,rotation:90});
  assert.equal(plan.rotation,90);
  assert.equal(plan.outputWidth,2000);
  assert.equal(plan.outputHeight,1000);
  assert.equal(plan.pixels,2000000);
  assert.equal(plan.limited,true);
});

test('render plan keeps requested scale when within limit',()=>{
  const plan=calculatePdfRenderPlan({pageWidth:600,pageHeight:800,requestedScale:2,rotation:0});
  assert.equal(plan.scale,2);
  assert.equal(plan.outputWidth,1200);
  assert.equal(plan.outputHeight,1600);
  assert.equal(plan.limited,false);
});

test('same PDF preserves Intake metadata while updating rendered page',()=>{
  const state={intake:{intakeId:'INTAKE-1',source:{fileName:'source.pdf',checksum:'sha256:abc',publisher:'Publisher',edition:'2026',pageRange:{start:1,end:10}},target:{bankId:'FAA-ATP'}}};
  const next=buildPdfRenderIntakeState(state,{pdfFileName:'source.pdf',pdfChecksum:'sha256:abc',pageNumber:7,pageCount:10});
  assert.equal(next.intake.intakeId,'INTAKE-1');
  assert.equal(next.intake.source.publisher,'Publisher');
  assert.deepEqual(next.intake.source.pageRange,{start:7,end:7});
  assert.equal(next.intake.target.bankId,'FAA-ATP');
});

test('different PDF creates a clean render Intake and drops stale source metadata',()=>{
  const state={intake:{intakeId:'OLD',source:{fileName:'old.pdf',checksum:'sha256:old',publisher:'Old Publisher'},target:{bankId:'FAA-ATP'}}};
  const next=buildPdfRenderIntakeState(state,{pdfFileName:'new.pdf',pdfChecksum:'sha256:abcdef1234567890',pageNumber:2,pageCount:4});
  assert.equal(next.intake.intakeId,'PDF-RENDER-ABCDEF123456');
  assert.equal(next.intake.source.fileName,'new.pdf');
  assert.equal(next.intake.source.publisher,undefined);
  assert.equal(next.intake.target.bankId,'FAA-ATP');
});

test('handoff records preserve source and crop context',()=>{
  const createdAt='2026-08-04T00:00:00.000Z';
  const record=buildPdfRenderHandoff({id:'handoff-1',blob:new Blob(['png'],{type:'image/png'}),fileName:'page.png',pdfFileName:'source.pdf',pdfChecksum:'sha256:test',pageNumber:4,pageCount:10,rotation:90,scale:2,renderedWidth:1200,renderedHeight:1600,intakeId:'INTAKE-1',figure:'127',questionId:'Q-1',returnUrl:'content-studio.html',createdAt});
  assert.equal(record.source.pageNumber,4);
  assert.equal(record.source.rotation,90);
  assert.equal(record.context.figure,'127');
  assert.equal(record.context.questionId,'Q-1');
  assert.equal(isPdfRenderHandoffExpired(record,new Date(createdAt).getTime()+1000),false);
  assert.equal(isPdfRenderHandoffExpired(record,new Date(record.expiresAt).getTime()),true);
});

test('rendered filenames are stable and safe',()=>assert.equal(pdfRenderFileName('ATPL Qmark.pdf',12),'ATPL-Qmark-page-12.png'));
