const finite=value=>Number.isFinite(Number(value))?Number(value):0;
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const clean=value=>String(value??'').replace(/\s+/g,' ').trim();

export const CHART_ASSIST_SCHEMA_VERSION='1.0';
export const CHART_ANALYSIS_MAX_DIMENSION=1000;
export const CHART_CANDIDATE_LIMIT=8;
export const CHART_TYPES=['bar','line','scatter','pie','gauge','unknown'];

export function normalizeChartCrop(rect={},imageWidth=1,imageHeight=1){
  const width=Math.max(1,Math.floor(finite(imageWidth)||1));
  const height=Math.max(1,Math.floor(finite(imageHeight)||1));
  const x=clamp(Math.round(finite(rect.x)),0,width-1);
  const y=clamp(Math.round(finite(rect.y)),0,height-1);
  const right=clamp(Math.round(finite(rect.x)+finite(rect.width)),x+1,width);
  const bottom=clamp(Math.round(finite(rect.y)+finite(rect.height)),y+1,height);
  return {x,y,width:right-x,height:bottom-y};
}

export function normalizedChartCrop(rect={},imageWidth=1,imageHeight=1){
  const width=Math.max(1,finite(imageWidth)||1);
  const height=Math.max(1,finite(imageHeight)||1);
  const crop=normalizeChartCrop(rect,width,height);
  return {
    x:Number((crop.x/width).toFixed(6)),
    y:Number((crop.y/height).toFixed(6)),
    width:Number((crop.width/width).toFixed(6)),
    height:Number((crop.height/height).toFixed(6))
  };
}

function overlapRatio(a,b){
  const left=Math.max(a.x,b.x);
  const top=Math.max(a.y,b.y);
  const right=Math.min(a.x+a.width,b.x+b.width);
  const bottom=Math.min(a.y+a.height,b.y+b.height);
  const area=Math.max(0,right-left)*Math.max(0,bottom-top);
  return area/Math.max(1,Math.min(a.width*a.height,b.width*b.height));
}

function projections(binary,width,crop){
  const rows=new Float32Array(crop.height);
  const columns=new Float32Array(crop.width);
  for(let y=0;y<crop.height;y+=1){
    let rowDark=0;
    for(let x=0;x<crop.width;x+=1){
      const dark=binary[(crop.y+y)*width+crop.x+x]||0;
      rowDark+=dark;
      columns[x]+=dark;
    }
    rows[y]=rowDark/Math.max(1,crop.width);
  }
  for(let x=0;x<crop.width;x+=1)columns[x]/=Math.max(1,crop.height);
  return {rows:[...rows],columns:[...columns]};
}

function bestPeak(values=[],start=0,end=values.length,threshold=.25){
  let index=-1,value=0;
  for(let i=Math.max(0,start);i<Math.min(values.length,end);i+=1){
    if(values[i]>value){value=values[i];index=i;}
  }
  return value>=threshold?{index,value}:null;
}

function detectAxes(binary,width,height,crop){
  const projection=projections(binary,width,crop);
  const horizontal=bestPeak(projection.rows,Math.floor(crop.height*.55),crop.height,.28);
  const vertical=bestPeak(projection.columns,0,Math.ceil(crop.width*.45),.24);
  const xAxis=horizontal?{x:crop.x,y:crop.y+horizontal.index,width:crop.width,height:1,strength:Number(horizontal.value.toFixed(3))}:null;
  const yAxis=vertical?{x:crop.x+vertical.index,y:crop.y,width:1,height:crop.height,strength:Number(vertical.value.toFixed(3))}:null;
  let intersectionScore=0;
  if(xAxis&&yAxis)intersectionScore=binary[xAxis.y*width+yAxis.x]?1:.55;
  const axisScore=clamp(((horizontal?.value||0)*.42+(vertical?.value||0)*.42+intersectionScore*.16)*100,0,100);
  const plotArea=xAxis&&yAxis
    ? normalizeChartCrop({x:yAxis.x+2,y:crop.y+2,width:crop.x+crop.width-yAxis.x-4,height:xAxis.y-crop.y-4},width,height)
    : normalizeChartCrop({x:crop.x+crop.width*.08,y:crop.y+crop.height*.08,width:crop.width*.84,height:crop.height*.78},width,height);
  return {xAxis,yAxis,axisScore:Number(axisScore.toFixed(1)),plotArea,projection};
}

function connectedComponents(binary,width,height,crop,limit=5000){
  const visited=new Uint8Array(width*height);
  const components=[];
  const directions=[[1,0],[-1,0],[0,1],[0,-1]];
  for(let y=crop.y;y<crop.y+crop.height;y+=1){
    for(let x=crop.x;x<crop.x+crop.width;x+=1){
      const start=y*width+x;
      if(!binary[start]||visited[start])continue;
      const queue=[[x,y]];
      visited[start]=1;
      let head=0,minX=x,maxX=x,minY=y,maxY=y,area=0;
      while(head<queue.length&&area<limit){
        const [cx,cy]=queue[head++];
        area+=1;
        minX=Math.min(minX,cx);maxX=Math.max(maxX,cx);minY=Math.min(minY,cy);maxY=Math.max(maxY,cy);
        for(const [dx,dy] of directions){
          const nx=cx+dx,ny=cy+dy;
          if(nx<crop.x||nx>=crop.x+crop.width||ny<crop.y||ny>=crop.y+crop.height)continue;
          const next=ny*width+nx;
          if(visited[next]||!binary[next])continue;
          visited[next]=1;
          queue.push([nx,ny]);
        }
      }
      const box={x:minX,y:minY,width:maxX-minX+1,height:maxY-minY+1};
      if(area>=2)components.push({...box,area,fill:Number((area/Math.max(1,box.width*box.height)).toFixed(3))});
    }
  }
  return components;
}

function componentFeatures(components=[],plotArea={width:1,height:1}){
  const plotPixels=Math.max(1,plotArea.width*plotArea.height);
  const inside=components.filter(item=>item.x+item.width/2>=plotArea.x&&item.x+item.width/2<=plotArea.x+plotArea.width&&item.y+item.height/2>=plotArea.y&&item.y+item.height/2<=plotArea.y+plotArea.height);
  const bars=inside.filter(item=>item.area/plotPixels<.18&&item.fill>=.28&&item.width>=3&&item.height>=3&&(item.height/item.width>=1.35||item.width/item.height>=1.35));
  const small=inside.filter(item=>item.area/plotPixels<.008&&Math.max(item.width,item.height)<=Math.max(12,Math.min(plotArea.width,plotArea.height)*.09));
  const verticalBars=bars.filter(item=>item.height>=item.width);
  const horizontalBars=bars.filter(item=>item.width>item.height);
  const baselineValues=verticalBars.length>=horizontalBars.length?verticalBars.map(item=>item.y+item.height):horizontalBars.map(item=>item.x);
  const baselineSpread=baselineValues.length?Math.max(...baselineValues)-Math.min(...baselineValues):999;
  const alignment=baselineValues.length?1-Math.min(1,baselineSpread/Math.max(1,verticalBars.length>=horizontalBars.length?plotArea.height:plotArea.width)*5):0;
  const centersX=small.map(item=>item.x+item.width/2);
  const centersY=small.map(item=>item.y+item.height/2);
  const spreadX=centersX.length?(Math.max(...centersX)-Math.min(...centersX))/Math.max(1,plotArea.width):0;
  const spreadY=centersY.length?(Math.max(...centersY)-Math.min(...centersY))/Math.max(1,plotArea.height):0;
  return {
    componentCount:inside.length,
    barCount:bars.length,
    verticalBarCount:verticalBars.length,
    horizontalBarCount:horizontalBars.length,
    smallMarkCount:small.length,
    barAlignment:Number(alignment.toFixed(3)),
    scatterSpread:Number(Math.min(1,(spreadX+spreadY)/1.2).toFixed(3))
  };
}

function lineFeatures(binary,width,plotArea){
  const samples=[];
  for(let x=plotArea.x;x<plotArea.x+plotArea.width;x+=1){
    let sum=0,count=0;
    for(let y=plotArea.y;y<plotArea.y+plotArea.height;y+=1){if(binary[y*width+x]){sum+=y;count+=1;}}
    samples.push(count?sum/count:null);
  }
  const present=samples.filter(value=>value!==null).length;
  const coverage=present/Math.max(1,samples.length);
  let transitions=0,continuous=0,previous=null;
  for(const value of samples){
    if(value===null){previous=null;continue;}
    if(previous!==null){transitions+=1;if(Math.abs(value-previous)<=Math.max(4,plotArea.height*.12))continuous+=1;}
    previous=value;
  }
  return {coverage:Number(coverage.toFixed(3)),continuity:Number((transitions?continuous/transitions:0).toFixed(3))};
}

function radialFeatures(binary,width,crop){
  const cx=crop.x+crop.width/2,cy=crop.y+crop.height/2;
  const radius=Math.max(4,Math.min(crop.width,crop.height)*.34);
  const sectors=32;
  let occupied=0,upper=0,lower=0;
  for(let sector=0;sector<sectors;sector+=1){
    const angle=Math.PI*2*sector/sectors;
    let hit=false;
    for(let factor=.78;factor<=1.08;factor+=.06){
      const x=Math.round(cx+Math.cos(angle)*radius*factor),y=Math.round(cy+Math.sin(angle)*radius*factor);
      if(x>=crop.x&&x<crop.x+crop.width&&y>=crop.y&&y<crop.y+crop.height&&binary[y*width+x]){hit=true;break;}
    }
    if(hit){occupied+=1;if(Math.sin(angle)<0)upper+=1;else lower+=1;}
  }
  let interior=0,total=0;
  for(let y=Math.round(cy-radius*.55);y<=Math.round(cy+radius*.55);y+=2){
    for(let x=Math.round(cx-radius*.55);x<=Math.round(cx+radius*.55);x+=2){
      if((x-cx)**2+(y-cy)**2<=radius**2*.3){interior+=binary[y*width+x]||0;total+=1;}
    }
  }
  return {
    circularCoverage:Number((occupied/sectors).toFixed(3)),
    semicircleCoverage:Number((Math.max(upper,lower)/(sectors/2)).toFixed(3)),
    semicircleImbalance:Number((Math.abs(upper-lower)/Math.max(1,upper+lower)).toFixed(3)),
    interiorDensity:Number((interior/Math.max(1,total)).toFixed(3))
  };
}

function textEvidence(textItems=[],crop={},plotArea={}){
  const inside=(Array.isArray(textItems)?textItems:[]).filter(item=>{
    const x=finite(item.x)+finite(item.width)/2,y=finite(item.y)+finite(item.height)/2;
    return x>=crop.x&&x<=crop.x+crop.width&&y>=crop.y&&y<=crop.y+crop.height;
  });
  const outsidePlot=inside.filter(item=>{
    const x=finite(item.x)+finite(item.width)/2,y=finite(item.y)+finite(item.height)/2;
    return x<plotArea.x||x>plotArea.x+plotArea.width||y<plotArea.y||y>plotArea.y+plotArea.height;
  });
  const unitPattern=/(?:%|°|kt\b|kts\b|ft\b|nm\b|kg\b|lb\b|hpa\b|inhg\b|mach\b|m\/s\b|km\/h\b)/i;
  const units=[...new Set(inside.map(item=>clean(item.text||item.str)).filter(text=>unitPattern.test(text)))].slice(0,8);
  let legendArea=null;
  if(outsidePlot.length>=2){
    const x=Math.min(...outsidePlot.map(item=>finite(item.x)));
    const y=Math.min(...outsidePlot.map(item=>finite(item.y)));
    const right=Math.max(...outsidePlot.map(item=>finite(item.x)+finite(item.width)));
    const bottom=Math.max(...outsidePlot.map(item=>finite(item.y)+finite(item.height)));
    const candidate={x,y,width:right-x,height:bottom-y};
    if(candidate.width<crop.width*.65&&candidate.height<crop.height*.55)legendArea=candidate;
  }
  return {textItemCount:inside.length,legendItemCount:outsidePlot.length,legendArea,units};
}

export function classifyChartCandidate(binaryInput={},candidate={},options={}){
  const width=Math.max(1,Math.floor(finite(binaryInput.width)||1));
  const height=Math.max(1,Math.floor(finite(binaryInput.height)||1));
  const binary=binaryInput.pixels||binaryInput;
  const crop=normalizeChartCrop(candidate.crop||candidate,width,height);
  if((options.tableCrops||[]).some(table=>overlapRatio(crop,table)>.62))return null;
  const axes=detectAxes(binary,width,height,crop);
  const components=connectedComponents(binary,width,height,axes.plotArea);
  const marks=componentFeatures(components,axes.plotArea);
  const line=lineFeatures(binary,width,axes.plotArea);
  const radial=radialFeatures(binary,width,crop);
  const text=textEvidence(options.textItems||[],crop,axes.plotArea);
  const axis=axes.axisScore/100;
  const scores={
    bar:clamp((axis*.28+Math.min(1,marks.barCount/5)*.55+marks.barAlignment*.17)*100,0,100),
    line:clamp((axis*.28+line.coverage*.38+line.continuity*.34)*100-Math.min(1,marks.barCount/6)*18,0,100),
    scatter:clamp((axis*.24+Math.min(1,marks.smallMarkCount/14)*.48+marks.scatterSpread*.28)*100-line.continuity*10,0,100),
    pie:clamp((radial.circularCoverage*.64+(1-axis)*.18+Math.min(1,radial.interiorDensity/.22)*.18)*100,0,100),
    gauge:clamp((radial.semicircleCoverage*.5+radial.semicircleImbalance*.3+(1-axis)*.2)*100,0,100)
  };
  const ranked=Object.entries(scores).sort((a,b)=>b[1]-a[1]);
  const best=ranked[0]||['unknown',0];
  const proposedType=best[1]>=30?best[0]:'unknown';
  return {
    id:clean(candidate.id)||'',
    kind:'chart',
    candidateId:clean(candidate.id),
    crop,
    normalized:normalizedChartCrop(crop,width,height),
    score:Number(best[1].toFixed(1)),
    proposedType,
    finalType:proposedType,
    operatorOverride:false,
    typeScores:Object.fromEntries(Object.entries(scores).map(([key,value])=>[key,Number(value.toFixed(1))])),
    plotArea:axes.plotArea,
    xAxis:axes.xAxis,
    yAxis:axes.yAxis,
    legendArea:text.legendArea,
    units:text.units,
    features:{axisScore:axes.axisScore,...marks,...line,...radial,textItemCount:text.textItemCount,legendItemCount:text.legendItemCount},
    method:'axis-mark-radial-chart-classifier-v1',
    reviewRequired:true
  };
}

export function applyChartTypeOverride(chart={},type=''){
  const normalized=CHART_TYPES.includes(clean(type))?clean(type):chart.proposedType||'unknown';
  return {...chart,finalType:normalized,operatorOverride:normalized!==chart.proposedType};
}

export function buildChartAssistResult({charts=[],selectedTargetId='',imageWidth=1,imageHeight=1,sourceMode='visual'}={}){
  const targets=(Array.isArray(charts)?charts:[]).map((chart,index)=>({
    id:`chart-${clean(chart.candidateId)||index+1}`,
    kind:'chart',
    candidateId:clean(chart.candidateId),
    label:`${chart.finalType||chart.proposedType||'unknown'} 차트`,
    score:chart.score,
    crop:{...chart.crop},
    normalized:{...chart.normalized},
    method:chart.method,
    proposedType:chart.proposedType,
    finalType:chart.finalType,
    operatorOverride:Boolean(chart.operatorOverride),
    typeScores:{...(chart.typeScores||{})},
    plotArea:chart.plotArea?{...chart.plotArea}:null,
    xAxis:chart.xAxis?{...chart.xAxis}:null,
    yAxis:chart.yAxis?{...chart.yAxis}:null,
    legendArea:chart.legendArea?{...chart.legendArea}:null,
    units:[...(chart.units||[])],
    features:{...(chart.features||{})}
  }));
  const selectedTarget=targets.find(item=>item.id===selectedTargetId)||null;
  return {
    schemaVersion:CHART_ASSIST_SCHEMA_VERSION,
    type:'alp-pdf-chart-assist',
    generatedAt:new Date().toISOString(),
    sourceMode,
    image:{width:Math.max(1,Math.floor(finite(imageWidth)||1)),height:Math.max(1,Math.floor(finite(imageHeight)||1))},
    chartCount:charts.length,
    typeCounts:Object.fromEntries(CHART_TYPES.map(type=>[type,charts.filter(item=>(item.finalType||item.proposedType)===type).length])),
    charts,
    targets,
    selectedTarget,
    reviewRequired:true
  };
}

export function selectChartTarget(result={},targetId=''){
  return {...result,selectedTarget:(result.targets||[]).find(item=>item.id===targetId)||null};
}
