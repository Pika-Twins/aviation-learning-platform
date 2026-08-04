import {LAYOUT_ANALYSIS_MAX_DIMENSION,buildLayoutAssistResult,createBinaryMap,detectFigureCandidates,estimateDeskewAngle,normalizedLayoutCrop,rotateCanvasDimensions} from './pdf-layout-assist-engine.js';

const $=id=>document.getElementById(id);
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
let state={deskew:null,candidates:[],selectedId:'',appliedAngle:0,appliedConfidence:0,busy:false};

function canvas(){return $('pdfPageCanvas');}
function overlay(){return $('layoutOverlayCanvas');}
function isPageRendered(){return Boolean(canvas()?.width&&canvas()?.height&&$('renderEmpty')?.classList.contains('hidden'));}
function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));}

function resetState(){
  state={deskew:null,candidates:[],selectedId:'',appliedAngle:0,appliedConfidence:0,busy:false};
  const target=canvas();if(target){delete target.dataset.layoutAssist;delete target.dataset.layoutCandidates;}
  drawOverlay();renderPanel();
}

function buildAnalysisImageData(){
  const source=canvas();
  if(!isPageRendered())throw new Error('먼저 PDF 페이지를 렌더링하세요.');
  const scale=Math.min(1,LAYOUT_ANALYSIS_MAX_DIMENSION/Math.max(source.width,source.height));
  const width=Math.max(1,Math.round(source.width*scale)),height=Math.max(1,Math.round(source.height*scale));
  const analysis=document.createElement('canvas');analysis.width=width;analysis.height=height;
  const context=analysis.getContext('2d',{willReadFrequently:true,alpha:false});
  context.fillStyle='#fff';context.fillRect(0,0,width,height);context.drawImage(source,0,0,width,height);
  return {imageData:context.getImageData(0,0,width,height),scaleX:source.width/width,scaleY:source.height/height};
}

function mapCandidates(candidates,scaleX,scaleY){
  const target=canvas();
  return candidates.map((candidate,index)=>{
    const crop={x:Math.round(candidate.crop.x*scaleX),y:Math.round(candidate.crop.y*scaleY),width:Math.round(candidate.crop.width*scaleX),height:Math.round(candidate.crop.height*scaleY)};
    return {...candidate,id:`region-${index+1}`,crop,normalized:normalizedLayoutCrop(crop,target.width,target.height)};
  });
}

function syncDataset(){
  const target=canvas();if(!target)return;
  if(!isPageRendered()||(!state.deskew&&!state.candidates.length&&!state.appliedAngle)){
    delete target.dataset.layoutAssist;delete target.dataset.layoutCandidates;return;
  }
  const deskew=state.appliedAngle?{angle:state.appliedAngle,confidence:state.appliedConfidence,applied:true,method:'projection-profile-v1'}:{...(state.deskew||{}),applied:false,method:'projection-profile-v1'};
  target.dataset.layoutCandidates=JSON.stringify(state.candidates);
  target.dataset.layoutAssist=JSON.stringify(buildLayoutAssistResult({deskew,candidates:state.candidates,selectedId:state.selectedId,imageWidth:target.width,imageHeight:target.height}));
}

function drawOverlay(){
  const source=canvas(),layer=overlay();if(!layer||!source)return;
  layer.width=isPageRendered()?source.width:1;layer.height=isPageRendered()?source.height:1;
  const context=layer.getContext('2d');context.clearRect(0,0,layer.width,layer.height);
  if(!isPageRendered()||!state.candidates.length)return;
  const lineWidth=Math.max(3,source.width/500);context.lineWidth=lineWidth;context.font=`${Math.max(18,Math.round(source.width/55))}px sans-serif`;
  for(const candidate of state.candidates){
    const selected=candidate.id===state.selectedId;context.save();context.strokeStyle=selected?'#dc2626':'#2563eb';context.fillStyle=selected?'rgba(220,38,38,.14)':'rgba(37,99,235,.08)';context.setLineDash(selected?[]:[lineWidth*2,lineWidth*1.5]);
    context.fillRect(candidate.crop.x,candidate.crop.y,candidate.crop.width,candidate.crop.height);context.strokeRect(candidate.crop.x,candidate.crop.y,candidate.crop.width,candidate.crop.height);
    const label=`${candidate.id.replace('region-','후보 ')} · ${Math.round(candidate.score)}%`,padding=lineWidth*2,metrics=context.measureText(label),labelHeight=Math.max(26,source.width/40);
    context.fillStyle=selected?'#dc2626':'#2563eb';context.fillRect(candidate.crop.x,Math.max(0,candidate.crop.y-labelHeight),metrics.width+padding*2,labelHeight);context.fillStyle='#fff';context.fillText(label,candidate.crop.x+padding,Math.max(labelHeight*.75,candidate.crop.y-labelHeight*.25));context.restore();
  }
}

function renderPanel(){
  const deskew=state.deskew,selected=state.candidates.find(item=>item.id===state.selectedId),rendered=isPageRendered();
  $('analyzeLayout').disabled=!rendered||state.busy;
  $('applyDeskew').disabled=!deskew?.recommended||state.busy;
  $('clearLayoutSelection').disabled=!selected||state.busy;
  $('layoutState').textContent=state.busy?'분석 중':state.candidates.length||deskew?'분석 완료':'분석 대기';
  $('layoutState').className=`render-state ${state.busy?'busy':state.candidates.length||deskew?'ready':''}`.trim();
  $('deskewValue').textContent=deskew?`${deskew.angle>0?'+':''}${deskew.angle.toFixed(2)}°`:'—';
  $('deskewConfidence').textContent=deskew?`신뢰도 ${Math.round(deskew.confidence)}%${state.appliedAngle?` · 누적 적용 ${state.appliedAngle>0?'+':''}${state.appliedAngle.toFixed(2)}°`:''}`:'페이지 분석 후 표시됩니다.';
  $('layoutCandidateList').innerHTML=state.candidates.length?state.candidates.map(candidate=>`<button type="button" class="layout-candidate ${candidate.id===state.selectedId?'active':''}" data-layout-candidate="${escapeHtml(candidate.id)}"><span>${escapeHtml(candidate.id.replace('region-','후보 '))}</span><strong>${candidate.crop.width} × ${candidate.crop.height}px</strong><small>점수 ${Math.round(candidate.score)} · 면적 ${(candidate.areaRatio*100).toFixed(1)}%</small></button>`).join(''):'<div class="empty-state compact">분석 후 Figure 후보가 표시됩니다.</div>';
  $('selectedCandidateState').textContent=selected?`${selected.id.replace('region-','후보 ')} 선택 · Figure Crop에서 최종 조정 필요`:'후보를 선택하지 않으면 전체 페이지가 전달됩니다.';
  const send=$('sendToFigureCrop');if(send)send.textContent=selected?'선택 후보를 Figure Crop으로 전달':'Figure Crop으로 전달';
  syncDataset();drawOverlay();
  dispatchEvent(new CustomEvent('alp:pdf-layout-state',{detail:{candidates:state.candidates,selectedId:state.selectedId,busy:state.busy}}));
}

async function analyzeLayout(){
  if(state.busy||!isPageRendered())return;state.busy=true;renderPanel();
  try{
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const {imageData,scaleX,scaleY}=buildAnalysisImageData(),binary=createBinaryMap(imageData);
    const deskew=estimateDeskewAngle(binary),candidates=mapCandidates(detectFigureCandidates(binary),scaleX,scaleY);
    state={...state,deskew,candidates,selectedId:'',busy:false};renderPanel();
    const message=candidates.length?`${candidates.length}개 Figure 후보를 찾았습니다.`:'확실한 Figure 후보를 찾지 못했습니다. 수동 Crop을 사용하세요.';
    toast(message,candidates.length?'success':'warning');
  }catch(error){state.busy=false;renderPanel();toast(error.message||'레이아웃 분석에 실패했습니다.','warning');}
}

function rotateRenderedCanvas(angle){
  const source=canvas(),copy=document.createElement('canvas');copy.width=source.width;copy.height=source.height;copy.getContext('2d').drawImage(source,0,0);
  const dimensions=rotateCanvasDimensions(copy.width,copy.height,angle),context=source.getContext('2d',{alpha:false});source.width=dimensions.width;source.height=dimensions.height;
  context.fillStyle='#fff';context.fillRect(0,0,source.width,source.height);context.translate(source.width/2,source.height/2);context.rotate(angle*Math.PI/180);context.drawImage(copy,-copy.width/2,-copy.height/2);context.setTransform(1,0,0,1,0,0);
}

async function applyDeskew(){
  if(!state.deskew?.recommended||state.busy)return;
  const angle=state.deskew.angle,confidence=state.deskew.confidence;rotateRenderedCanvas(angle);
  state.appliedAngle=Number((state.appliedAngle+angle).toFixed(2));state.appliedConfidence=Math.max(state.appliedConfidence,confidence);state.candidates=[];state.selectedId='';state.deskew=null;
  dispatchEvent(new CustomEvent('alp:pdf-layout-applied',{detail:{angle:state.appliedAngle,width:canvas().width,height:canvas().height}}));
  await analyzeLayout();toast(`미세 회전 ${angle>0?'+':''}${angle.toFixed(2)}°를 적용했습니다.`,'success');
}

function selectCandidate(id){
  if(id&&!state.candidates.some(item=>item.id===id))return;
  state.selectedId=state.selectedId===id?'':id;renderPanel();
}

function bind(){
  $('analyzeLayout').addEventListener('click',analyzeLayout);$('applyDeskew').addEventListener('click',applyDeskew);$('clearLayoutSelection').addEventListener('click',()=>{state.selectedId='';renderPanel();});
  $('layoutCandidateList').addEventListener('click',event=>{const id=event.target.closest('[data-layout-candidate]')?.dataset.layoutCandidate;if(id)selectCandidate(id);});
  addEventListener('alp:pdf-layout-select-candidate',event=>{const id=event.detail?.candidateId;if(id&&state.selectedId!==id){state.selectedId=id;renderPanel();}});
  addEventListener('alp:pdf-page-rendered',resetState);addEventListener('resize',drawOverlay);renderPanel();
}

document.addEventListener('DOMContentLoaded',bind);
