import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {buildFigureAssetFromCrop,createFigureCropEvidence} from '../js/figure-crop-engine.js';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');

function validInput(overrides={}){
  return {intake:{intakeId:'INTAKE-1',source:{fileName:'source.pdf',checksum:'sha256:pdf'}},assetId:'figure-1',type:'figure',sourcePage:1,figureNumber:1,titleEn:'Figure 1',titleKo:'그림 1',altEn:'Figure 1.',altKo:'그림 1.',deliveryPath:'assets/figures/figure-1.png',pageImageFileName:'page-1.png',pageImageChecksum:'sha256:page',imageWidth:1000,imageHeight:1400,crop:{x:100,y:100,width:500,height:400},questionIds:[],conceptIds:[],...overrides};
}

test('Figure assets preserve text draft Evidence and review reasons',()=>{
  const draft=buildFigureAssetFromCrop(validInput());
  assert.equal(draft.source.textDraft.type,'alp-figure-text-draft');
  assert.equal(draft.source.textDraft.status,'suggested');
  assert.ok(draft.review.reasons.includes('Automatic Figure title and alt-text draft verification required'));
  const evidence=createFigureCropEvidence(draft,{generatedAt:'2026-08-04T00:00:00.000Z'});
  assert.equal(evidence.source.textDraft.status,'suggested');
  const reviewed=buildFigureAssetFromCrop(validInput({textDraftReviewed:true}));
  assert.equal(reviewed.source.textDraft.status,'reviewed');
  assert.equal(reviewed.source.textDraft.reviewRequired,false);
  assert.ok(!reviewed.review.reasons.includes('Automatic Figure title and alt-text draft verification required'));
});

test('Figure Crop exposes generation, status, and review controls',async()=>{
  const html=await read('figure-crop.html'),controller=await read('js/figure-crop.js');
  for(const token of ['generateTextDraft','textDraftState','textDraftReviewed','textDraftEvidence'])assert.match(html,new RegExp(token));
  assert.match(controller,/buildFigureTextDraft/);
  assert.match(controller,/applyFigureTextDraft/);
  assert.match(controller,/textDraftReviewed/);
  assert.match(controller,/event\.isTrusted/);
});

test('Batch Extract augments every card without replacing operator text in bulk',async()=>{
  const html=await read('pdf-batch-extract.html'),controller=await read('js/pdf-batch-text-draft.js');
  assert.match(html,/generateAllTextDrafts/);
  assert.match(html,/pdf-batch-text-draft\.js/);
  assert.match(controller,/MutationObserver/);
  assert.match(controller,/mode==='safe'/);
  assert.match(controller,/genericValue/);
  assert.match(controller,/dispatchEvent\(new Event\('input'/);
});

test('PWA and syntax contracts register Figure text draft modules',async()=>{
  const sw=await read('sw.js'),pkg=await read('package.json');
  for(const path of ['./js/figure-text-draft-engine.js','./js/pdf-batch-text-draft.js'])assert.match(sw,new RegExp(path.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
  assert.match(pkg,/node --check js\/figure-text-draft-engine\.js/);
  assert.match(pkg,/node --check js\/pdf-batch-text-draft\.js/);
  for(const path of ['js/figure-text-draft-engine.js','js/pdf-batch-text-draft.js','js/figure-crop-engine.js','js/figure-crop.js'])execFileSync(process.execPath,['--check',fileURLToPath(new URL(path,root))],{stdio:'pipe'});
});
