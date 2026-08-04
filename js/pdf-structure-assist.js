import {createBinaryMap} from './pdf-layout-assist-engine.js';
import {PANEL_OCR_LIMIT,STRUCTURE_ANALYSIS_MAX_DIMENSION,buildStructureAssistResult,createPanelLabelFromOcr,detectTableCandidates,findPanelLabels,linkPanelLabels,normalizedStructureCrop,selectStructureTarget,splitFigureCandidatePanels} from './pdf-structure-assist-engine.js';
import {createTesseractWorker} from './tesseract-loader.js';

const $=id=>document.getElementById(id);
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
let state={result:null,tables:[],panelGroups:[],selectedTargetId:'',busy:false,progress:'',layoutSignature:''};

function canvas(){return $('pdfPageCanvas');}
function overlay(){return $('structureOverlayCanvas');}
function rendered(){return Boolean(canvas()?.width&&canvas()?.height&&$('renderEmpty')?.classList.contains('hidden'));}
function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));}
function readDataset(name){try{return JSON.parse(canvas()?.dataset?.[name]||'null');}catch{return null;}}
function layoutCandidates(){const value=readDataset('layoutCandidates');return Array.isArray(value)?value:[];}
function textItems(){const value=readDataset('pdfTextLayout');return Array.isArray(value?.items)?value.items:[];}
function candidateSignature(values=layoutCandidates()){return values.map(item=>`${item.id}:${item.crop.x},${item.crop.y},${item.crop.width},${item.crop.height}`).join('|');}

function analysisImage(){
  const source=canvas(),scale=Math.min(1,STRUCTURE_ANALYSIS_MAX_DIMENSION/Math.max(source.width,source.height)),width=Math.max(1,Math.round(source.width*scale)),height=Math.max(1,Math.round(source.height*scale));
  const target=document.createElement('canvas');target.width=width;target.height=height;const context=target.getContext('2d',{alpha:false,willReadFrequently:true});context.fillStyle='#fff';context.fillRect(0,0,width,height);context.drawImage(source,0,0,width,height);
  return {canvas:target,imageData:context.getImageData(0,0,width,height),scaleX:source.width/width,scaleY:source.height/height};
}
function mapCrop(crop,scaleX,scaleY){return {x:Math.round(crop.x*scaleX),y:Math.round(crop.y*scaleY),width:Math.round(crop.width*scaleX),height:Math.round(crop.height*scaleY)};}
function mapTable(table,index,scaleX,scaleY){const crop=mapCrop(table.crop,scaleX,scaleY);return {...table,id:`table-${index+1}`,crop,normalized:normalizedStructureCrop(crop,canvas().width,canvas().height)};}
function mapPanelGroup(group,index,scaleX,scaleY){const crop=mapCrop(group.crop,scaleX,scaleY),id=`panel-group-${index+1}`,panels=group.panels.map((panel,panelIndex)=>{const panelCrop=mapCrop(panel.crop,scaleX,scaleY);return {...panel,id:`${id}-panel-${panelIndex+1}`,parentId:id,crop:panelCrop,normalized:normalizedStructureCrop(panelCrop,canvas().width,canvas().height)};});return {...group,id,candidateId:group.candidateId,crop,normalized:normalizedStructureCrop(crop,canvas().width,canvas().height),panels};}
function rebuildResult(){state.result=buildStructureAssistResult({tables:state.tables,panelGroups:state.panelGroups,selectedTargetId:state.selectedTargetId,imageWidth:canvas()?.width||1,imageHeight:canvas()?.height||1,sourceMode:state.panelGroups.some(group=>group.labelCount)?'visual+text-label':'visual'});syncDataset();}
function syncDataset(){const target=canvas();if(!target)return;if(!state.result){delete target.dataset.structureAssist;return;}target.dataset.structureAssist=JSON.stringify(state.result);}

function drawOverlay(){
  const source=canvas(),layer=overlay();if(!source||!layer)return;layer.width=rendered()?source.width:1;layer.height=rendered()?source.height:1;const context=layer.getContext('2d');context.clearRect(0,0,layer.width,layer.height);if(!rendered()||!state.result)return;
  const selected=state.result.selectedTarget,lineWidth=Math.max(3,source.width/560);context.lineWidth=lineWidth;context.font=`${Math.max(16,Math.round(source.width/65))}px sans-serif`;
  const draw=(crop,label,color,fill,active=false,dashed=true)=>{context.save();context.strokeStyle=active?'#be123c':color;context.fillStyle=active?'rgba(190,18,60,.18)':fill;context.setLineDash(active||!dashed?[]:[lineWidth*2,lineWidth*1.5]);context.fillRect(crop.x,crop.y,crop.width,crop.height);context.strokeRect(crop.x,crop.y,crop.width,crop.height);const metrics=context.measureText(label),height=Math.max(23,source.width/48),padding=lineWidth*2,y=Math.max(0,crop.y-height);context.setLineDash([]);context.fillStyle=active?'#be123c':color;context.fillRect(crop.x,y,metrics.width+padding*2,height);context.fillStyle='#fff';context.fillText(label,crop.x+padding,y+height*.72);context.restore();};
  for(const table of state.tables)draw(table.crop,`표 ${table.rows}×${table.columns}`,'#7c3aed','rgba(124,58,237,.08)',selected?.id===table.id);
  for(const group of state.panelGroups){draw(group.crop,`패널 ${group.rows}×${group.columns}`,'#0891b2','rgba(8,145,178,.05)',selected?.id===group.id);for(const panel of group.panels)draw(panel.crop,panel.label?`패널 ${panel.label}`:`${panel.row}-${panel.column}`,'#0f766e','rgba(15,118,110,.05)',selected?.id===panel.id,true);}
}

function targetRows(){if(!state.result?.targets?.length)return '<div class="empty-state compact">표 또는 다중 패널 후보가 없습니다.</div>';return state.result.targets.map(target=>`<button type="button" class="structure-target ${state.result.selectedTarget?.id===target.id?'active':''}" data-structure-target="${escapeHtml(target.id)}"><span><strong>${escapeHtml(target.label)}</strong><small>${escapeHtml(target.kind)} · 점수 ${Math.round(target.score)}</small></span><small>${target.crop.width} × ${target.crop.height}px</small></button>`).join('');}
function renderPanel(){
  const ready=rendered(),candidateCount=layoutCandidates().length,result=state.result,selected=result?.selectedTarget;
  $('analyzeStructures').disabled=!ready||state.busy;$('scanPanelLabelsOcr').disabled=!ready||!state.panelGroups.length||state.busy;$('structureOcrLanguage').disabled=!ready||state.busy;$('clearStructureSelection').disabled=!selected||state.busy;
  $('structureState').textContent=state.busy?(state.progress||'분석 중'):result?.targets?.length?'후보 준비':result?'후보 없음':'분석 대기';$('structureState').className=`render-state ${state.busy?'busy':result?.targets?.length?'ready':result?'error':''}`.trim();
  $('structureSummary').innerHTML=result?[['Figure 후보',candidateCount],['표',result.tableCount],['패널 그룹',result.panelGroupCount],['개별 패널',result.panelCount]].map(([label,value])=>`<span><small>${label}</small><strong>${value}</strong></span>`).join(''):'<p class="muted">표의 선 교차와 Figure 후보 내부의 흰 여백을 분석합니다.</p>';
  $('structureTargetList').innerHTML=targetRows();$('structureSelectionState').textContent=selected?`${selected.label} 선택 · Figure Crop에서 경계와 구조를 최종 확인하세요.`:'표 전체, 패널 그룹 또는 개별 패널을 선택할 수 있습니다.';
  const send=$('sendToFigureCrop');if(send){if(selected)send.textContent=`${selected.label}을 Figure Crop으로 전달`;else if(!readDataset('layoutAssist')?.selectedCandidate)send.textContent='Figure Crop으로 전달';}
  syncDataset();drawOverlay();dispatchEvent(new CustomEvent('alp:pdf-structure-state',{detail:{selectedTarget:selected,tableCount:result?.tableCount||0,panelGroupCount:result?.panelGroupCount||0}}));
}

async function analyzeStructures(){
  if(state.busy||!rendered())return;state.busy=true;state.progress='구조 분석';renderPanel();
  try{
    await new Promise(resolve=>requestAnimationFrame(resolve));const analysis=analysisImage(),binary=createBinaryMap(analysis.imageData),tables=detectTableCandidates(binary).map((table,index)=>mapTable(table,index,analysis.scaleX,analysis.scaleY));
    const candidates=layoutCandidates(),scaledCandidates=candidates.map(candidate=>({...candidate,crop:{x:Math.round(candidate.crop.x/analysis.scaleX),y:Math.round(candidate.crop.y/analysis.scaleY),width:Math.round(candidate.crop.width/analysis.scaleX),height:Math.round(candidate.crop.height/analysis.scaleY)}}));
    let groups=scaledCandidates.map(candidate=>splitFigureCandidatePanels(binary,candidate)).filter(Boolean).map((group,index)=>mapPanelGroup(group,index,analysis.scaleX,analysis.scaleY));groups=groups.map(group=>linkPanelLabels(group,findPanelLabels(textItems(),group)));
    state={...state,tables,panelGroups:groups,selectedTargetId:'',busy:false,progress:'',layoutSignature:candidateSignature(candidates)};rebuildResult();renderPanel();const total=tables.length+groups.length;toast(total?`표 ${tables.length}개, 다중 패널 ${groups.length}개 후보를 찾았습니다.`:'표 또는 다중 패널 후보를 찾지 못했습니다.',total?'success':'warning');analysis.canvas.width=0;analysis.canvas.height=0;
  }catch(error){state.busy=false;state.progress='';renderPanel();toast(error.message||'구조 분석에 실패했습니다.','warning');}
}

function cropPanelCanvas(panel){const source=canvas(),crop=panel.crop,maxDimension=900,scale=Math.min(1,maxDimension/Math.max(crop.width,crop.height)),target=document.createElement('canvas');target.width=Math.max(1,Math.round(crop.width*scale));target.height=Math.max(1,Math.round(crop.height*.35*scale));const context=target.getContext('2d',{alpha:false});context.fillStyle='#fff';context.fillRect(0,0,target.width,target.height);context.drawImage(source,crop.x,crop.y,crop.width,Math.min(crop.height,crop.height*.35),0,0,target.width,target.height);return target;}
async function scanPanelLabelsOcr(){
  if(state.busy||!state.panelGroups.length)return;state.busy=true;state.progress='패널 라벨 OCR 준비';renderPanel();let engine=null;
  try{const language=$('structureOcrLanguage').value;engine=await createTesseractWorker({language,logger:message=>{if(message?.progress!==undefined){state.progress=`패널 OCR ${Math.round(message.progress*100)}%`;renderPanel();}}});const labels=[],panels=state.panelGroups.flatMap(group=>group.panels).slice(0,PANEL_OCR_LIMIT);for(let index=0;index<panels.length;index+=1){const panel=panels[index];state.progress=`패널 ${index+1}/${panels.length}`;renderPanel();const target=cropPanelCanvas(panel),result=await engine.worker.recognize(target),label=createPanelLabelFromOcr(panel,result?.data?.text||'',result?.data?.confidence);target.width=0;target.height=0;if(label)labels.push(label);await new Promise(resolve=>setTimeout(resolve,0));}state.panelGroups=state.panelGroups.map(group=>linkPanelLabels(group,labels));state.busy=false;state.progress='';rebuildResult();renderPanel();toast(labels.length?`${labels.length}개 패널 라벨을 OCR로 찾았습니다.`:'패널 라벨을 찾지 못했습니다.',labels.length?'success':'warning');}
  catch(error){state.busy=false;state.progress='';renderPanel();toast(error.message||'패널 라벨 OCR에 실패했습니다.','warning');}
  finally{if(engine?.worker){try{await engine.worker.terminate();}catch{}}}
}

function selectTarget(id){state.selectedTargetId=state.selectedTargetId===id?'':id;state.result=selectStructureTarget(state.result||{},state.selectedTargetId);if(state.result.selectedTarget){dispatchEvent(new CustomEvent('alp:pdf-layout-clear-selection',{detail:{source:'structure-assist'}}));dispatchEvent(new CustomEvent('alp:pdf-caption-clear-selection',{detail:{source:'structure-assist'}}));}syncDataset();renderPanel();}
function clearSelection(){if(!state.selectedTargetId)return;state.selectedTargetId='';state.result=selectStructureTarget(state.result||{},'');syncDataset();renderPanel();}
function resetState(){state={result:null,tables:[],panelGroups:[],selectedTargetId:'',busy:false,progress:'',layoutSignature:''};const target=canvas();if(target)delete target.dataset.structureAssist;drawOverlay();renderPanel();}
function bind(){
  $('analyzeStructures').addEventListener('click',analyzeStructures);$('scanPanelLabelsOcr').addEventListener('click',scanPanelLabelsOcr);$('clearStructureSelection').addEventListener('click',clearSelection);$('structureTargetList').addEventListener('click',event=>{const id=event.target.closest('[data-structure-target]')?.dataset.structureTarget;if(id)selectTarget(id);});
  addEventListener('alp:pdf-page-rendered',resetState);addEventListener('alp:pdf-layout-applied',resetState);addEventListener('alp:pdf-layout-state',event=>{const signature=candidateSignature(event.detail?.candidates||[]);if(state.result&&signature!==state.layoutSignature)resetState();else renderPanel();});addEventListener('alp:pdf-structure-clear-selection',clearSelection);addEventListener('resize',drawOverlay);renderPanel();
}
document.addEventListener('DOMContentLoaded',bind);
