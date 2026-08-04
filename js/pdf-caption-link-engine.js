const finite=value=>Number.isFinite(Number(value))?Number(value):0;
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const clean=value=>String(value??'').replace(/\s+/g,' ').trim();

export const CAPTION_LINK_SCHEMA_VERSION='1.0';
export const CAPTION_OCR_CANDIDATE_LIMIT=4;
export const CAPTION_OCR_BAND_HEIGHT_RATIO=.11;

const CAPTION_PATTERNS=[
  {language:'en',label:'figure',regex:/\b(?:figure|fig(?:ure)?\.?)(?:\s+no\.?)?\s*[-:#]?\s*(\d{1,4}[A-Za-z]?)\b/i},
  {language:'ko',label:'그림',regex:/(?:그림|도표)(?:\s*번호)?\s*[-:#]?\s*(\d{1,4}[A-Za-z]?)/i},
  {language:'ko',label:'그림',regex:/(\d{1,4}[A-Za-z]?)\s*번\s*(?:그림|도표)/i}
];

export function normalizeCaptionReference(value=''){
  const match=clean(value).match(/^(\d{1,4})([A-Za-z]?)$/);
  if(!match)return null;
  const reference=`${match[1]}${match[2].toUpperCase()}`;
  return {reference,figureNumber:Number(match[1]),suffix:match[2].toUpperCase()};
}

export function extractFigureCaptionReference(text=''){
  const source=clean(text);
  for(const pattern of CAPTION_PATTERNS){
    const match=source.match(pattern.regex);
    if(!match)continue;
    const normalized=normalizeCaptionReference(match[1]);
    if(!normalized)continue;
    return {...normalized,language:pattern.language,label:pattern.label,canonical:`Figure ${normalized.reference}`,matchedText:match[0]};
  }
  return null;
}

function normalizeBox(value={},pageWidth=1,pageHeight=1){
  const width=Math.max(1,finite(pageWidth)||1),height=Math.max(1,finite(pageHeight)||1);
  const x=clamp(finite(value.x),0,width-1),y=clamp(finite(value.y),0,height-1);
  const right=clamp(x+Math.max(1,finite(value.width)||1),x+1,width),bottom=clamp(y+Math.max(1,finite(value.height)||1),y+1,height);
  return {x:Number(x.toFixed(2)),y:Number(y.toFixed(2)),width:Number((right-x).toFixed(2)),height:Number((bottom-y).toFixed(2))};
}

function unionBoxes(values=[]){
  if(!values.length)return {x:0,y:0,width:1,height:1};
  const left=Math.min(...values.map(item=>item.x)),top=Math.min(...values.map(item=>item.y));
  const right=Math.max(...values.map(item=>item.x+item.width)),bottom=Math.max(...values.map(item=>item.y+item.height));
  return {x:left,y:top,width:right-left,height:bottom-top};
}

function horizontalOverlap(a,b){return Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x));}
function horizontalOverlapRatio(a,b){return horizontalOverlap(a,b)/Math.max(1,Math.min(a.width,b.width));}
function centerDistanceRatio(a,b,pageWidth){return Math.abs((a.x+a.width/2)-(b.x+b.width/2))/Math.max(1,pageWidth);}

export function groupTextItemsIntoLines(items=[],options={}){
  const pageWidth=Math.max(1,finite(options.pageWidth)||1),pageHeight=Math.max(1,finite(options.pageHeight)||1);
  const normalized=(Array.isArray(items)?items:[]).map((item,index)=>({id:item.id||`text-${index+1}`,text:clean(item.text??item.str),...normalizeBox(item,pageWidth,pageHeight)})).filter(item=>item.text);
  normalized.sort((a,b)=>(a.y+a.height/2)-(b.y+b.height/2)||a.x-b.x);
  const lines=[];
  for(const item of normalized){
    const center=item.y+item.height/2,tolerance=Math.max(3,item.height*.65);
    let line=lines.find(candidate=>Math.abs(candidate.centerY-center)<=Math.max(tolerance,candidate.averageHeight*.65));
    if(!line){line={id:`line-${lines.length+1}`,items:[],centerY:center,averageHeight:item.height};lines.push(line);}
    line.items.push(item);line.centerY=(line.centerY*(line.items.length-1)+center)/line.items.length;line.averageHeight=(line.averageHeight*(line.items.length-1)+item.height)/line.items.length;
  }
  return lines.map((line,index)=>{
    line.items.sort((a,b)=>a.x-b.x);
    const box=normalizeBox(unionBoxes(line.items),pageWidth,pageHeight);
    const pieces=[];
    for(const item of line.items){
      const previous=line.items[line.items.indexOf(item)-1];
      if(previous&&item.x-(previous.x+previous.width)>Math.max(2,line.averageHeight*.22))pieces.push(' ');
      pieces.push(item.text);
    }
    const text=clean(pieces.join(''));
    return {id:`line-${index+1}`,text,...box,reference:extractFigureCaptionReference(text),source:'text-layer'};
  }).sort((a,b)=>a.y-b.y||a.x-b.x);
}

export function buildPageTextBlocks(lines=[],options={}){
  const pageWidth=Math.max(1,finite(options.pageWidth)||1),pageHeight=Math.max(1,finite(options.pageHeight)||1),blocks=[];
  for(const line of Array.isArray(lines)?lines:[]){
    const previous=blocks[blocks.length-1],gap=previous?line.y-(previous.y+previous.height):Infinity;
    const overlap=previous?horizontalOverlapRatio(previous,line):0;
    const compatible=previous&&gap<=Math.max(pageHeight*.025,line.height*2.4)&&overlap>=.18&&!line.reference&&!previous.reference;
    if(compatible){previous.lines.push(line);Object.assign(previous,normalizeBox(unionBoxes(previous.lines),pageWidth,pageHeight));previous.text=clean(previous.lines.map(item=>item.text).join(' '));}
    else blocks.push({id:`block-${blocks.length+1}`,type:line.reference?'caption':'body',lines:[line],text:line.text,reference:line.reference,...normalizeBox(line,pageWidth,pageHeight)});
  }
  return blocks;
}

export function extractCaptionBlocks(lines=[],options={}){
  const pageWidth=Math.max(1,finite(options.pageWidth)||1),pageHeight=Math.max(1,finite(options.pageHeight)||1),source=Array.isArray(lines)?lines:[],captions=[];
  for(let index=0;index<source.length;index+=1){
    const line=source[index];if(!line.reference)continue;
    const group=[line];
    for(let nextIndex=index+1;nextIndex<Math.min(source.length,index+3);nextIndex+=1){
      const next=source[nextIndex],previous=group[group.length-1],gap=next.y-(previous.y+previous.height);
      if(next.reference||gap>Math.max(pageHeight*.018,previous.height*1.6)||horizontalOverlapRatio(line,next)<.12)break;
      group.push(next);
    }
    const box=normalizeBox(unionBoxes(group),pageWidth,pageHeight);
    captions.push({id:`caption-${captions.length+1}`,text:clean(group.map(item=>item.text).join(' ')),reference:line.reference,lines:group.map(item=>item.id),source:line.source||'text-layer',confidence:null,...box});
  }
  return captions;
}

function relationScore(caption,candidate,pageWidth,pageHeight){
  const belowGap=caption.y-(candidate.crop.y+candidate.crop.height),aboveGap=candidate.crop.y-(caption.y+caption.height);
  let relation='overlap',gap=0,bonus=0;
  if(belowGap>=-caption.height*.45){relation='below';gap=Math.max(0,belowGap);bonus=10;}
  else if(aboveGap>=-caption.height*.45){relation='above';gap=Math.max(0,aboveGap);bonus=5;}
  const overlap=horizontalOverlapRatio(caption,candidate.crop),centerScore=1-clamp(centerDistanceRatio(caption,candidate.crop,pageWidth)/.35,0,1),maxGap=Math.max(24,pageHeight*.18),proximity=1-clamp(gap/maxGap,0,1);
  if(gap>maxGap&&overlap<.2)return null;
  const alignment=Math.max(overlap,centerScore*.7),candidateScore=clamp(finite(candidate.score)/100,0,1);
  const score=clamp(proximity*42+alignment*34+candidateScore*14+bonus,0,100);
  return {score:Number(score.toFixed(1)),relation,gap:Number(gap.toFixed(1)),overlap:Number(overlap.toFixed(3))};
}

export function linkCaptionsToCandidates(captions=[],candidates=[],options={}){
  const pageWidth=Math.max(1,finite(options.pageWidth)||1),pageHeight=Math.max(1,finite(options.pageHeight)||1),pairs=[];
  for(const caption of Array.isArray(captions)?captions:[]){
    if(caption.candidateId){pairs.push({caption,candidate:(candidates||[]).find(item=>item.id===caption.candidateId),metrics:{score:clamp(finite(caption.confidence)||70,0,100),relation:caption.relation||'band',gap:0,overlap:1}});continue;}
    for(const candidate of Array.isArray(candidates)?candidates:[]){const metrics=relationScore(caption,candidate,pageWidth,pageHeight);if(metrics)pairs.push({caption,candidate,metrics});}
  }
  pairs.sort((a,b)=>b.metrics.score-a.metrics.score);
  const usedCaptions=new Set(),usedCandidates=new Set(),links=[];
  for(const pair of pairs){
    if(!pair.candidate||usedCaptions.has(pair.caption.id)||usedCandidates.has(pair.candidate.id))continue;
    if(pair.metrics.score<22)continue;
    usedCaptions.add(pair.caption.id);usedCandidates.add(pair.candidate.id);
    links.push({id:`link-${links.length+1}`,captionId:pair.caption.id,candidateId:pair.candidate.id,reference:pair.caption.reference.reference,figureNumber:pair.caption.reference.figureNumber,suffix:pair.caption.reference.suffix,canonical:pair.caption.reference.canonical,captionText:pair.caption.text,captionSource:pair.caption.source,captionConfidence:pair.caption.confidence,score:pair.metrics.score,relation:pair.metrics.relation,gap:pair.metrics.gap,overlap:pair.metrics.overlap,captionCrop:{x:pair.caption.x,y:pair.caption.y,width:pair.caption.width,height:pair.caption.height}});
  }
  return links;
}

export function createCaptionOcrBands(candidates=[],pageWidth=1,pageHeight=1,options={}){
  const width=Math.max(1,finite(pageWidth)||1),height=Math.max(1,finite(pageHeight)||1),limit=Math.max(1,Math.floor(finite(options.limit)||CAPTION_OCR_CANDIDATE_LIMIT));
  const bandHeight=Math.max(36,Math.round(height*(finite(options.bandHeightRatio)||CAPTION_OCR_BAND_HEIGHT_RATIO))),bands=[];
  for(const candidate of (Array.isArray(candidates)?candidates:[]).slice(0,limit)){
    const margin=Math.max(8,Math.round(candidate.crop.width*.04)),x=Math.max(0,candidate.crop.x-margin),bandWidth=Math.min(width-x,candidate.crop.width+margin*2);
    const belowY=candidate.crop.y+candidate.crop.height;
    if(belowY<height-10)bands.push({id:`${candidate.id}-below`,candidateId:candidate.id,relation:'below',crop:normalizeBox({x,y:belowY,width:bandWidth,height:Math.min(bandHeight,height-belowY)},width,height)});
    const aboveY=Math.max(0,candidate.crop.y-bandHeight);
    if(candidate.crop.y>10)bands.push({id:`${candidate.id}-above`,candidateId:candidate.id,relation:'above',crop:normalizeBox({x,y:aboveY,width:bandWidth,height:candidate.crop.y-aboveY},width,height)});
  }
  return bands;
}

export function createCaptionFromOcrBand(band={},text='',confidence=null){
  const reference=extractFigureCaptionReference(text);if(!reference)return null;
  return {id:`caption-ocr-${clean(band.id)||Date.now()}`,text:clean(text),reference,source:'ocr-band',confidence:Number.isFinite(Number(confidence))?Number(confidence):null,candidateId:clean(band.candidateId),relation:clean(band.relation)||'band',...band.crop};
}

export function buildCaptionAssistResult({textItems=[],candidates=[],ocrCaptions=[],selectedLinkId='',pageWidth=1,pageHeight=1}={}){
  const lines=groupTextItemsIntoLines(textItems,{pageWidth,pageHeight}),blocks=buildPageTextBlocks(lines,{pageWidth,pageHeight});
  const textCaptions=extractCaptionBlocks(lines,{pageWidth,pageHeight}),captions=[...textCaptions,...(Array.isArray(ocrCaptions)?ocrCaptions:[])];
  const links=linkCaptionsToCandidates(captions,candidates,{pageWidth,pageHeight}),selected=links.find(item=>item.id===selectedLinkId)||null;
  const sourceMode=textCaptions.length&&ocrCaptions.length?'hybrid':ocrCaptions.length?'ocr-band':textCaptions.length?'text-layer':'none';
  return {schemaVersion:CAPTION_LINK_SCHEMA_VERSION,type:'alp-pdf-caption-link-assist',generatedAt:new Date().toISOString(),sourceMode,pageLayout:{lineCount:lines.length,blockCount:blocks.length,bodyBlockCount:blocks.filter(item=>item.type==='body').length,captionBlockCount:textCaptions.length},captionCount:captions.length,linkCount:links.length,captions,links,selectedLink:selected,reviewRequired:true};
}

export function selectCaptionLink(result={},linkId=''){
  const links=Array.isArray(result.links)?result.links:[],selected=links.find(item=>item.id===linkId)||null;
  return {...result,selectedLink:selected};
}
