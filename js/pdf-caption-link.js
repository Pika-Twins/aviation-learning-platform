import {buildCaptionAssistResult,buildPageTextBlocks,createCaptionFromOcrBand,createCaptionOcrBands,groupTextItemsIntoLines,selectCaptionLink} from './pdf-caption-link-engine.js';
import {createTesseractWorker} from './tesseract-loader.js';

const $=id=>document.getElementById(id);
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
let state={result:null,ocrCaptions:[],selectedLinkId:'',busy:false,progress:''};

function canvas(){return $('pdfPageCanvas');}
function overlay(){return $('captionOverlayCanvas');}
function isRendered(){return Boolean(canvas()?.width&&canvas()?.height&&$('renderEmpty')?.classList.contains('hidden'));}
function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));}
function readDataset(name){try{return JSON.parse(canvas()?.dataset?.[name]||'null');}catch{return null;}}
function candidates(){const value=readDataset('layoutCandidates');return Array.isArray(value)?value:[];}
function textItems(){const value=readDataset('pdfTextLayout');return Array.isArray(value?.items)?value.items:[];}
function pageBlocks(){if(!isRendered())return [];const lines=groupTextItemsIntoLines(textItems(),{pageWidth:canvas().width,pageHeight:canvas().height});return buildPageTextBlocks(lines,{pageWidth:canvas().width,pageHeight:canvas().height});}
function syncDataset(){const target=canvas();if(!target)return;if(!state.result){delete target.dataset.captionAssist;return;}target.dataset.captionAssist=JSON.stringify(state.result);}

function drawOverlay(){
  const source=canvas(),layer=overlay();if(!source||!layer)return;layer.width=isRendered()?source.width:1;layer.height=isRendered()?source.height:1;const context=layer.getContext('2d');context.clearRect(0,0,layer.width,layer.height);if(!isRendered()||!state.result)return;
  const lineWidth=Math.max(3,source.width/550);for(const block of pageBlocks().filter(item=>item.type==='body')){context.save();context.strokeStyle='rgba(71,85,105,.5)';context.lineWidth=Math.max(2,lineWidth*.65);context.setLineDash([lineWidth*1.5,lineWidth*1.5]);context.strokeRect(block.x,block.y,block.width,block.height);context.restore();}
  if(!state.result.links?.length)return;const candidateMap=new Map(candidates().map(item=>[item.id,item]));context.lineWidth=lineWidth;context.font=`${Math.max(17,Math.round(source.width/60))}px sans-serif`;
  for(const link of state.result.links){const selected=state.result.selectedLink?.id===link.id,crop=link.captionCrop,candidate=candidateMap.get(link.candidateId);context.save();context.strokeStyle=selected?'#ea580c':'#16a34a';context.fillStyle=selected?'rgba(234,88,12,.16)':'rgba(22,163,74,.12)';context.setLineDash(selected?[]:[lineWidth*2,lineWidth*1.4]);context.fillRect(crop.x,crop.y,crop.width,crop.height);context.strokeRect(crop.x,crop.y,crop.width,crop.height);if(candidate){context.beginPath();context.moveTo(crop.x+crop.width/2,crop.y+crop.height/2);context.lineTo(candidate.crop.x+candidate.crop.width/2,candidate.crop.y+candidate.crop.height/2);context.stroke();}const label=`${link.canonical} · ${Math.round(link.score)}%`,padding=lineWidth*2,labelHeight=Math.max(24,source.width/44),metrics=context.measureText(label),labelY=Math.max(0,crop.y-labelHeight);context.setLineDash([]);context.fillStyle=selected?'#ea580c':'#16a34a';context.fillRect(crop.x,labelY,metrics.width+padding*2,labelHeight);context.fillStyle='#fff';context.fillText(label,crop.x+padding,labelY+labelHeight*.72);context.restore();}
}

function renderPanel(){
  const rendered=isRendered(),items=textItems(),figureCandidates=candidates(),result=state.result,selected=result?.selectedLink||null;$('analyzeCaptions').disabled=!rendered||!figureCandidates.length||state.busy;$('scanCaptionOcr').disabled=!rendered||!figureCandidates.length||state.busy;$('clearCaptionLinks').disabled=!result||state.busy;$('captionOcrLanguage').disabled=!rendered||state.busy;
  $('captionLinkState').textContent=state.busy?(state.progress||'분석 중'):result?.linkCount?'연계 후보 준비':result?'캡션 없음':'분석 대기';$('captionLinkState').className=`render-state ${state.busy?'busy':result?.linkCount?'ready':result?'error':''}`.trim();
  $('captionLayoutSummary').innerHTML=result?[['텍스트 항목',items.length],['본문 블록',result.pageLayout.bodyBlockCount],['캡션',result.captionCount],['연계',result.linkCount]].map(([label,value])=>`<span><small>${label}</small><strong>${value}</strong></span>`).join(''):`<p class="muted">텍스트 레이어가 있으면 좌표를 직접 사용하고, 이미지 PDF는 후보 주변 캡션 OCR을 실행할 수 있습니다.</p>`;
  $('captionLinkList').innerHTML=result?.links?.length?result.links.map(link=>`<button type="button" class="caption-link-row ${selected?.id===link.id?'active':''}" data-caption-link="${escapeHtml(link.id)}"><span><strong>${escapeHtml(link.canonical)}</strong><small>${escapeHtml(link.captionSource==='ocr-band'?'캡션 OCR':'텍스트 레이어')} · ${escapeHtml(link.relation)}</small></span><span><strong>${escapeHtml(link.candidateId)}</strong><small>연계 점수 ${Math.round(link.score)}</small></span><p>${escapeHtml(link.captionText)}</p></button>`).join(''):'<div class="empty-state compact">레이아웃 분석 후 캡션을 분석하세요.</div>';
  $('captionSelectionState').textContent=selected?`${selected.canonical} → ${selected.candidateId} 선택 · Figure Crop에서 번호와 영역을 최종 확인하세요.`:'연계 후보를 선택해야 Figure 번호가 함께 전달됩니다.';syncDataset();drawOverlay();
}

function analyzeCaptions({announce=true}={}){if(!isRendered())return;const figureCandidates=candidates();if(!figureCandidates.length){toast('먼저 Figure 후보를 분석하세요.','warning');return;}state.result=buildCaptionAssistResult({textItems:textItems(),candidates:figureCandidates,ocrCaptions:state.ocrCaptions,selectedLinkId:state.selectedLinkId,pageWidth:canvas().width,pageHeight:canvas().height});if(state.selectedLinkId&&!state.result.selectedLink)state.selectedLinkId='';renderPanel();if(announce){const message=state.result.linkCount?`${state.result.linkCount}개 캡션–Figure 연계 후보를 찾았습니다.`:'Figure 번호가 포함된 캡션을 찾지 못했습니다.';toast(message,state.result.linkCount?'success':'warning');}}
function cropBandCanvas(band){const source=canvas(),crop=band.crop,maxDimension=1600,scale=Math.min(1,maxDimension/Math.max(crop.width,crop.height)),target=document.createElement('canvas');target.width=Math.max(1,Math.round(crop.width*scale));target.height=Math.max(1,Math.round(crop.height*scale));const context=target.getContext('2d',{alpha:false});context.fillStyle='#fff';context.fillRect(0,0,target.width,target.height);context.drawImage(source,crop.x,crop.y,crop.width,crop.height,0,0,target.width,target.height);return target;}

async function scanCaptionOcr(){
  if(state.busy||!isRendered())return;const figureCandidates=candidates();if(!figureCandidates.length){toast('먼저 Figure 후보를 분석하세요.','warning');return;}const bands=createCaptionOcrBands(figureCandidates,canvas().width,canvas().height),language=$('captionOcrLanguage').value;if(!bands.length){toast('OCR할 캡션 영역을 만들지 못했습니다.','warning');return;}state.busy=true;state.progress='OCR 엔진 준비';renderPanel();let engine=null;
  try{engine=await createTesseractWorker({language,logger:message=>{if(message?.progress!==undefined){state.progress=`캡션 OCR ${Math.round(message.progress*100)}%`;renderPanel();}}});const found=[],matchedCandidates=new Set();for(let index=0;index<bands.length;index+=1){const band=bands[index];if(matchedCandidates.has(band.candidateId))continue;state.progress=`캡션 영역 ${index+1}/${bands.length}`;renderPanel();const target=cropBandCanvas(band),result=await engine.worker.recognize(target),caption=createCaptionFromOcrBand(band,result?.data?.text||'',result?.data?.confidence);target.width=0;target.height=0;if(caption){found.push(caption);matchedCandidates.add(band.candidateId);}await new Promise(resolve=>setTimeout(resolve,0));}state.ocrCaptions=found;state.busy=false;state.progress='';analyzeCaptions({announce:false});toast(found.length?`${found.length}개 Figure 캡션을 OCR로 찾았습니다.`:'후보 주변에서 Figure 번호 캡션을 찾지 못했습니다.',found.length?'success':'warning');}
  catch(error){state.busy=false;state.progress='';renderPanel();toast(error.message||'캡션 OCR에 실패했습니다.','warning');}
  finally{if(engine?.worker){try{await engine.worker.terminate();}catch{}}}
}

function clearSelection(){if(!state.selectedLinkId)return;state.selectedLinkId='';state.result=selectCaptionLink(state.result||{},'');renderPanel();}
function selectLink(id){state.selectedLinkId=state.selectedLinkId===id?'':id;state.result=selectCaptionLink(state.result||{},state.selectedLinkId);const selected=state.result.selectedLink;if(selected){dispatchEvent(new CustomEvent('alp:pdf-structure-clear-selection',{detail:{source:'caption-link'}}));dispatchEvent(new CustomEvent('alp:pdf-layout-select-candidate',{detail:{candidateId:selected.candidateId,source:'caption-link'}}));}renderPanel();}
function resetState(){state={result:null,ocrCaptions:[],selectedLinkId:'',busy:false,progress:''};const target=canvas();if(target)delete target.dataset.captionAssist;drawOverlay();renderPanel();}
function handleLayoutState(event){const selectedId=event.detail?.selectedId||'',captionCandidate=state.result?.selectedLink?.candidateId||'';if(captionCandidate&&selectedId!==captionCandidate){state.selectedLinkId='';state.result=selectCaptionLink(state.result,'');}if(state.result)analyzeCaptions({announce:false});else renderPanel();}
function bind(){
  $('analyzeCaptions').addEventListener('click',()=>analyzeCaptions());$('scanCaptionOcr').addEventListener('click',()=>scanCaptionOcr());$('clearCaptionLinks').addEventListener('click',resetState);$('captionLinkList').addEventListener('click',event=>{const id=event.target.closest('[data-caption-link]')?.dataset.captionLink;if(id)selectLink(id);});
  addEventListener('alp:pdf-page-rendered',resetState);addEventListener('alp:pdf-layout-applied',()=>{const target=canvas();if(target)delete target.dataset.pdfTextLayout;resetState();toast('미세 회전 후 텍스트 좌표가 변경되어 캡션 OCR을 다시 실행해야 합니다.','warning');});addEventListener('alp:pdf-layout-state',handleLayoutState);addEventListener('alp:pdf-caption-clear-selection',clearSelection);addEventListener('resize',drawOverlay);renderPanel();
}
document.addEventListener('DOMContentLoaded',bind);
