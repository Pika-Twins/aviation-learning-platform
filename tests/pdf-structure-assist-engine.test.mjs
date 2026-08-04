import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStructureAssistResult,detectTableCandidates,extractPanelLabel,findPanelLabels,linkPanelLabels,splitFigureCandidatePanels} from '../js/pdf-structure-assist-engine.js';

function binary(width,height){return {width,height,pixels:new Uint8Array(width*height)};}
function fill(map,x,y,width,height){for(let row=y;row<y+height;row+=1){for(let column=x;column<x+width;column+=1)map.pixels[row*map.width+column]=1;}}
function hline(map,x1,x2,y){fill(map,x1,y,x2-x1+1,1);}
function vline(map,x,y1,y2){fill(map,x,y1,1,y2-y1+1);}

test('detects a ruled 3 by 3 table',()=>{
  const map=binary(120,100);
  for(const y of [20,40,60,80])hline(map,10,100,y);
  for(const x of [10,40,70,100])vline(map,x,20,80);
  const tables=detectTableCandidates(map);
  assert.equal(tables.length,1);
  assert.equal(tables[0].rows,3);
  assert.equal(tables[0].columns,3);
  assert.ok(tables[0].score>60);
  assert.equal(tables[0].method,'rule-intersection-grid-v1');
});

test('splits a Figure candidate across a strong vertical gutter',()=>{
  const map=binary(120,80);
  fill(map,12,12,42,56);
  fill(map,66,12,42,56);
  const group=splitFigureCandidatePanels(map,{id:'region-1',crop:{x:10,y:10,width:100,height:60}});
  assert.ok(group);
  assert.equal(group.rows,1);
  assert.equal(group.columns,2);
  assert.equal(group.panels.length,2);
  assert.ok(group.verticalGaps.length>=1);
});

test('normalizes English and Korean panel labels',()=>{
  assert.equal(extractPanelLabel('(a) left view').label,'A');
  assert.equal(extractPanelLabel('Panel B - profile').label,'B');
  assert.equal(extractPanelLabel('패널 C').label,'C');
  assert.equal(extractPanelLabel('(가) 평면도').label,'가');
  assert.equal(extractPanelLabel('unlabeled view'),null);
});

test('links positioned text labels to detected panels',()=>{
  const group={id:'panel-group-1',crop:{x:0,y:0,width:200,height:100},panels:[
    {id:'panel-1',crop:{x:0,y:0,width:95,height:100}},
    {id:'panel-2',crop:{x:105,y:0,width:95,height:100}}
  ]};
  const labels=findPanelLabels([{text:'(a)',x:5,y:5,width:14,height:10},{text:'Panel B',x:112,y:4,width:38,height:12}],group);
  const linked=linkPanelLabels(group,labels);
  assert.equal(linked.labelCount,2);
  assert.equal(linked.panels[0].label,'A');
  assert.equal(linked.panels[1].label,'B');
  assert.equal(linked.panels[0].labelSource,'text-layer');
});

test('builds selectable table, panel-group, and panel targets',()=>{
  const table={id:'table-1',kind:'table',crop:{x:10,y:10,width:100,height:60},normalized:{x:.05,y:.05,width:.5,height:.3},score:90,rows:3,columns:4,method:'rule-intersection-grid-v1'};
  const group={id:'panel-group-1',kind:'panel-group',candidateId:'region-1',crop:{x:20,y:100,width:160,height:80},normalized:{x:.1,y:.5,width:.8,height:.4},score:75,rows:1,columns:2,method:'whitespace-gutter-split-v1',panels:[
    {id:'panel-group-1-panel-1',kind:'panel',parentId:'panel-group-1',crop:{x:20,y:100,width:75,height:80},normalized:{x:.1,y:.5,width:.375,height:.4},score:70,row:1,column:1,label:'A',labelSource:'text-layer',method:'whitespace-gutter-split-v1'},
    {id:'panel-group-1-panel-2',kind:'panel',parentId:'panel-group-1',crop:{x:105,y:100,width:75,height:80},normalized:{x:.525,y:.5,width:.375,height:.4},score:70,row:1,column:2,label:'B',labelSource:'text-layer',method:'whitespace-gutter-split-v1'}
  ]};
  const result=buildStructureAssistResult({tables:[table],panelGroups:[group],selectedTargetId:'panel-group-1-panel-2',imageWidth:200,imageHeight:200});
  assert.equal(result.tableCount,1);
  assert.equal(result.panelGroupCount,1);
  assert.equal(result.panelCount,2);
  assert.equal(result.targets.length,4);
  assert.equal(result.selectedTarget.panelLabel,'B');
  assert.equal(result.selectedTarget.kind,'panel');
});
