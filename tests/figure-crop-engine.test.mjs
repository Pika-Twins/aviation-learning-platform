import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFigureAssetFromCrop,createFigureCropEvidence,normalizeCropRect,upsertFigureAssetRegistry,validateFigureCrop} from '../js/figure-crop-engine.js';

const intake={intakeId:'PDF-SU6-20260804',source:{publisher:'Gleim Publications',edition:'ATP 2020',checksum:'sha256:pdf'},target:{bankId:'FAA-ATP'}};
const input={intake,assetId:'figure-127-airspace',type:'figure',figureNumber:127,sourcePage:443,titleEn:'Airspace Classification',titleKo:'공역 등급 분류',altEn:'Airspace classification diagram',altKo:'공역 등급 분류 도표',deliveryPath:'assets/figures/figure-127-airspace.png',pageImageFileName:'page-443.png',pageImageChecksum:'sha256:image',imageWidth:2000,imageHeight:3000,crop:{startX:1500,startY:2200,endX:500,endY:800},questionIds:['FAA-ATP-SU6-001'],conceptIds:['FAA-AIRSPACE-CLASSIFICATION']};

test('normalizes reverse drag crop coordinates',()=>{
  assert.deepEqual(normalizeCropRect(input.crop,2000,3000),{x:500,y:800,width:1000,height:1400,normalized:{x:.25,y:.266667,width:.5,height:.466667}});
});

test('clamps crop coordinates to the source image',()=>{
  const crop=normalizeCropRect({startX:-10,startY:20,endX:500,endY:900},400,600);
  assert.deepEqual(crop,{x:0,y:20,width:400,height:580,normalized:{x:0,y:.033333,width:1,height:.966667}});
});

test('blocks missing image, source page, and tiny crops',()=>{
  const result=validateFigureCrop({...input,imageWidth:0,imageHeight:0,sourcePage:null,crop:{x:0,y:0,width:5,height:5}});
  assert.equal(result.valid,false);
  assert.ok(result.errors.includes('image-missing'));
  assert.ok(result.errors.includes('crop-too-small'));
  assert.ok(result.errors.includes('source-page-missing'));
});

test('builds Figure Library compatible crop metadata',()=>{
  const asset=buildFigureAssetFromCrop(input);
  assert.equal(asset.id,'figure-127-airspace');
  assert.equal(asset.status,'draft');
  assert.equal(asset.source.pdfPage,443);
  assert.equal(asset.source.crop.width,1000);
  assert.equal(asset.source.pageImage.checksum,'sha256:image');
  assert.deepEqual(asset.usage.questionIds,['FAA-ATP-SU6-001']);
  assert.ok(asset.review.reasons.includes('Copyright and permitted-use review required'));
});

test('upserts assets without duplicating registry rows',()=>{
  const first=buildFigureAssetFromCrop(input);
  const registry=upsertFigureAssetRegistry({assets:[{id:first.id,title:{en:'Old'}}]},first);
  assert.equal(registry.assets.length,1);
  assert.equal(registry.assets[0].title.en,'Airspace Classification');
});

test('creates archival crop evidence',()=>{
  const asset=buildFigureAssetFromCrop(input);
  const evidence=createFigureCropEvidence(asset,{generatedAt:'2026-08-04T01:00:00.000Z'});
  assert.equal(evidence.type,'alp-figure-crop-evidence');
  assert.equal(evidence.assetId,asset.id);
  assert.equal(evidence.source.crop.normalized.width,.5);
});
