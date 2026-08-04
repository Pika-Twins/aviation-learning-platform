import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCaptionAssistResult,createCaptionFromOcrBand,createCaptionOcrBands,extractFigureCaptionReference,groupTextItemsIntoLines,linkCaptionsToCandidates,normalizeCaptionReference} from '../js/pdf-caption-link-engine.js';

test('normalizes English and Korean Figure caption references',()=>{
  assert.deepEqual(normalizeCaptionReference('127a'),{reference:'127A',figureNumber:127,suffix:'A'});
  assert.equal(extractFigureCaptionReference('Refer to Figure 127A for the procedure.').reference,'127A');
  assert.equal(extractFigureCaptionReference('Fig. 42: Holding pattern').figureNumber,42);
  assert.equal(extractFigureCaptionReference('그림 18 항공로 구조').reference,'18');
  assert.equal(extractFigureCaptionReference('19번 도표').figureNumber,19);
  assert.equal(extractFigureCaptionReference('No numbered caption here'),null);
});

test('groups positioned text items into stable lines',()=>{
  const lines=groupTextItemsIntoLines([
    {text:'Figure',x:100,y:300,width:45,height:16},
    {text:'127.',x:150,y:301,width:28,height:16},
    {text:'Class B airspace',x:184,y:300,width:120,height:16},
    {text:'Body text',x:80,y:100,width:80,height:15}
  ],{pageWidth:800,pageHeight:1000});
  assert.equal(lines.length,2);
  assert.equal(lines[1].reference.reference,'127');
  assert.match(lines[1].text,/Figure 127/);
});

test('links a caption below the nearest Figure candidate',()=>{
  const captions=[{id:'caption-1',text:'Figure 127. Class B airspace',reference:extractFigureCaptionReference('Figure 127. Class B airspace'),source:'text-layer',x:120,y:560,width:300,height:22}];
  const candidates=[
    {id:'region-1',score:82,crop:{x:100,y:200,width:340,height:330}},
    {id:'region-2',score:88,crop:{x:500,y:150,width:220,height:240}}
  ];
  const links=linkCaptionsToCandidates(captions,candidates,{pageWidth:800,pageHeight:1000});
  assert.equal(links.length,1);
  assert.equal(links[0].candidateId,'region-1');
  assert.equal(links[0].figureNumber,127);
  assert.equal(links[0].relation,'below');
  assert.ok(links[0].score>60);
});

test('creates bounded OCR bands and caption records',()=>{
  const candidates=[{id:'region-1',crop:{x:100,y:200,width:300,height:320}}];
  const bands=createCaptionOcrBands(candidates,800,1000);
  assert.equal(bands.length,2);
  assert.equal(bands[0].candidateId,'region-1');
  const caption=createCaptionFromOcrBand(bands[0],'FIGURE 88A - Navigation display',91.4);
  assert.equal(caption.reference.reference,'88A');
  assert.equal(caption.candidateId,'region-1');
  assert.equal(caption.confidence,91.4);
});

test('builds page block and selected caption-link evidence',()=>{
  const textItems=[
    {text:'Question body',x:60,y:80,width:150,height:14},
    {text:'Figure 9. Flight director',x:110,y:610,width:220,height:16}
  ];
  const candidates=[{id:'region-1',score:80,crop:{x:90,y:220,width:280,height:360}}];
  const first=buildCaptionAssistResult({textItems,candidates,pageWidth:800,pageHeight:1000});
  assert.equal(first.pageLayout.bodyBlockCount,1);
  assert.equal(first.captionCount,1);
  assert.equal(first.linkCount,1);
  const selected=buildCaptionAssistResult({textItems,candidates,selectedLinkId:first.links[0].id,pageWidth:800,pageHeight:1000});
  assert.equal(selected.selectedLink.reference,'9');
  assert.equal(selected.selectedLink.candidateId,'region-1');
});
