import {createBinaryMap} from './pdf-layout-assist-engine.js';
import {CHART_ANALYSIS_MAX_DIMENSION,CHART_CANDIDATE_LIMIT,applyChartTypeOverride,buildChartAssistResult,classifyChartCandidate,normalizedChartCrop,selectChartTarget} from './pdf-chart-assist-engine.js';

const $=id=>document.getElementById(id);
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const labels={bar:'막대',line:'선',scatter:'산점',pie:'원형',gauge:'계기형',unknown:'미분류'};
let state={result:null,charts:[],selectedTargetId:'',busy:false,progress:'',layoutSignature:''};

function canvas(){return $('pdfPageCanvas');}
function overlay(){return $('chartOverlayCanvas');}
function rendered(){return Boolean(canvas()?.width&&canvas()?.height&&$('renderEmpty')?.classList.contains('hidden'));}
function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));}
function readDataset(name){try{return JSON.parse(canvas()?.dataset?.[name]||'null');}catch{return null;}}
function layoutCandidates(){const value=readDataset('layoutCandidates');return Array.isArray(value)?value:[];}
function textItems(){const value=readDataset('pdfTextLayout');return Array.isArray(value?.items)?value.items:[];}
function tableCrops(){return Array.isArray(readDataset('structureAssist')?.tables)?readDataset('structureAssist').tables.map(item=>item.crop):[];}
function candidateSignature(values=layoutCandidates()){return values.map(item=>`${item.id}:${item.crop.x},${item.crop.y},${item.crop.width},${item.crop.height}`).join('|');}

function analysisImage(){
  const source=canvas(),scale=Math.min(1,CHART_ANALYSIS_MAX_DIMENSION/Math.max(source.width,source.height)),width=Math.max(1,Math.round(source.width*scale)),height=Math.max(1,Math.round(source.height*scale));
  const target=document.createElement('canvas');target.width=width;target.height=height;const context=target.getContext('2d',{alpha:false,willReadFrequently:true});context.fillStyle='#fff';context.fillRect(0,0,width,height);context.drawImage(source,0,0,width,height);
  return {canvas:target,imageData:context.getImageData(0,0,width,height),scaleX:source.width/width,scaleY:source.height/height};
}
function scaleCrop(crop,scaleX,scaleY){return {x:Math.round(crop.x/scaleX),y:Math.round(crop.y/scaleY),width:Math.max(1,Math.round(crop.width/scaleX)),height:Math.max(1,Math.round(crop.height/scaleY))};}
function mapCrop(crop,scaleX,scaleY){return crop?{x:Math.round(crop.x*scaleX),y:Math.round(crop.y*scaleY),width:Math.max(1,Math.round(crop.width*scaleX)),height:Math.max(1,Math.round(crop.height*scaleY))}:null;}
function mapLine(line,scaleX,scaleY){return line?mapCrop(line,scaleX,scaleY):null;}
function mapText(values,scaleX,scaleY){return values.map(item=>({...item,x:item.x/scaleX,y:item.y/scaleY,width:item.width/scaleX,height:item.height/scaleY}));}
function mapChart(chart,scaleX,scaleY){
  const crop=mapCrop(chart.crop,scaleX,scaleY),plotArea=mapCrop(chart.plotArea,scaleX,scaleY),legendArea=mapCrop(chart.legendArea,scaleX,scaleY);
  return {...chart,crop,normalized:normalizedChartCrop(crop,canvas().width,canvas().height),plotArea,legendArea,xAxis:mapLine(chart.xAxis,scaleX,scaleY),yAxis:mapLine(chart.yAxis,scaleX,scaleY)};
}
function rebuildResult(){state.result=buildChartAssistResult({charts:state.charts,selectedTargetId:state.selectedTargetId,imageWidth:canvas()?.width||1,imageHeight:canvas()?.height||1,sourceMode:'visual+text-evidence'});syncDataset();}
function syncDataset(){const target=canvas();if(!target)return;if(!state.result){delete target.dataset.chartAssist;return;}target.dataset.chartAssist=JSON.stringify(state.result);}

function drawBox(context,crop,label,color,active=false,dashed=true){
  if(!crop)return;const source=canvas(),lineWidth=Math.max(3,source.width/560);context.save();context.lineWidth=lineWidth;context.strokeStyle=active?'#be123c':color;context.fillStyle=active?'rgba(190,18,60,.15)':'rgba(234,88,12,.06)';context.setLineDash(active||!dashed?[]:[lineWidth*2,lineWidth*1.5]);context.fillRect(crop.x,crop.y,crop.width,crop.height);context.strokeRect(crop.x,crop.y,crop.width,crop.height);if(label){context.setLineDash([]);context.font=`${Math.max(16,Math.round(source.width/65))}px sans-serif`;const metrics=context.measureText(label),height=Math.max(23,source.width/48),padding=lineWidth*2,y=Math.max(0,crop.y-height);context.fillStyle=active?'#be123c':color;context.fillRect(crop.x,y,metrics.width+padding*2,height);context.fillStyle='#fff';context.fillText(label,crop.x+padding,y+height*.72);}context.restore();
}
function drawOverlay(){
  const source=canvas(),layer=overlay();if(!source||!layer)return;layer.width=rendered()?source.width:1;layer.height=rendered()?source.height:1;const context=layer.getContext('2d');context.clearRect(0,0,layer.width,layer.height);if(!rendered()||!state.result)return;
  const selected=state.result.selectedTarget;
  for(const target of state.result.targets){const active=selected?.id===target.id;drawBox(context,target.crop,`${labels[target.finalType]||target.finalType} ${Math.round(target.score)}`,'#ea580c',active,true);if(active){drawBox(context,target.plotArea,'플롯','#0369a1',false,false);if(target.legendArea)drawBox(context,target.legendArea,'범례','#4d7c0f',false,true);context.save();context.strokeStyle='#111827';context.lineWidth=Math.max(3,source.width/600);if(target.xAxis){context.beginPath();context.moveTo(target.xAxis.x,target.xAxis.y);context.lineTo(target.xAxis.x+target.xAxis.width,target.xAxis.y);context.stroke();}if(target.yAxis){context.beginPath();context.moveTo(target.yAxis.x,target.yAxis.y);context.lineTo(target.yAxis.x,target.yAxis.y+target.yAxis.height);context.stroke();}context.restore();}}
}

function targetRows(){
  if(!state.result?.targets?.length)return '<div class="empty-state compact">차트 후보가 없습니다.</div>';
  return state.result.targets.map(target=>`<button type="button" class="structure-target ${state.result.selectedTarget?.id===target.id?'active':''}" data-chart-target="${escapeHtml(target.id)}"><span><strong>${escapeHtml(labels[target.finalType]||target.finalType)} 차트</strong><small>${target.operatorOverride?'운영자 지정':'자동 제안'} · 점수 ${Math.round(target.score)}</small></span><small>${target.crop.width} × ${target.crop.height}px</small></button>`).join('');
}
function renderPanel(){
  const ready=rendered(),result=state.result,selected=result?.selectedTarget;
  $('analyzeCharts').disabled=!ready||!layoutCandidates().length||state.busy;$('chartTypeOverride').disabled=!selected||state.busy;$('clearChartSelection').disabled=!selected||state.busy;
  $('chartState').textContent=state.busy?(state.progress||'분석 중'):result?.targets?.length?'후보 준비':result?'후보 없음':'분석 대기';$('chartState').className=`render-state ${state.busy?'busy':result?.targets?.length?'ready':result?'error':''}`.trim();
  if(selected)$('chartTypeOverride').value=selected.finalType||selected.proposedType||'unknown';
  $('chartSummary').innerHTML=result?[['차트',result.chartCount],['막대',result.typeCounts.bar],['선',result.typeCounts.line],['산점',result.typeCounts.scatter],['원형·계기',result.typeCounts.pie+result.typeCounts.gauge]].map(([label,value])=>`<span><small>${label}</small><strong>${value}</strong></span>`).join(''):'<p class="muted">축·틱·막대·선 연속성·점 분포·원형 경계를 분석합니다.</p>';
  $('chartTargetList').innerHTML=targetRows();$('chartSelectionState').textContent=selected?`${labels[selected.finalType]||selected.finalType} 차트 선택 · 축·범례·단위와 Crop 경계를 최종 확인하세요.`:'차트 후보를 선택한 뒤 유형을 직접 변경할 수 있습니다.';
  const send=$('sendToFigureCrop');if(send&&selected)send.textContent=`${labels[selected.finalType]||selected.finalType} 차트를 Figure Crop으로 전달`;
  syncDataset();drawOverlay();dispatchEvent(new CustomEvent('alp:pdf-chart-state',{detail:{selectedTarget:selected,chartCount:result?.chartCount||0}}));
}

async function analyzeCharts(){
  if(state.busy||!rendered())return;state.busy=true;state.progress='차트 분석';renderPanel();
  try{
    await new Promise(resolve=>requestAnimationFrame(resolve));const analysis=analysisImage(),binary=createBinaryMap(analysis.imageData),scaledText=mapText(textItems(),analysis.scaleX,analysis.scaleY),scaledTables=tableCrops().map(crop=>scaleCrop(crop,analysis.scaleX,analysis.scaleY));
    const charts=layoutCandidates().map(candidate=>classifyChartCandidate(binary,{...candidate,crop:scaleCrop(candidate.crop,analysis.scaleX,analysis.scaleY)},{textItems:scaledText,tableCrops:scaledTables})).filter(Boolean).filter(chart=>chart.score>=28).sort((a,b)=>b.score-a.score).slice(0,CHART_CANDIDATE_LIMIT).map(chart=>mapChart(chart,analysis.scaleX,analysis.scaleY));
    state={...state,charts,selectedTargetId:'',busy:false,progress:'',layoutSignature:candidateSignature()};rebuildResult();renderPanel();toast(charts.length?`${charts.length}개 차트 후보를 분류했습니다.`:'차트 후보를 찾지 못했습니다.',charts.length?'success':'warning');analysis.canvas.width=0;analysis.canvas.height=0;
  }catch(error){state.busy=false;state.progress='';renderPanel();toast(error.message||'차트 분석에 실패했습니다.','warning');}
}

function selectTarget(id){
  state.selectedTargetId=state.selectedTargetId===id?'':id;state.result=selectChartTarget(state.result||{},state.selectedTargetId);if(state.result.selectedTarget){dispatchEvent(new CustomEvent('alp:pdf-layout-clear-selection',{detail:{source:'chart-assist'}}));dispatchEvent(new CustomEvent('alp:pdf-structure-clear-selection',{detail:{source:'chart-assist'}}));}syncDataset();renderPanel();
}
function overrideType(type){
  const selected=state.result?.selectedTarget;if(!selected)return;state.charts=state.charts.map(chart=>cleanCandidate(chart.candidateId)===cleanCandidate(selected.candidateId)?applyChartTypeOverride(chart,type):chart);rebuildResult();renderPanel();toast(`${labels[type]||type} 차트로 운영자 유형을 기록했습니다.`,'success');
}
function cleanCandidate(value){return String(value||'').trim();}
function clearSelection(){if(!state.selectedTargetId)return;state.selectedTargetId='';state.result=selectChartTarget(state.result||{},'');syncDataset();renderPanel();}
function resetState(){state={result:null,charts:[],selectedTargetId:'',busy:false,progress:'',layoutSignature:''};const target=canvas();if(target)delete target.dataset.chartAssist;drawOverlay();renderPanel();}
function bind(){
  $('analyzeCharts').addEventListener('click',analyzeCharts);$('chartTypeOverride').addEventListener('change',event=>overrideType(event.target.value));$('clearChartSelection').addEventListener('click',clearSelection);$('chartTargetList').addEventListener('click',event=>{const id=event.target.closest('[data-chart-target]')?.dataset.chartTarget;if(id)selectTarget(id);});
  addEventListener('alp:pdf-page-rendered',resetState);addEventListener('alp:pdf-layout-applied',resetState);addEventListener('alp:pdf-layout-state',event=>{const signature=candidateSignature(event.detail?.candidates||[]);if(state.result&&signature!==state.layoutSignature)resetState();else renderPanel();});addEventListener('alp:pdf-chart-clear-selection',clearSelection);addEventListener('resize',drawOverlay);renderPanel();
}
document.addEventListener('DOMContentLoaded',bind);
