import test from 'node:test';
import assert from 'node:assert/strict';
import {buildLayoutAssistResult,createBinaryMap,detectFigureCandidates,estimateDeskewAngle,normalizeLayoutCrop,normalizedLayoutCrop,rotateCanvasDimensions} from '../js/pdf-layout-assist-engine.js';
import {buildPdfRenderHandoff,normalizePdfLayoutAssist} from '../js/pdf-page-render-engine.js';
import {buildFigureAssetFromCrop} from '../js/figure-crop-engine.js';

function binaryPage(width,height){return {width,height,pixels:new Uint8Array(width*height)};}
function fillRect(page,x,y,width,height,pattern=1){
  for(let row=y;row<Math.min(page.height,y+height);row+=1){
    for(let column=x;column<Math.min(page.width,x+width);column+=1){
      if(pattern===1||(row+column)%pattern===0)page.pixels[row*page.width+column]=1;
    }
  }
}

test('normalizes layout crops and normalized coordinates',()=>{
  assert.deepEqual(normalizeLayoutCrop({x:-10,y:20,width:200,height:100},120,80),{x:0,y:20,width:120,height:60});
  assert.deepEqual(normalizedLayoutCrop({x:20,y:10,width:40,height:20},100,50),{x:.2,y:.2,width:.4,height:.4});
});

test('creates a binary map from RGBA data',()=>{
  const image={width:2,height:1,data:new Uint8ClampedArray([0,0,0,255,255,255,255,255])};
  const binary=createBinaryMap(image,{threshold:128});
  assert.deepEqual([...binary.pixels],[1,0]);
  assert.equal(binary.darkCount,1);
});

test('estimates correction angle for slanted text lines',()=>{
  const page=binaryPage(220,140),skew=2*Math.PI/180;
  for(const base of [20,42,64,86,108]){
    for(let x=15;x<205;x+=1){
      const y=Math.round(base+(x-15)*Math.tan(skew));
      for(let thickness=-1;thickness<=1;thickness+=1)if(y+thickness>=0&&y+thickness<page.height)page.pixels[(y+thickness)*page.width+x]=1;
    }
  }
  const result=estimateDeskewAngle(page,{limit:3,step:.25,sampleStep:1});
  assert.ok(result.angle<=-1.5&&result.angle>=-2.5,result.angle);
  assert.equal(result.recommended,true);
  assert.ok(result.score>result.baselineScore);
});

test('detects a large non-text region while rejecting thin text lines',()=>{
  const page=binaryPage(240,320);
  for(const y of [25,42,59,76])fillRect(page,20,y,180,2,1);
  fillRect(page,52,126,138,118,3);
  fillRect(page,70,145,95,8,1);
  fillRect(page,82,180,70,45,2);
  const candidates=detectFigureCandidates(page,{cellSize:6,limit:6});
  assert.ok(candidates.length>=1);
  const center=candidates.find(item=>item.crop.x<120&&item.crop.x+item.crop.width>120&&item.crop.y<185&&item.crop.y+item.crop.height>185);
  assert.ok(center,JSON.stringify(candidates));
  assert.ok(center.crop.height>60);
});

test('calculates rotated canvas bounds',()=>{
  const dimensions=rotateCanvasDimensions(1000,700,2);
  assert.ok(dimensions.width>1000);
  assert.ok(dimensions.height>700);
});

test('builds selected candidate evidence and clamps handoff crop',()=>{
  const assist=buildLayoutAssistResult({deskew:{angle:-1.5,confidence:62,applied:true},candidates:[{id:'region-1',score:88,crop:{x:90,y:50,width:500,height:300},normalized:{x:.09,y:.1,width:.5,height:.6},method:'dark-region-components-v1'}],selectedId:'region-1',imageWidth:1000,imageHeight:500});
  const normalized=normalizePdfLayoutAssist(assist,400,300);
  assert.deepEqual(normalized.selectedCandidate.crop,{x:90,y:50,width:310,height:250});
  const handoff=buildPdfRenderHandoff({blob:new Blob(['png'],{type:'image/png'}),pageNumber:4,pageCount:10,renderedWidth:400,renderedHeight:300,layoutAssist:assist});
  assert.equal(handoff.source.deskewAngle,-1.5);
  assert.equal(handoff.assist.reviewRequired,true);
});

test('Figure assets preserve automatic layout assist review evidence',()=>{
  const asset=buildFigureAssetFromCrop({intake:{intakeId:'PDF-1',source:{checksum:'sha256:abc'},target:{bankId:'FAA-ATP'}},assetId:'figure-test',type:'figure',sourcePage:4,titleEn:'Test',titleKo:'테스트',deliveryPath:'assets/figures/figure-test.png',pageImageFileName:'page.png',pageImageChecksum:'sha256:image',imageWidth:400,imageHeight:300,crop:{x:20,y:30,width:200,height:100},layoutAssist:{schemaVersion:'1.0',type:'alp-pdf-layout-assist',deskew:{angle:-1,confidence:55,applied:true,method:'projection-profile-v1'},candidateCount:2,selectedCandidate:{id:'region-1',score:80,crop:{x:20,y:30,width:200,height:100},normalized:{x:.05,y:.1,width:.5,height:.333},method:'dark-region-components-v1'}}});
  assert.equal(asset.source.extractionAssist.selectedCandidate.id,'region-1');
  assert.ok(asset.review.reasons.includes('Automatic layout assist verification required'));
});
