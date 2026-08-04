import test from 'node:test';
import assert from 'node:assert/strict';
import {assignTextItemsToCells,buildTableDataDocument,buildTableDataEvidence,buildTableGrid,markAllTableCellsReviewed,scanTableRuleBoundaries,tableGridToCsv,updateTableCell,validateTableData} from '../js/pdf-table-data-engine.js';

function binary(width,height){return {width,height,pixels:new Uint8Array(width*height)};}
function hline(map,x1,x2,y){for(let x=x1;x<=x2;x+=1)map.pixels[y*map.width+x]=1;}
function vline(map,x,y1,y2){for(let row=y1;row<=y2;row+=1)map.pixels[row*map.width+x]=1;}

test('detects 3 by 3 ruled table boundaries',()=>{
  const map=binary(120,100);
  for(const y of [20,40,60,80])hline(map,10,100,y);
  for(const x of [10,40,70,100])vline(map,x,20,80);
  const result=scanTableRuleBoundaries(map,{x:10,y:20,width:90,height:60});
  assert.equal(result.detectedRows,3);
  assert.equal(result.detectedColumns,3);
  assert.deepEqual(result.horizontalBoundaries,[20,40,60,80]);
  assert.deepEqual(result.verticalBoundaries,[10,40,70,100]);
});

test('builds cells and assigns positioned PDF text',()=>{
  let grid=buildTableGrid({crop:{x:10,y:20,width:90,height:60},horizontalBoundaries:[20,40,60,80],verticalBoundaries:[10,40,70,100],imageWidth:120,imageHeight:100});
  assert.equal(grid.cells.length,9);
  grid=assignTextItemsToCells(grid,[{text:'A1',x:15,y:24,width:12,height:8},{text:'second',x:45,y:24,width:18,height:8},{text:'line',x:45,y:32,width:12,height:8}]);
  assert.equal(grid.cells.find(cell=>cell.id==='r1c1').text,'A1');
  assert.equal(grid.cells.find(cell=>cell.id==='r1c2').text,'second\nline');
  assert.equal(grid.sourceMode,'text-layer');
});

test('supports uniform fallback and review gate',()=>{
  let grid=buildTableGrid({crop:{x:0,y:0,width:100,height:60},rows:2,columns:2,imageWidth:100,imageHeight:60,method:'uniform'});
  grid=updateTableCell(grid,'r1c1',{text:'Header',source:'manual',reviewed:true});
  let validation=validateTableData({tableId:'table-1',title:'Test table',grid});
  assert.equal(validation.valid,false);
  assert.ok(validation.errors.includes('cell-review-incomplete'));
  grid=markAllTableCellsReviewed(grid,true);
  validation=validateTableData({tableId:'table-1',title:'Test table',grid});
  assert.equal(validation.valid,true);
  assert.ok(validation.warnings.includes('blank-cells-present'));
});

test('escapes CSV values and builds JSON evidence',()=>{
  let grid=buildTableGrid({crop:{x:0,y:0,width:100,height:50},rows:1,columns:2,imageWidth:100,imageHeight:50,method:'uniform'});
  grid=updateTableCell(grid,'r1c1',{text:'A, B',source:'manual',reviewed:true});
  grid=updateTableCell(grid,'r1c2',{text:'He said "go"',source:'ocr',confidence:88.4,reviewed:true});
  assert.equal(tableGridToCsv(grid),'"A, B","He said ""go"""');
  const input={tableId:'table-1',title:'Performance',headerRows:1,grid,source:{pdfFileName:'source.pdf',pageNumber:3}};
  const document=buildTableDataDocument(input),evidence=buildTableDataEvidence(input);
  assert.equal(document.cells[1].confidence,88.4);
  assert.equal(document.review.completed,true);
  assert.ok(evidence.review.reasons.includes('Cell text verification required'));
  assert.equal(evidence.summary.cellCount,2);
});
