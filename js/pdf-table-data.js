import {assignTextItemsToCells,buildTableDataDocument,buildTableDataEvidence,buildTableGrid,markAllTableCellsReviewed,scanTableRuleBoundaries,summarizeTableGrid,tableGridToCsv,updateTableCell,validateTableData,TABLE_DATA_OCR_LIMIT} from './pdf-table-data-engine.js';
import {readPdfTableDataHandoff} from './pdf-table-data-handoff.js';
import {createBinaryMap} from './pdf-layout-assist-engine.js';
import {createTesseractWorker} from './tesseract-loader.js';

const $=id=>document.getElementById(id);
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const ERROR_LABELS={
  'table-id-missing':'Table ID를 입력하세요.','table-id-invalid':'Table ID 형식이 올바르지 않습니다.','title-missing':'표 제목을 입력하세요.','grid-missing':'셀 격자가 없습니다.','grid-too-large':'표 격자가 허용 범위를 초과했습니다.','cell-review-incomplete':'모든 셀의 검수 확인이 필요합니다.','blank-cells-present':'빈 셀이 있습니다. 원본에서 실제 공란인지 확인하세요.'
};
const WORKSPACE_PREFIX='alp-pdf-table-data-workspace-v1:';
let record=null;
let sourceImage=null;
let grid=null;
let activeCellId='';
let busy=false;
let progress='';

function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));const element=$('toast');if(element){element.textContent=message;element.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>element.classList.remove('show'),2200);}}
function workspaceKey(){return `${WORKSPACE_PREFIX}${record?.id||'missing'}`;}
function readWorkspace(){try{return JSON.parse(localStorage.getItem(workspaceKey())||'null');}catch{return null;}}
function download(name,data,type){const blob=data instanceof Blob?data:new Blob([data],{type}),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();URL.revokeObjectURL(url);}
function cleanFileName(value='table'){return String(value||'table').replace(/[^A-Za-z0-9가-힣._-]+/g,'-').replace(/^-|-$/g,'')||'table';}
function inputState(){return {tableId:$('tableId').value.trim(),title:$('tableTitle').value.trim(),headerRows:Number($('headerRows').value)||0,grid,source:{pdfFileName:record?.source?.pdfFileName||'',pdfChecksum:record?.source?.pdfChecksum||'',pageNumber:record?.source?.pageNumber||1,intakeId:record?.source?.intakeId||'',renderedWidth:record?.source?.renderedWidth||0,renderedHeight:record?.source?.renderedHeight||0,tableCandidate:{id:record?.table?.id||'',label:record?.table?.label||'',score:record?.table?.score||0,method:record?.table?.method||'',crop:record?.table?.crop||{}}}};}
function persist(){if(!record||!grid)return;localStorage.setItem(workspaceKey(),JSON.stringify({schemaVersion:'1.0',handoffId:record.id,pdfChecksum:record.source?.pdfChecksum||'',tableCandidateId:record.table?.id||'',updatedAt:new Date().toISOString(),metadata:{tableId:$('tableId').value,title:$('tableTitle').value,headerRows:$('headerRows').value},grid}));}

function renderSummary(){
  const textCount=record?.textLayout?.items?.length||0,values=[['PDF',record?.source?.pdfFileName||'—'],['페이지',record?.source?.pageNumber||'—'],['표 후보',record?.table?.label||record?.table?.id||'—'],['텍스트',textCount?`${textCount}개 좌표 항목`:'이미지 표']];
  $('handoffSummary').innerHTML=values.map(([label,value])=>`<article><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></article>`).join('');
}

function drawPreview(){
  const source=$('tableSourceCanvas'),overlay=$('tableGridOverlay'),empty=$('tablePreviewEmpty');
  if(!sourceImage||!record?.table?.crop){source.width=0;source.height=0;overlay.width=0;overlay.height=0;empty.classList.remove('hidden');return;}
  const crop=record.table.crop;source.width=crop.width;source.height=crop.height;source.getContext('2d',{alpha:false}).drawImage(sourceImage,crop.x,crop.y,crop.width,crop.height,0,0,crop.width,crop.height);empty.classList.add('hidden');
  overlay.width=crop.width;overlay.height=crop.height;const context=overlay.getContext('2d');context.clearRect(0,0,overlay.width,overlay.height);
  if(!grid)return;
  const lineWidth=Math.max(2,crop.width/550);context.lineWidth=lineWidth;context.strokeStyle='#7c3aed';context.setLineDash([lineWidth*2,lineWidth*1.5]);
  for(const x of grid.verticalBoundaries||[]){context.beginPath();context.moveTo(x-crop.x,0);context.lineTo(x-crop.x,crop.height);context.stroke();}
  for(const y of grid.horizontalBoundaries||[]){context.beginPath();context.moveTo(0,y-crop.y);context.lineTo(crop.width,y-crop.y);context.stroke();}
  const active=grid.cells?.find(cell=>cell.id===activeCellId);if(active){context.save();context.setLineDash([]);context.lineWidth=lineWidth*2;context.strokeStyle='#dc2626';context.fillStyle='rgba(220,38,38,.13)';context.fillRect(active.crop.x-crop.x,active.crop.y-crop.y,active.crop.width,active.crop.height);context.strokeRect(active.crop.x-crop.x,active.crop.y-crop.y,active.crop.width,active.crop.height);context.restore();}
}

function renderCellEditor(){
  const target=$('tableCellEditor');if(!grid?.cells?.length){target.innerHTML='<div class="empty-state">셀 격자가 없습니다.</div>';return;}
  const headers=Array.from({length:grid.columns},(_,index)=>`<th scope="col">열 ${index+1}</th>`).join('');
  const rows=[];
  for(let row=1;row<=grid.rows;row+=1){
    const cells=[];
    for(let column=1;column<=grid.columns;column+=1){
      const cell=grid.cells.find(item=>item.row===row&&item.column===column),sourceLabel=cell.source==='text-layer'?'PDF 텍스트':cell.source==='ocr'?'OCR':cell.source==='manual'?'수동 편집':'공란',confidence=Number.isFinite(Number(cell.confidence))?` · ${Math.round(cell.confidence)}%`:'';
      cells.push(`<td><div class="cell-editor ${activeCellId===cell.id?'active':''}" data-cell="${escapeHtml(cell.id)}"><textarea aria-label="${escapeHtml(cell.id)} 셀 텍스트" data-cell-text="${escapeHtml(cell.id)}">${escapeHtml(cell.text)}</textarea><div class="cell-meta"><span>${escapeHtml(sourceLabel+confidence)}</span><label><input type="checkbox" data-cell-reviewed="${escapeHtml(cell.id)}" ${cell.reviewed?'checked':''} /> 검수</label></div></div></td>`);
    }
    rows.push(`<tr><th class="row-label" scope="row">행 ${row}</th>${cells.join('')}</tr>`);
  }
  target.innerHTML=`<table><thead><tr><th class="row-label">#</th>${headers}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

function validationState(){return validateTableData(inputState());}
function renderState(){
  const summary=summarizeTableGrid(grid||{}),validation=validationState(),ready=Boolean(grid?.cells?.length);
  $('rowCount').value=grid?.rows||$('rowCount').value;$('columnCount').value=grid?.columns||$('columnCount').value;$('headerRows').max=grid?.rows||40;
  $('gridState').textContent=busy?progress||'처리 중':ready?`${summary.rows}행 × ${summary.columns}열 · ${summary.reviewed}/${summary.cellCount}셀 검수 · 공란 ${summary.empty}`:'격자 준비 전';
  $('gridState').className=`grid-state ${busy?'busy':ready?'ready':'error'}`;
  $('previewState').textContent=busy?'처리 중':ready?'경계 준비':'대기';$('previewState').className=`render-state ${busy?'busy':ready?'ready':''}`.trim();
  $('cellReviewState').textContent=ready?`${summary.reviewed}/${summary.cellCount} 검수`:'대기';$('cellReviewState').className=`render-state ${summary.complete?'ready':ready?'busy':''}`.trim();
  $('tableDataErrors').innerHTML=[...validation.errors.map(code=>`<p>${escapeHtml(ERROR_LABELS[code]||code)}</p>`),...validation.warnings.map(code=>`<p class="warning">${escapeHtml(ERROR_LABELS[code]||code)}</p>`)].join('');
  for(const id of ['applyDetectedGrid','applyUniformGrid','tableOcrLanguage','reviewAllCells'])$(id).disabled=!record||busy;
  $('ocrBlankCells').disabled=!ready||busy||!summary.empty;$('ocrAllCells').disabled=!ready||busy;
  for(const id of ['downloadTableJson','downloadTableCsv','downloadTableEvidence'])$(id).disabled=!validation.valid||busy;
  $('tableDataStatus').textContent=busy?progress||'표 데이터를 처리하는 중입니다.':validation.valid?'표 데이터 내보내기 준비가 완료되었습니다.':ready?'셀 텍스트와 검수 상태를 확인하세요.':'표 격자를 준비하는 중입니다.';
}
function renderAll(){renderSummary();drawPreview();renderCellEditor();renderState();}

function mapDetectedBoundaries(detection,analysisWidth,analysisHeight){
  const crop=record.table.crop,scaleX=crop.width/analysisWidth,scaleY=crop.height/analysisHeight;
  return {horizontal:detection.horizontalBoundaries.map(value=>Math.round(crop.y+value*scaleY)),vertical:detection.verticalBoundaries.map(value=>Math.round(crop.x+value*scaleX))};
}

async function analyzeDetectedGrid({restore=true}={}){
  if(!sourceImage||!record)return;busy=true;progress='표 선 경계 분석';renderState();await new Promise(resolve=>requestAnimationFrame(resolve));
  const crop=record.table.crop,maxDimension=1600,scale=Math.min(1,maxDimension/Math.max(crop.width,crop.height)),analysis=document.createElement('canvas');analysis.width=Math.max(1,Math.round(crop.width*scale));analysis.height=Math.max(1,Math.round(crop.height*scale));
  const context=analysis.getContext('2d',{alpha:false,willReadFrequently:true});context.fillStyle='#fff';context.fillRect(0,0,analysis.width,analysis.height);context.drawImage(sourceImage,crop.x,crop.y,crop.width,crop.height,0,0,analysis.width,analysis.height);
  const binary=createBinaryMap(context.getImageData(0,0,analysis.width,analysis.height)),detection=scanTableRuleBoundaries(binary,{x:0,y:0,width:analysis.width,height:analysis.height}),mapped=mapDetectedBoundaries(detection,analysis.width,analysis.height),expectedRows=Math.max(1,Number(record.table.rows)||detection.detectedRows||1),expectedColumns=Math.max(1,Number(record.table.columns)||detection.detectedColumns||1);
  const rowsClose=detection.detectedRows>0&&Math.abs(detection.detectedRows-expectedRows)<=Math.max(1,Math.round(expectedRows*.35)),columnsClose=detection.detectedColumns>0&&Math.abs(detection.detectedColumns-expectedColumns)<=Math.max(1,Math.round(expectedColumns*.35)),useDetected=rowsClose&&columnsClose&&detection.detectedRows*detection.detectedColumns<=400;
  grid=buildTableGrid({crop,horizontalBoundaries:mapped.horizontal,verticalBoundaries:mapped.vertical,rows:expectedRows,columns:expectedColumns,imageWidth:sourceImage.naturalWidth,imageHeight:sourceImage.naturalHeight,method:useDetected?'detected':'uniform'});
  grid=assignTextItemsToCells(grid,record.textLayout?.items||[]);analysis.width=0;analysis.height=0;
  if(restore){const saved=readWorkspace();if(saved?.pdfChecksum===(record.source?.pdfChecksum||'')&&saved?.tableCandidateId===record.table?.id&&saved.grid?.cells?.length){grid=saved.grid;$('tableId').value=saved.metadata?.tableId||$('tableId').value;$('tableTitle').value=saved.metadata?.title||$('tableTitle').value;$('headerRows').value=saved.metadata?.headerRows??$('headerRows').value;}}
  busy=false;progress='';persist();renderAll();toast(useDetected?`${grid.rows}×${grid.columns} 감지 경계를 적용했습니다.`:`감지 경계가 불안정하여 ${grid.rows}×${grid.columns} 균등 격자를 적용했습니다.`,useDetected?'success':'warning');
}

function applyUniformGrid(){
  const rows=Math.max(1,Number($('rowCount').value)||1),columns=Math.max(1,Number($('columnCount').value)||1);
  grid=buildTableGrid({crop:record.table.crop,rows,columns,imageWidth:sourceImage.naturalWidth,imageHeight:sourceImage.naturalHeight,method:'uniform'});grid=assignTextItemsToCells(grid,record.textLayout?.items||[]);activeCellId='';persist();renderAll();toast(`${grid.rows}×${grid.columns} 균등 격자를 적용했습니다.`,'success');
}

function cropCellCanvas(cell){
  const inset=Math.min(3,Math.floor(Math.min(cell.crop.width,cell.crop.height)/10)),x=cell.crop.x+inset,y=cell.crop.y+inset,width=Math.max(1,cell.crop.width-inset*2),height=Math.max(1,cell.crop.height-inset*2),scale=Math.max(1,Math.min(3,1200/Math.max(width,height))),target=document.createElement('canvas');target.width=Math.max(1,Math.round(width*scale));target.height=Math.max(1,Math.round(height*scale));const context=target.getContext('2d',{alpha:false});context.fillStyle='#fff';context.fillRect(0,0,target.width,target.height);context.drawImage(sourceImage,x,y,width,height,0,0,target.width,target.height);return target;
}

async function runCellOcr(mode='blank'){
  if(busy||!grid)return;const candidates=grid.cells.filter(cell=>mode==='all'||!String(cell.text||'').trim());
  if(!candidates.length){toast('OCR할 셀이 없습니다.','warning');return;}
  if(candidates.length>TABLE_DATA_OCR_LIMIT){toast(`한 번에 최대 ${TABLE_DATA_OCR_LIMIT}개 셀만 OCR할 수 있습니다.`,'warning');return;}
  busy=true;progress='셀 OCR 엔진 준비';renderState();let engine=null;
  try{
    engine=await createTesseractWorker({language:$('tableOcrLanguage').value,logger:message=>{if(message?.progress!==undefined){progress=`셀 OCR ${Math.round(message.progress*100)}%`;renderState();}}});
    for(let index=0;index<candidates.length;index+=1){
      const cell=candidates[index];progress=`셀 OCR ${index+1}/${candidates.length} · ${cell.id}`;renderState();const target=cropCellCanvas(cell),result=await engine.worker.recognize(target),text=String(result?.data?.text||'').replace(/\s+\n/g,'\n').replace(/\n\s+/g,'\n').trim();target.width=0;target.height=0;grid=updateTableCell(grid,cell.id,{text,source:'ocr',confidence:result?.data?.confidence,reviewed:false});await new Promise(resolve=>setTimeout(resolve,0));
    }
    busy=false;progress='';persist();renderAll();toast(`${candidates.length}개 셀 OCR을 완료했습니다. 모든 결과를 검수하세요.`,'success');
  }catch(error){busy=false;progress='';renderState();toast(error.message||'셀 OCR에 실패했습니다.','warning');}
  finally{if(engine?.worker){try{await engine.worker.terminate();}catch{}}}
}

function exportJson(){const document=buildTableDataDocument(inputState()),base=cleanFileName(document.table.id);download(`${base}.json`,JSON.stringify(document,null,2)+'\n','application/json');toast('표 JSON을 다운로드했습니다.','success');}
function exportCsv(){const state=inputState(),validation=validateTableData(state);if(!validation.valid)throw new Error(validation.errors.join(', '));download(`${cleanFileName(state.tableId)}.csv`,`\ufeff${tableGridToCsv(grid)}\r\n`,'text/csv;charset=utf-8');toast('표 CSV를 다운로드했습니다.','success');}
function exportEvidence(){const evidence=buildTableDataEvidence(inputState());download(`${cleanFileName(evidence.tableId)}-evidence.json`,JSON.stringify(evidence,null,2)+'\n','application/json');toast('표 Evidence를 다운로드했습니다.','success');}

async function loadImage(blob){const url=URL.createObjectURL(blob),image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('표 원본 이미지를 불러오지 못했습니다.'));image.src=url;});sourceImage=image;URL.revokeObjectURL(url);}

function bindEditor(){
  $('tableCellEditor').addEventListener('input',event=>{const id=event.target.dataset.cellText;if(!id)return;grid=updateTableCell(grid,id,{text:event.target.value,source:'manual',reviewed:false});persist();renderState();drawPreview();});
  $('tableCellEditor').addEventListener('change',event=>{const id=event.target.dataset.cellReviewed;if(!id)return;grid=updateTableCell(grid,id,{reviewed:event.target.checked});persist();renderState();drawPreview();});
  $('tableCellEditor').addEventListener('focusin',event=>{const id=event.target.dataset.cellText;if(id){activeCellId=id;drawPreview();event.target.closest('.cell-editor')?.classList.add('active');}});
}

async function init(){
  const handoffId=new URLSearchParams(location.search).get('handoff');if(!handoffId)throw new Error('표 전달 ID가 없습니다. PDF Renderer에서 표를 다시 전달하세요.');record=await readPdfTableDataHandoff(handoffId);if(!record)throw new Error('표 전달 데이터가 없거나 만료되었습니다. PDF Renderer에서 다시 전달하세요.');
  if(record.returnUrl)$('returnToRenderer').href=record.returnUrl;const fingerprint=String(record.source?.pdfChecksum||'').replace(/^sha256:/,'').slice(0,8)||String(record.source?.pageNumber||1);$('tableId').value=`table-${fingerprint}-p${record.source?.pageNumber||1}-${record.table?.id||'1'}`.toLowerCase();$('tableTitle').value=`${record.table?.label||'PDF Table'} · Page ${record.source?.pageNumber||1}`;$('headerRows').value=Math.min(1,Math.max(0,Number(record.table?.rows)||1));
  await loadImage(record.blob);renderSummary();drawPreview();bindEditor();
  $('applyDetectedGrid').addEventListener('click',()=>analyzeDetectedGrid({restore:false}).catch(error=>toast(error.message,'warning')));$('applyUniformGrid').addEventListener('click',applyUniformGrid);$('ocrBlankCells').addEventListener('click',()=>runCellOcr('blank'));$('ocrAllCells').addEventListener('click',()=>runCellOcr('all'));$('reviewAllCells').addEventListener('click',()=>{grid=markAllTableCellsReviewed(grid,true);persist();renderAll();toast('모든 셀을 검수 완료로 표시했습니다.','success');});
  for(const id of ['tableId','tableTitle','headerRows'])$(id).addEventListener('input',()=>{persist();renderState();});
  $('downloadTableJson').addEventListener('click',()=>{try{exportJson();}catch(error){toast(error.message,'warning');}});$('downloadTableCsv').addEventListener('click',()=>{try{exportCsv();}catch(error){toast(error.message,'warning');}});$('downloadTableEvidence').addEventListener('click',()=>{try{exportEvidence();}catch(error){toast(error.message,'warning');}});
  await analyzeDetectedGrid({restore:true});
}

document.addEventListener('DOMContentLoaded',()=>init().catch(error=>{console.error(error);$('tableDataStatus').textContent=error.message;toast(error.message,'warning');}));
