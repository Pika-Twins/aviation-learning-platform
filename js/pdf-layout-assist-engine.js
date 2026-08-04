const finite=value=>Number.isFinite(Number(value))?Number(value):0;
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));

export const LAYOUT_ANALYSIS_MAX_DIMENSION=1000;
export const DESKEW_ANGLE_LIMIT=3;
export const DESKEW_ANGLE_STEP=.25;
export const FIGURE_CANDIDATE_LIMIT=6;

export function normalizeLayoutCrop(rect={},imageWidth=1,imageHeight=1){
  const width=Math.max(1,Math.floor(finite(imageWidth)||1));
  const height=Math.max(1,Math.floor(finite(imageHeight)||1));
  const x=clamp(Math.round(finite(rect.x)),0,width-1);
  const y=clamp(Math.round(finite(rect.y)),0,height-1);
  const right=clamp(Math.round(finite(rect.x)+finite(rect.width)),x+1,width);
  const bottom=clamp(Math.round(finite(rect.y)+finite(rect.height)),y+1,height);
  return {x,y,width:right-x,height:bottom-y};
}

export function normalizedLayoutCrop(rect={},imageWidth=1,imageHeight=1){
  const width=Math.max(1,finite(imageWidth)||1),height=Math.max(1,finite(imageHeight)||1);
  const crop=normalizeLayoutCrop(rect,width,height);
  return {
    x:Number((crop.x/width).toFixed(6)),
    y:Number((crop.y/height).toFixed(6)),
    width:Number((crop.width/width).toFixed(6)),
    height:Number((crop.height/height).toFixed(6))
  };
}

export function estimateBinaryThreshold(imageData={}){
  const data=imageData?.data||[],histogram=new Uint32Array(256);
  let count=0,total=0;
  for(let index=0;index+3<data.length;index+=4){
    if(data[index+3]<16)continue;
    const luminance=Math.round(.2126*data[index]+.7152*data[index+1]+.0722*data[index+2]);
    histogram[luminance]+=1;count+=1;total+=luminance;
  }
  if(!count)return 200;
  let backgroundWeight=0,backgroundSum=0,bestVariance=-1,best=200;
  for(let threshold=0;threshold<256;threshold+=1){
    backgroundWeight+=histogram[threshold];
    if(!backgroundWeight)continue;
    const foregroundWeight=count-backgroundWeight;
    if(!foregroundWeight)break;
    backgroundSum+=threshold*histogram[threshold];
    const backgroundMean=backgroundSum/backgroundWeight;
    const foregroundMean=(total-backgroundSum)/foregroundWeight;
    const variance=backgroundWeight*foregroundWeight*(backgroundMean-foregroundMean)**2;
    if(variance>bestVariance){bestVariance=variance;best=threshold;}
  }
  return clamp(best+12,120,235);
}

export function createBinaryMap(imageData={},options={}){
  const width=Math.max(1,Math.floor(finite(imageData.width)||1));
  const height=Math.max(1,Math.floor(finite(imageData.height)||1));
  const data=imageData.data||[];
  const threshold=Number.isFinite(Number(options.threshold))?clamp(Number(options.threshold),0,255):estimateBinaryThreshold(imageData);
  const pixels=new Uint8Array(width*height);
  let darkCount=0;
  for(let offset=0,index=0;index<pixels.length;index+=1,offset+=4){
    const alpha=data[offset+3]??255;
    const luminance=.2126*(data[offset]??255)+.7152*(data[offset+1]??255)+.0722*(data[offset+2]??255);
    const dark=alpha>16&&luminance<threshold;
    pixels[index]=dark?1:0;
    if(dark)darkCount+=1;
  }
  return {width,height,pixels,threshold,darkCount,darkRatio:darkCount/(width*height)};
}

function projectionScore(binary,width,height,angle,step=1){
  const radians=angle*Math.PI/180,sine=Math.sin(radians),cosine=Math.cos(radians);
  const centerX=(width-1)/2,centerY=(height-1)/2;
  const margin=Math.ceil(Math.abs(width*sine)+4),rows=new Uint32Array(height+margin*2);
  let dark=0;
  for(let y=0;y<height;y+=step){
    const row=y*width;
    for(let x=0;x<width;x+=step){
      if(!binary[row+x])continue;
      const projected=Math.round((x-centerX)*sine+(y-centerY)*cosine+centerY)+margin;
      if(projected>=0&&projected<rows.length){rows[projected]+=1;dark+=1;}
    }
  }
  if(!dark)return 0;
  let energy=0;
  for(const value of rows)energy+=value*value;
  return energy/dark;
}

export function estimateDeskewAngle(binaryInput={},options={}){
  const width=Math.max(1,Math.floor(finite(binaryInput.width)||1));
  const height=Math.max(1,Math.floor(finite(binaryInput.height)||1));
  const binary=binaryInput.pixels||binaryInput;
  const limit=Math.min(5,Math.max(.5,finite(options.limit)||DESKEW_ANGLE_LIMIT));
  const angleStep=Math.min(1,Math.max(.1,finite(options.step)||DESKEW_ANGLE_STEP));
  const sampleStep=Math.max(1,Math.floor(finite(options.sampleStep)||Math.ceil(Math.max(width,height)/700)));
  const results=[];
  for(let angle=-limit;angle<=limit+.0001;angle+=angleStep){
    const normalized=Number(angle.toFixed(2));
    results.push({angle:normalized,score:projectionScore(binary,width,height,normalized,sampleStep)});
  }
  results.sort((a,b)=>b.score-a.score||Math.abs(a.angle)-Math.abs(b.angle));
  const best=results[0]||{angle:0,score:0};
  const baseline=results.find(item=>Math.abs(item.angle)<angleStep/2)?.score||0;
  const second=results.find(item=>Math.abs(item.angle-best.angle)>=angleStep*1.5)||{score:0};
  const improvement=best.score?Math.max(0,(best.score-baseline)/best.score):0;
  const separation=best.score?Math.max(0,(best.score-second.score)/best.score):0;
  const confidence=clamp(Math.round((improvement*.7+separation*.3)*1000)/10,0,100);
  const angle=Math.abs(best.angle)<angleStep/2?0:best.angle;
  return {angle,confidence,score:Number(best.score.toFixed(4)),baselineScore:Number(baseline.toFixed(4)),recommended:Math.abs(angle)>=angleStep&&confidence>=3};
}

function integralBinary(binary,width,height){
  const integral=new Uint32Array((width+1)*(height+1));
  for(let y=1;y<=height;y+=1){
    let rowSum=0;
    for(let x=1;x<=width;x+=1){
      rowSum+=binary[(y-1)*width+x-1]||0;
      integral[y*(width+1)+x]=integral[(y-1)*(width+1)+x]+rowSum;
    }
  }
  return integral;
}

function rectSum(integral,width,rect){
  const stride=width+1,x1=rect.x,y1=rect.y,x2=rect.x+rect.width,y2=rect.y+rect.height;
  return integral[y2*stride+x2]-integral[y1*stride+x2]-integral[y2*stride+x1]+integral[y1*stride+x1];
}

function boxesNear(a,b,gap){
  const overlapX=Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x);
  const overlapY=Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y);
  const gapX=Math.max(0,Math.max(a.x,b.x)-Math.min(a.x+a.width,b.x+b.width));
  const gapY=Math.max(0,Math.max(a.y,b.y)-Math.min(a.y+a.height,b.y+b.height));
  return (overlapX>0&&gapY<=gap)||(overlapY>0&&gapX<=gap)||(gapX<=gap&&gapY<=gap);
}

function mergeBoxes(boxes=[],gap=8){
  const result=boxes.map(box=>({...box}));
  let changed=true;
  while(changed){
    changed=false;
    outer:for(let first=0;first<result.length;first+=1){
      for(let second=first+1;second<result.length;second+=1){
        if(!boxesNear(result[first],result[second],gap))continue;
        const a=result[first],b=result[second],x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);
        result[first]={x,y,width:Math.max(a.x+a.width,b.x+b.width)-x,height:Math.max(a.y+a.height,b.y+b.height)-y,cells:(a.cells||0)+(b.cells||0)};
        result.splice(second,1);changed=true;break outer;
      }
    }
  }
  return result;
}

function intersectionOverUnion(a,b){
  const left=Math.max(a.x,b.x),top=Math.max(a.y,b.y),right=Math.min(a.x+a.width,b.x+b.width),bottom=Math.min(a.y+a.height,b.y+b.height);
  const intersection=Math.max(0,right-left)*Math.max(0,bottom-top);
  const union=a.width*a.height+b.width*b.height-intersection;
  return union?intersection/union:0;
}

export function detectFigureCandidates(binaryInput={},options={}){
  const width=Math.max(1,Math.floor(finite(binaryInput.width)||1));
  const height=Math.max(1,Math.floor(finite(binaryInput.height)||1));
  const binary=binaryInput.pixels||binaryInput;
  const cellSize=Math.max(4,Math.floor(finite(options.cellSize)||Math.min(width,height)/90));
  const columns=Math.ceil(width/cellSize),rows=Math.ceil(height/cellSize),occupied=new Uint8Array(columns*rows);
  const threshold=Math.min(.45,Math.max(.025,finite(options.cellDarkRatio)||.07));
  for(let row=0;row<rows;row+=1){
    for(let column=0;column<columns;column+=1){
      let dark=0,total=0;
      const startX=column*cellSize,startY=row*cellSize,endX=Math.min(width,startX+cellSize),endY=Math.min(height,startY+cellSize);
      for(let y=startY;y<endY;y+=1){for(let x=startX;x<endX;x+=1){dark+=binary[y*width+x]||0;total+=1;}}
      if(total&&dark/total>=threshold)occupied[row*columns+column]=1;
    }
  }
  const expanded=new Uint8Array(occupied);
  for(let row=0;row<rows;row+=1){
    for(let column=0;column<columns;column+=1){
      if(!occupied[row*columns+column])continue;
      for(let dy=-1;dy<=1;dy+=1){for(let dx=-1;dx<=1;dx+=1){const x=column+dx,y=row+dy;if(x>=0&&x<columns&&y>=0&&y<rows)expanded[y*columns+x]=1;}}
    }
  }
  const visited=new Uint8Array(expanded.length),components=[];
  for(let index=0;index<expanded.length;index+=1){
    if(!expanded[index]||visited[index])continue;
    const queue=[index];visited[index]=1;let minX=columns,minY=rows,maxX=0,maxY=0,cells=0;
    while(queue.length){
      const current=queue.pop(),column=current%columns,row=Math.floor(current/columns);cells+=1;minX=Math.min(minX,column);maxX=Math.max(maxX,column);minY=Math.min(minY,row);maxY=Math.max(maxY,row);
      for(let dy=-1;dy<=1;dy+=1){for(let dx=-1;dx<=1;dx+=1){if(!dx&&!dy)continue;const x=column+dx,y=row+dy;if(x<0||x>=columns||y<0||y>=rows)continue;const next=y*columns+x;if(expanded[next]&&!visited[next]){visited[next]=1;queue.push(next);}}}
    }
    components.push({x:minX*cellSize,y:minY*cellSize,width:Math.min(width,(maxX+1)*cellSize)-minX*cellSize,height:Math.min(height,(maxY+1)*cellSize)-minY*cellSize,cells});
  }
  const merged=mergeBoxes(components,cellSize*2),integral=integralBinary(binary,width,height),margin=Math.max(3,Math.round(Math.min(width,height)*.008)),pageArea=width*height;
  const candidates=[];
  for(const box of merged){
    const expandedBox=normalizeLayoutCrop({x:box.x-margin,y:box.y-margin,width:box.width+margin*2,height:box.height+margin*2},width,height);
    const area=expandedBox.width*expandedBox.height,areaRatio=area/pageArea,widthRatio=expandedBox.width/width,heightRatio=expandedBox.height/height,aspect=expandedBox.width/expandedBox.height;
    if(areaRatio<.008||areaRatio>.78||widthRatio<.08||heightRatio<.055)continue;
    if(aspect>8&&heightRatio<.16)continue;
    if(aspect<.12&&widthRatio<.16)continue;
    const dark=rectSum(integral,width,expandedBox),density=dark/area,cellFill=(box.cells||1)/Math.max(1,Math.ceil(box.width/cellSize)*Math.ceil(box.height/cellSize));
    if(density<.008&&cellFill<.16)continue;
    const shape=Math.min(1,Math.min(aspect,1/aspect)*2.5),areaScore=Math.min(1,areaRatio/.22),densityScore=Math.min(1,density/.18),fillScore=Math.min(1,cellFill/.55);
    const touches=(expandedBox.x<=margin?1:0)+(expandedBox.y<=margin?1:0)+(expandedBox.x+expandedBox.width>=width-margin?1:0)+(expandedBox.y+expandedBox.height>=height-margin?1:0);
    const score=clamp((areaScore*.34+densityScore*.24+shape*.18+fillScore*.24-touches*.06)*100,0,100);
    if(score<18)continue;
    candidates.push({id:'',crop:expandedBox,normalized:normalizedLayoutCrop(expandedBox,width,height),score:Number(score.toFixed(1)),density:Number(density.toFixed(4)),areaRatio:Number(areaRatio.toFixed(4)),method:'dark-region-components-v1'});
  }
  candidates.sort((a,b)=>b.score-a.score||b.areaRatio-a.areaRatio);
  const unique=[];
  for(const candidate of candidates){
    if(unique.some(item=>intersectionOverUnion(item.crop,candidate.crop)>.72))continue;
    candidate.id=`region-${unique.length+1}`;unique.push(candidate);
    if(unique.length>=Math.max(1,Math.floor(finite(options.limit)||FIGURE_CANDIDATE_LIMIT)))break;
  }
  return unique;
}

export function rotateCanvasDimensions(width=1,height=1,angle=0){
  const radians=Math.abs(finite(angle))*Math.PI/180,cosine=Math.cos(radians),sine=Math.sin(radians);
  return {width:Math.max(1,Math.ceil(Math.abs(width*cosine)+Math.abs(height*sine))),height:Math.max(1,Math.ceil(Math.abs(width*sine)+Math.abs(height*cosine)))};
}

export function buildLayoutAssistResult({deskew={},candidates=[],selectedId='',imageWidth=1,imageHeight=1}={}){
  const selected=(Array.isArray(candidates)?candidates:[]).find(item=>item.id===selectedId)||null;
  return {
    schemaVersion:'1.0',
    type:'alp-pdf-layout-assist',
    generatedAt:new Date().toISOString(),
    image:{width:Math.max(1,Math.floor(finite(imageWidth)||1)),height:Math.max(1,Math.floor(finite(imageHeight)||1))},
    deskew:{angle:finite(deskew.angle),confidence:clamp(finite(deskew.confidence),0,100),applied:Boolean(deskew.applied),method:'projection-profile-v1'},
    candidateCount:Array.isArray(candidates)?candidates.length:0,
    selectedCandidate:selected?{id:selected.id,score:selected.score,crop:{...selected.crop},normalized:{...selected.normalized},method:selected.method}:null,
    reviewRequired:true
  };
}
