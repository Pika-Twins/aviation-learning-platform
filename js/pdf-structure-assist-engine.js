const finite=value=>Number.isFinite(Number(value))?Number(value):0;
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const clean=value=>String(value??'').replace(/\s+/g,' ').trim();

export const STRUCTURE_ASSIST_SCHEMA_VERSION='1.0';
export const STRUCTURE_ANALYSIS_MAX_DIMENSION=1000;
export const TABLE_CANDIDATE_LIMIT=6;
export const PANEL_GROUP_LIMIT=6;
export const PANEL_OCR_LIMIT=8;

export function normalizeStructureCrop(rect={},imageWidth=1,imageHeight=1){
  const width=Math.max(1,Math.floor(finite(imageWidth)||1)),height=Math.max(1,Math.floor(finite(imageHeight)||1));
  const x=clamp(Math.round(finite(rect.x)),0,width-1),y=clamp(Math.round(finite(rect.y)),0,height-1);
  const right=clamp(Math.round(finite(rect.x)+finite(rect.width)),x+1,width),bottom=clamp(Math.round(finite(rect.y)+finite(rect.height)),y+1,height);
  return {x,y,width:right-x,height:bottom-y};
}

export function normalizedStructureCrop(rect={},imageWidth=1,imageHeight=1){
  const width=Math.max(1,finite(imageWidth)||1),height=Math.max(1,finite(imageHeight)||1),crop=normalizeStructureCrop(rect,width,height);
  return {x:Number((crop.x/width).toFixed(6)),y:Number((crop.y/height).toFixed(6)),width:Number((crop.width/width).toFixed(6)),height:Number((crop.height/height).toFixed(6))};
}

function intersection(a,b){
  const left=Math.max(a.x,b.x),top=Math.max(a.y,b.y),right=Math.min(a.x+a.width,b.x+b.width),bottom=Math.min(a.y+a.height,b.y+b.height);
  return {width:Math.max(0,right-left),height:Math.max(0,bottom-top)};
}
function intersects(a,b,tolerance=2){return a.x<=b.x+b.width+tolerance&&a.x+a.width+tolerance>=b.x&&a.y<=b.y+b.height+tolerance&&a.y+a.height+tolerance>=b.y;}
function unionBoxes(values=[]){
  if(!values.length)return {x:0,y:0,width:1,height:1};
  const x=Math.min(...values.map(item=>item.x)),y=Math.min(...values.map(item=>item.y)),right=Math.max(...values.map(item=>item.x+item.width)),bottom=Math.max(...values.map(item=>item.y+item.height));
  return {x,y,width:right-x,height:bottom-y};
}
function cropDarkRatio(binary,width,crop){
  let dark=0,total=0;
  for(let y=crop.y;y<crop.y+crop.height;y+=1){for(let x=crop.x;x<crop.x+crop.width;x+=1){dark+=binary[y*width+x]||0;total+=1;}}
  return total?dark/total:0;
}

function mergeLineSegments(segments=[],axis='horizontal',tolerance=2){
  const sorted=[...segments].sort((a,b)=>(axis==='horizontal'?a.y-b.y:a.x-b.x)||(axis==='horizontal'?a.x-b.x:a.y-b.y)),groups=[];
  for(const segment of sorted){
    const coordinate=axis==='horizontal'?segment.y:segment.x,group=groups.find(item=>Math.abs(item.coordinate-coordinate)<=tolerance&&intersects(item.box,segment,tolerance));
    if(group){group.segments.push(segment);group.coordinate=(group.coordinate*(group.segments.length-1)+coordinate)/group.segments.length;group.box=unionBoxes(group.segments);}
    else groups.push({coordinate,segments:[segment],box:{...segment}});
  }
  return groups.map((group,index)=>({id:`${axis==='horizontal'?'h':'v'}-${index+1}`,axis,crop:group.box,coordinate:Number(group.coordinate.toFixed(2)),strength:group.segments.length}));
}

export function scanRuleSegments(binaryInput={},options={}){
  const width=Math.max(1,Math.floor(finite(binaryInput.width)||1)),height=Math.max(1,Math.floor(finite(binaryInput.height)||1)),binary=binaryInput.pixels||binaryInput;
  const minHorizontal=Math.max(12,Math.round(width*(finite(options.minHorizontalRatio)||.12))),minVertical=Math.max(12,Math.round(height*(finite(options.minVerticalRatio)||.08))),segments=[];
  for(let y=0;y<height;y+=1){
    let start=-1;
    for(let x=0;x<=width;x+=1){
      const dark=x<width&&(binary[y*width+x]||0);
      if(dark&&start<0)start=x;
      if((!dark||x===width)&&start>=0){const length=x-start;if(length>=minHorizontal)segments.push({axis:'horizontal',x:start,y,width:length,height:1});start=-1;}
    }
  }
  for(let x=0;x<width;x+=1){
    let start=-1;
    for(let y=0;y<=height;y+=1){
      const dark=y<height&&(binary[y*width+x]||0);
      if(dark&&start<0)start=y;
      if((!dark||y===height)&&start>=0){const length=y-start;if(length>=minVertical)segments.push({axis:'vertical',x,y:start,width:1,height:length});start=-1;}
    }
  }
  return {
    horizontal:mergeLineSegments(segments.filter(item=>item.axis==='horizontal'),'horizontal',Math.max(1,Math.round(height*.0025))),
    vertical:mergeLineSegments(segments.filter(item=>item.axis==='vertical'),'vertical',Math.max(1,Math.round(width*.0025)))
  };
}

export function detectTableCandidates(binaryInput={},options={}){
  const width=Math.max(1,Math.floor(finite(binaryInput.width)||1)),height=Math.max(1,Math.floor(finite(binaryInput.height)||1)),binary=binaryInput.pixels||binaryInput;
  const rules=scanRuleSegments({width,height,pixels:binary},options),nodes=[...rules.horizontal,...rules.vertical],visited=new Set(),components=[];
  for(const node of nodes){
    if(visited.has(node.id))continue;
    const queue=[node],component=[];visited.add(node.id);
    while(queue.length){
      const current=queue.pop();component.push(current);
      for(const candidate of nodes){
        if(visited.has(candidate.id)||candidate.axis===current.axis)continue;
        if(intersects(current.crop,candidate.crop,Math.max(2,Math.round(Math.min(width,height)*.004)))){visited.add(candidate.id);queue.push(candidate);}
      }
    }
    components.push(component);
  }
  const pageArea=width*height,candidates=[];
  for(const component of components){
    const horizontal=component.filter(item=>item.axis==='horizontal'),vertical=component.filter(item=>item.axis==='vertical');
    if(horizontal.length<2||vertical.length<2)continue;
    const crop=normalizeStructureCrop(unionBoxes(component.map(item=>item.crop)),width,height),area=crop.width*crop.height,areaRatio=area/pageArea;
    if(areaRatio<.004||areaRatio>.82||crop.width/width<.12||crop.height/height<.05)continue;
    const crossings=horizontal.reduce((sum,h)=>sum+vertical.filter(v=>intersects(h.crop,v.crop,3)).length,0),expected=horizontal.length*vertical.length,crossingRatio=expected?crossings/expected:0,density=cropDarkRatio(binary,width,crop);
    const rowScore=Math.min(1,horizontal.length/6),columnScore=Math.min(1,vertical.length/6),score=clamp((crossingRatio*.45+rowScore*.2+columnScore*.2+Math.min(1,density/.16)*.15)*100,0,100);
    if(score<28)continue;
    candidates.push({id:'',kind:'table',crop,normalized:normalizedStructureCrop(crop,width,height),score:Number(score.toFixed(1)),rows:Math.max(1,horizontal.length-1),columns:Math.max(1,vertical.length-1),horizontalRules:horizontal.length,verticalRules:vertical.length,crossingRatio:Number(crossingRatio.toFixed(3)),density:Number(density.toFixed(4)),method:'rule-intersection-grid-v1'});
  }
  candidates.sort((a,b)=>b.score-a.score||b.crop.width*b.crop.height-a.crop.width*a.crop.height);
  const unique=[];
  for(const candidate of candidates){
    if(unique.some(item=>{const overlap=intersection(item.crop,candidate.crop);return overlap.width*overlap.height/Math.max(1,Math.min(item.crop.width*item.crop.height,candidate.crop.width*candidate.crop.height))>.78;}))continue;
    candidate.id=`table-${unique.length+1}`;unique.push(candidate);
    if(unique.length>=Math.max(1,Math.floor(finite(options.limit)||TABLE_CANDIDATE_LIMIT)))break;
  }
  return unique;
}

function whitespaceBands(binary,width,crop,axis,options={}){
  const length=axis==='vertical'?crop.width:crop.height,cross=axis==='vertical'?crop.height:crop.width,values=[];
  for(let offset=0;offset<length;offset+=1){
    let dark=0;
    for(let crossOffset=0;crossOffset<cross;crossOffset+=1){const x=axis==='vertical'?crop.x+offset:crop.x+crossOffset,y=axis==='vertical'?crop.y+crossOffset:crop.y+offset;dark+=binary[y*width+x]||0;}
    values.push(dark/Math.max(1,cross));
  }
  const threshold=finite(options.whitespaceThreshold)||.012,minLength=Math.max(3,Math.round(length*(finite(options.minGapRatio)||.025))),edge=Math.round(length*.055),bands=[];let start=-1;
  for(let index=0;index<=values.length;index+=1){
    const white=index<values.length&&values[index]<=threshold;
    if(white&&start<0)start=index;
    if((!white||index===values.length)&&start>=0){const bandLength=index-start,center=start+bandLength/2;if(bandLength>=minLength&&center>edge&&center<length-edge)bands.push({start,length:bandLength,center,density:Number((values.slice(start,index).reduce((sum,value)=>sum+value,0)/Math.max(1,bandLength)).toFixed(4))});start=-1;}
  }
  return bands.sort((a,b)=>b.length-a.length).slice(0,Math.max(1,Math.floor(finite(options.maxGaps)||3))).sort((a,b)=>a.center-b.center);
}

function segmentsFromBands(length,bands=[]){
  const cuts=[0,...bands.map(item=>Math.round(item.center)),length].sort((a,b)=>a-b),segments=[];
  for(let index=0;index<cuts.length-1;index+=1){const start=cuts[index],end=cuts[index+1];if(end-start>=Math.max(8,length*.12))segments.push({start,length:end-start});}
  return segments;
}

export function splitFigureCandidatePanels(binaryInput={},candidate={},options={}){
  const width=Math.max(1,Math.floor(finite(binaryInput.width)||1)),height=Math.max(1,Math.floor(finite(binaryInput.height)||1)),binary=binaryInput.pixels||binaryInput,crop=normalizeStructureCrop(candidate.crop||candidate,width,height);
  const verticalGaps=whitespaceBands(binary,width,crop,'vertical',options),horizontalGaps=whitespaceBands(binary,width,crop,'horizontal',options);
  const columns=segmentsFromBands(crop.width,verticalGaps),rows=segmentsFromBands(crop.height,horizontalGaps),panels=[];
  for(const row of rows){for(const column of columns){
    const panelCrop=normalizeStructureCrop({x:crop.x+column.start,y:crop.y+row.start,width:column.length,height:row.length},width,height),areaRatio=panelCrop.width*panelCrop.height/Math.max(1,crop.width*crop.height),density=cropDarkRatio(binary,width,panelCrop);
    if(areaRatio<.07||density<.0025)continue;
    panels.push({id:'',kind:'panel',parentId:clean(candidate.id),crop:panelCrop,normalized:normalizedStructureCrop(panelCrop,width,height),score:Number(clamp((Math.min(1,density/.1)*.5+Math.min(1,areaRatio/.35)*.5)*100,0,100).toFixed(1)),density:Number(density.toFixed(4)),row:rows.indexOf(row)+1,column:columns.indexOf(column)+1,label:'',labelSource:'',method:'whitespace-gutter-split-v1'});
  }}
  if(panels.length<2||panels.length>9)return null;
  panels.forEach((panel,index)=>panel.id=`${clean(candidate.id)||'figure'}-panel-${index+1}`);
  const balance=1-Math.min(1,(Math.max(...panels.map(item=>item.crop.width*item.crop.height))-Math.min(...panels.map(item=>item.crop.width*item.crop.height)))/Math.max(1,crop.width*crop.height)),gapStrength=Math.min(1,(verticalGaps.reduce((sum,item)=>sum+item.length,0)+horizontalGaps.reduce((sum,item)=>sum+item.length,0))/Math.max(1,crop.width+crop.height)*5),score=clamp((balance*.45+gapStrength*.35+Math.min(1,panels.length/4)*.2)*100,0,100);
  return {id:`panel-group-${clean(candidate.id)||'figure'}`,kind:'panel-group',candidateId:clean(candidate.id),crop,normalized:normalizedStructureCrop(crop,width,height),score:Number(score.toFixed(1)),rows:rows.length,columns:columns.length,verticalGaps,horizontalGaps,panels,method:'whitespace-gutter-split-v1'};
}

export function extractPanelLabel(text=''){
  const source=clean(text);
  const patterns=[
    /^(?:panel\s*)?[\(\[]?([A-Ha-h])[\)\].:\-]\s*/i,
    /\bpanel\s+([A-H])\b/i,
    /(?:패널|그림)\s*([A-Ha-h가-하])\b/i,
    /^(?:[\(\[])?([가-하])(?:[\)\].:\-])/i
  ];
  for(const regex of patterns){const match=source.match(regex);if(match)return {label:String(match[1]).toUpperCase(),matchedText:match[0],text:source};}
  return null;
}

export function findPanelLabels(textItems=[],group={}){
  const crop=group.crop||{x:0,y:0,width:1,height:1},items=[];
  for(const [index,item] of (Array.isArray(textItems)?textItems:[]).entries()){
    const label=extractPanelLabel(item.text??item.str);if(!label)continue;
    const box={x:finite(item.x),y:finite(item.y),width:Math.max(1,finite(item.width)||1),height:Math.max(1,finite(item.height)||1)},centerX=box.x+box.width/2,centerY=box.y+box.height/2;
    if(centerX<crop.x-crop.width*.03||centerX>crop.x+crop.width*1.03||centerY<crop.y-crop.height*.05||centerY>crop.y+crop.height*1.05)continue;
    items.push({id:`panel-label-${index+1}`,label:label.label,text:label.text,source:'text-layer',confidence:null,crop:box});
  }
  return items;
}

export function createPanelLabelFromOcr(panel={},text='',confidence=null){
  const label=extractPanelLabel(text);if(!label)return null;
  return {id:`panel-label-ocr-${clean(panel.id)||Date.now()}`,label:label.label,text:label.text,source:'ocr-panel',confidence:Number.isFinite(Number(confidence))?clamp(finite(confidence),0,100):null,panelId:clean(panel.id),crop:{...panel.crop}};
}

export function linkPanelLabels(group={},labels=[]){
  if(!group?.panels?.length)return group;
  const panels=group.panels.map(panel=>({...panel})),used=new Set();
  for(const label of Array.isArray(labels)?labels:[]){
    let target=label.panelId?panels.find(panel=>panel.id===label.panelId):null;
    if(!target){
      const centerX=label.crop.x+label.crop.width/2,centerY=label.crop.y+label.crop.height/2;
      target=panels.find(panel=>centerX>=panel.crop.x-panel.crop.width*.04&&centerX<=panel.crop.x+panel.crop.width*1.04&&centerY>=panel.crop.y-panel.crop.height*.08&&centerY<=panel.crop.y+panel.crop.height*1.04);
    }
    if(!target||used.has(target.id))continue;
    target.label=label.label;target.labelSource=label.source;target.labelText=label.text;target.labelConfidence=label.confidence;used.add(target.id);
  }
  return {...group,panels,labelCount:used.size};
}

export function buildStructureTargets(tables=[],panelGroups=[]){
  const targets=[];
  for(const table of Array.isArray(tables)?tables:[])targets.push({id:table.id,kind:'table',parentId:'',label:`표 ${table.rows}×${table.columns}`,score:table.score,crop:{...table.crop},normalized:{...table.normalized},method:table.method,rows:table.rows,columns:table.columns});
  for(const group of Array.isArray(panelGroups)?panelGroups:[]){
    targets.push({id:group.id,kind:'panel-group',parentId:group.candidateId,label:`다중 패널 ${group.rows}×${group.columns}`,score:group.score,crop:{...group.crop},normalized:{...group.normalized},method:group.method,panelCount:group.panels.length});
    for(const panel of group.panels)targets.push({id:panel.id,kind:'panel',parentId:group.id,label:panel.label?`패널 ${panel.label}`:`패널 ${panel.row}-${panel.column}`,score:panel.score,crop:{...panel.crop},normalized:{...panel.normalized},method:panel.method,row:panel.row,column:panel.column,panelLabel:panel.label,labelSource:panel.labelSource,labelConfidence:panel.labelConfidence});
  }
  return targets;
}

export function buildStructureAssistResult({tables=[],panelGroups=[],selectedTargetId='',imageWidth=1,imageHeight=1,sourceMode='visual'}={}){
  const targets=buildStructureTargets(tables,panelGroups),selectedTarget=targets.find(item=>item.id===selectedTargetId)||null;
  return {schemaVersion:STRUCTURE_ASSIST_SCHEMA_VERSION,type:'alp-pdf-structure-assist',generatedAt:new Date().toISOString(),sourceMode,image:{width:Math.max(1,Math.floor(finite(imageWidth)||1)),height:Math.max(1,Math.floor(finite(imageHeight)||1))},tableCount:tables.length,panelGroupCount:panelGroups.length,panelCount:panelGroups.reduce((sum,item)=>sum+item.panels.length,0),tables,panelGroups,targets,selectedTarget,reviewRequired:true};
}

export function selectStructureTarget(result={},targetId=''){return {...result,selectedTarget:(result.targets||[]).find(item=>item.id===targetId)||null};}
