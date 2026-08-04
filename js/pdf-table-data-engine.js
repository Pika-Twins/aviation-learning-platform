const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
const finite=value=>Number.isFinite(Number(value))?Number(value):0;
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const clone=value=>JSON.parse(JSON.stringify(value??{}));

export const TABLE_DATA_SCHEMA_VERSION='1.0';
export const TABLE_DATA_MAX_ROWS=40;
export const TABLE_DATA_MAX_COLUMNS=30;
export const TABLE_DATA_MAX_CELLS=400;
export const TABLE_DATA_OCR_LIMIT=200;

export function normalizeTableCrop(rect={},imageWidth=1,imageHeight=1){
  const width=Math.max(1,Math.floor(finite(imageWidth)||1));
  const height=Math.max(1,Math.floor(finite(imageHeight)||1));
  const x=clamp(Math.round(finite(rect.x)),0,width-1);
  const y=clamp(Math.round(finite(rect.y)),0,height-1);
  const right=clamp(Math.round(finite(rect.x)+finite(rect.width)),x+1,width);
  const bottom=clamp(Math.round(finite(rect.y)+finite(rect.height)),y+1,height);
  return {x,y,width:right-x,height:bottom-y};
}

function groupCoordinates(values=[],tolerance=2){
  const sorted=[...new Set(values.map(value=>Math.round(finite(value))))].sort((a,b)=>a-b),groups=[];
  for(const value of sorted){
    const group=groups.at(-1);
    if(group&&value-group.at(-1)<=tolerance)group.push(value);else groups.push([value]);
  }
  return groups.map(group=>Math.round(group.reduce((sum,value)=>sum+value,0)/group.length));
}

function ensureBoundaries(values=[],start=0,end=1,minSpacing=4){
  const normalized=groupCoordinates([start,...values,end],2).filter(value=>value>=start&&value<=end).sort((a,b)=>a-b),result=[];
  for(const value of normalized){
    if(!result.length||value-result.at(-1)>=minSpacing)result.push(value);
    else if(value===end)result[result.length-1]=end;
  }
  if(result[0]!==start)result.unshift(start);
  if(result.at(-1)!==end)result.push(end);
  return result;
}

export function scanTableRuleBoundaries(binaryInput={},tableCrop={},options={}){
  const width=Math.max(1,Math.floor(finite(binaryInput.width)||1));
  const height=Math.max(1,Math.floor(finite(binaryInput.height)||1));
  const pixels=binaryInput.pixels||binaryInput;
  const crop=normalizeTableCrop(tableCrop,width,height);
  const horizontalThreshold=clamp(finite(options.horizontalThreshold)||.5,.2,.95);
  const verticalThreshold=clamp(finite(options.verticalThreshold)||.5,.2,.95);
  const horizontal=[],vertical=[];
  for(let y=crop.y;y<crop.y+crop.height;y+=1){
    let dark=0;for(let x=crop.x;x<crop.x+crop.width;x+=1)dark+=pixels[y*width+x]||0;
    if(dark/crop.width>=horizontalThreshold)horizontal.push(y);
  }
  for(let x=crop.x;x<crop.x+crop.width;x+=1){
    let dark=0;for(let y=crop.y;y<crop.y+crop.height;y+=1)dark+=pixels[y*width+x]||0;
    if(dark/crop.height>=verticalThreshold)vertical.push(x);
  }
  const minSpacing=Math.max(4,Math.round(Math.min(crop.width,crop.height)*.008));
  const rows=ensureBoundaries(groupCoordinates(horizontal,Math.max(1,Math.round(crop.height*.003))),crop.y,crop.y+crop.height,minSpacing);
  const columns=ensureBoundaries(groupCoordinates(vertical,Math.max(1,Math.round(crop.width*.003))),crop.x,crop.x+crop.width,minSpacing);
  return {
    crop,
    horizontalBoundaries:rows,
    verticalBoundaries:columns,
    detectedRows:Math.max(0,rows.length-1),
    detectedColumns:Math.max(0,columns.length-1),
    method:'rule-density-grid-v1'
  };
}

function uniformBoundaries(start,length,count){
  const safeCount=Math.max(1,Math.floor(finite(count)||1));
  return Array.from({length:safeCount+1},(_,index)=>Math.round(start+length*index/safeCount));
}

export function buildTableGrid({crop={},horizontalBoundaries=[],verticalBoundaries=[],rows=1,columns=1,imageWidth=1,imageHeight=1,method='detected'}={}){
  const normalizedCrop=normalizeTableCrop(crop,imageWidth,imageHeight);
  let horizontal=ensureBoundaries(horizontalBoundaries,normalizedCrop.y,normalizedCrop.y+normalizedCrop.height);
  let vertical=ensureBoundaries(verticalBoundaries,normalizedCrop.x,normalizedCrop.x+normalizedCrop.width);
  const requestedRows=clamp(Math.floor(finite(rows)||1),1,TABLE_DATA_MAX_ROWS);
  const requestedColumns=clamp(Math.floor(finite(columns)||1),1,TABLE_DATA_MAX_COLUMNS);
  const detectedValid=horizontal.length>=2&&vertical.length>=2&&(horizontal.length-1)*(vertical.length-1)<=TABLE_DATA_MAX_CELLS;
  if(!detectedValid||method==='uniform'){
    horizontal=uniformBoundaries(normalizedCrop.y,normalizedCrop.height,requestedRows);
    vertical=uniformBoundaries(normalizedCrop.x,normalizedCrop.width,requestedColumns);
    method='uniform-grid-v1';
  }
  const cells=[];
  for(let row=0;row<horizontal.length-1;row+=1){
    for(let column=0;column<vertical.length-1;column+=1){
      const cellCrop=normalizeTableCrop({x:vertical[column],y:horizontal[row],width:vertical[column+1]-vertical[column],height:horizontal[row+1]-horizontal[row]},imageWidth,imageHeight);
      cells.push({id:`r${row+1}c${column+1}`,row:row+1,column:column+1,crop:cellCrop,text:'',source:'empty',confidence:null,reviewed:false,updatedAt:null});
    }
  }
  return {schemaVersion:TABLE_DATA_SCHEMA_VERSION,crop:normalizedCrop,rows:horizontal.length-1,columns:vertical.length-1,horizontalBoundaries:horizontal,verticalBoundaries:vertical,cells,method};
}

function itemBox(item={}){return {x:finite(item.x),y:finite(item.y),width:Math.max(1,finite(item.width)||1),height:Math.max(1,finite(item.height)||1)};}
function containsPoint(crop,x,y){return x>=crop.x&&x<=crop.x+crop.width&&y>=crop.y&&y<=crop.y+crop.height;}
function composeCellText(items=[]){
  const sorted=[...items].sort((a,b)=>a.box.y-b.box.y||a.box.x-b.box.x),lines=[];
  for(const item of sorted){
    const baseline=item.box.y+item.box.height/2;
    let line=lines.find(entry=>Math.abs(entry.baseline-baseline)<=Math.max(3,item.box.height*.45));
    if(!line){line={baseline,items:[]};lines.push(line);}
    line.items.push(item);
  }
  lines.sort((a,b)=>a.baseline-b.baseline);
  return lines.map(line=>line.items.sort((a,b)=>a.box.x-b.box.x).map(item=>item.text).join(' ')).join('\n').trim();
}

export function assignTextItemsToCells(grid={},textItems=[]){
  const assignments=new Map((grid.cells||[]).map(cell=>[cell.id,[]]));
  for(const item of Array.isArray(textItems)?textItems:[]){
    const text=clean(item.text??item.str);if(!text)continue;
    const box=itemBox(item),centerX=box.x+box.width/2,centerY=box.y+box.height/2;
    const cell=(grid.cells||[]).find(candidate=>containsPoint(candidate.crop,centerX,centerY));
    if(cell)assignments.get(cell.id).push({text,box});
  }
  const cells=(grid.cells||[]).map(cell=>{
    const text=composeCellText(assignments.get(cell.id)||[]);
    return {...cell,text,source:text?'text-layer':'empty',confidence:null,reviewed:false,updatedAt:null};
  });
  return {...grid,cells,sourceMode:cells.some(cell=>cell.source==='text-layer')?'text-layer':'image'};
}

export function updateTableCell(grid={},cellId='',patch={}){
  const cells=(grid.cells||[]).map(cell=>cell.id===cellId?{
    ...cell,
    ...(Object.prototype.hasOwnProperty.call(patch,'text')?{text:String(patch.text??'')}:{}) ,
    ...(patch.source?{source:clean(patch.source)}:{}),
    ...(Object.prototype.hasOwnProperty.call(patch,'confidence')?{confidence:Number.isFinite(Number(patch.confidence))?clamp(finite(patch.confidence),0,100):null}:{}),
    ...(Object.prototype.hasOwnProperty.call(patch,'reviewed')?{reviewed:Boolean(patch.reviewed)}:{}),
    updatedAt:new Date().toISOString()
  }:cell);
  return {...grid,cells};
}

export function markAllTableCellsReviewed(grid={},reviewed=true){return {...grid,cells:(grid.cells||[]).map(cell=>({...cell,reviewed:Boolean(reviewed),updatedAt:new Date().toISOString()}))};}

export function summarizeTableGrid(grid={}){
  const cells=grid.cells||[],reviewed=cells.filter(cell=>cell.reviewed).length,empty=cells.filter(cell=>!clean(cell.text)).length,ocr=cells.filter(cell=>cell.source==='ocr').length,textLayer=cells.filter(cell=>cell.source==='text-layer').length;
  return {rows:grid.rows||0,columns:grid.columns||0,cellCount:cells.length,reviewed,unreviewed:cells.length-reviewed,empty,ocr,textLayer,complete:Boolean(cells.length&&reviewed===cells.length)};
}

export function validateTableData(input={}){
  const grid=input.grid||{},summary=summarizeTableGrid(grid),errors=[],warnings=[];
  if(!clean(input.tableId))errors.push('table-id-missing');
  else if(!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(clean(input.tableId)))errors.push('table-id-invalid');
  if(!clean(input.title))errors.push('title-missing');
  if(!(grid.rows>0&&grid.columns>0&&summary.cellCount>0))errors.push('grid-missing');
  if(grid.rows>TABLE_DATA_MAX_ROWS||grid.columns>TABLE_DATA_MAX_COLUMNS||summary.cellCount>TABLE_DATA_MAX_CELLS)errors.push('grid-too-large');
  if(summary.unreviewed)errors.push('cell-review-incomplete');
  if(summary.empty)warnings.push('blank-cells-present');
  return {valid:errors.length===0,errors,warnings,summary};
}

function csvEscape(value){const text=String(value??'');return /[",\r\n]/.test(text)?`"${text.replace(/"/g,'""')}"`:text;}
export function tableGridToCsv(grid={}){
  const rows=[];
  for(let row=1;row<=Number(grid.rows||0);row+=1){
    const values=[];for(let column=1;column<=Number(grid.columns||0);column+=1){values.push(csvEscape((grid.cells||[]).find(cell=>cell.row===row&&cell.column===column)?.text||''));}
    rows.push(values.join(','));
  }
  return rows.join('\r\n');
}

export function buildTableDataDocument(input={}){
  const validation=validateTableData(input);if(!validation.valid)throw new Error(validation.errors.join(', '));
  const grid=clone(input.grid),source=clone(input.source||{});
  return {
    schemaVersion:TABLE_DATA_SCHEMA_VERSION,
    type:'alp-pdf-table-data',
    generatedAt:input.generatedAt||new Date().toISOString(),
    table:{id:clean(input.tableId),title:clean(input.title),headerRows:clamp(Math.floor(finite(input.headerRows)),0,Math.max(0,grid.rows))},
    source,
    grid:{rows:grid.rows,columns:grid.columns,method:clean(grid.method),crop:clone(grid.crop),horizontalBoundaries:clone(grid.horizontalBoundaries),verticalBoundaries:clone(grid.verticalBoundaries)},
    cells:(grid.cells||[]).map(cell=>({id:cell.id,row:cell.row,column:cell.column,text:String(cell.text??''),source:clean(cell.source),confidence:cell.confidence,crop:clone(cell.crop),reviewed:Boolean(cell.reviewed)})),
    review:{required:true,completed:true,warnings:validation.warnings}
  };
}

export function buildTableDataEvidence(input={}){
  const document=buildTableDataDocument(input),summary=summarizeTableGrid(input.grid||{});
  return {schemaVersion:TABLE_DATA_SCHEMA_VERSION,type:'alp-pdf-table-data-evidence',generatedAt:document.generatedAt,tableId:document.table.id,source:document.source,grid:document.grid,summary,cellEvidence:document.cells.map(cell=>({id:cell.id,source:cell.source,confidence:cell.confidence,reviewed:cell.reviewed,crop:cell.crop})),review:{required:true,reasons:['Source table verification required','Automatic table grid verification required','Cell text verification required'],warnings:document.review.warnings}};
}
