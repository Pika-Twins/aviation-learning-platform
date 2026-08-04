const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
const finite=value=>Number.isFinite(Number(value))?Number(value):0;
const clone=value=>JSON.parse(JSON.stringify(value??{}));

export const FIGURE_TEXT_DRAFT_SCHEMA_VERSION='1.0';
export const FIGURE_TEXT_DRAFT_METHOD='evidence-template-draft-v1';
export const FIGURE_TEXT_FIELDS=['titleEn','titleKo','altEn','altKo'];

const CHART_LABELS={
  bar:{en:'Bar chart',ko:'막대 차트'},
  line:{en:'Line chart',ko:'선 차트'},
  scatter:{en:'Scatter chart',ko:'산점도'},
  pie:{en:'Pie chart',ko:'원형 차트'},
  gauge:{en:'Gauge chart',ko:'계기형 차트'},
  unknown:{en:'Chart',ko:'차트'}
};

function hasKorean(value=''){return /[가-힣]/.test(clean(value));}
function hasLatin(value=''){return /[A-Za-z]/.test(clean(value));}
function bounded(value='',limit=220){const text=clean(value);return text.length>limit?`${text.slice(0,limit-1).trim()}…`:text;}
function sentence(value=''){const text=bounded(value,260).replace(/[.;:,-]+$/,'').trim();return text?`${text}.`:'';}
function unique(values=[]){return [...new Set(values.map(clean).filter(Boolean))];}
function figureReference(number=0,suffix=''){
  const value=Math.max(0,Math.floor(finite(number)));
  return value?`${value}${clean(suffix)}`:'';
}
function stripCaptionPrefix(value=''){
  return clean(value)
    .replace(/^\s*(?:figure|fig\.?|그림|도표|표)\s*\d+[A-Za-z가-힣]?\s*[:.\-–—]?\s*/i,'')
    .replace(/^\s*\(?[A-Za-z가-힣]\)\s*[:.\-–—]?\s*/,'')
    .trim();
}
function captionText(input={}){
  const link=input.caption||input.layoutAssist?.captionLink?.selectedLink||{};
  return bounded(link.captionText||link.text||'',240);
}
function structureTarget(input={}){return input.structure||input.layoutAssist?.structureAssist?.selectedTarget||{};}
function chartTarget(input={}){return input.chart||input.layoutAssist?.chartAssist?.selectedTarget||{};}
function inferredKind(input={}){
  const explicit=clean(input.kind||input.type||input.assetType).toLowerCase();
  if(explicit==='chart'||chartTarget(input).kind==='chart')return 'chart';
  const structure=structureTarget(input),kind=clean(structure.kind).toLowerCase();
  if(['table','panel-group','panel'].includes(kind))return kind;
  if(['table','panel-group','panel','figure'].includes(explicit))return explicit;
  return 'figure';
}
function sourcePage(input={}){return Math.max(1,Math.floor(finite(input.sourcePage||input.pageNumber)||1));}
function resolvedFigureNumber(input={}){
  const link=input.caption||input.layoutAssist?.captionLink?.selectedLink||{};
  return Math.max(0,Math.floor(finite(input.figureNumber||link.figureNumber)));
}
function resolvedSuffix(input={}){
  const link=input.caption||input.layoutAssist?.captionLink?.selectedLink||{};
  return clean(input.figureSuffix||link.suffix);
}
function genericTitles(kind,input={}){
  const page=sourcePage(input),reference=figureReference(resolvedFigureNumber(input),resolvedSuffix(input)),structure=structureTarget(input),chart=chartTarget(input),panelLabel=clean(input.panelLabel||structure.panelLabel),chartType=clean(chart.finalType||chart.proposedType||input.chartType)||'unknown',chartLabel=CHART_LABELS[chartType]||CHART_LABELS.unknown;
  if(kind==='chart')return reference?{en:`Figure ${reference} ${chartLabel.en.toLowerCase()}`,ko:`그림 ${reference} ${chartLabel.ko}`}:{en:`${chartLabel.en} from PDF page ${page}`,ko:`PDF ${page}페이지 ${chartLabel.ko}`};
  if(kind==='table')return reference?{en:`Table for Figure ${reference}`,ko:`그림 ${reference} 표`}:{en:`Table from PDF page ${page}`,ko:`PDF ${page}페이지 표`};
  if(kind==='panel-group')return reference?{en:`Figure ${reference} multi-panel view`,ko:`그림 ${reference} 다중 패널`}:{en:`Multi-panel Figure from PDF page ${page}`,ko:`PDF ${page}페이지 다중 패널 Figure`};
  if(kind==='panel')return reference?{en:`Figure ${reference} panel ${panelLabel||'detail'}`,ko:`그림 ${reference} 패널 ${panelLabel||'상세'}`}:{en:`Figure panel ${panelLabel||'detail'} from PDF page ${page}`,ko:`PDF ${page}페이지 Figure 패널 ${panelLabel||'상세'}`};
  return reference?{en:`Figure ${reference}`,ko:`그림 ${reference}`}:{en:`Figure from PDF page ${page}`,ko:`PDF ${page}페이지 Figure`};
}
function captionTitles(caption='',fallback={}){
  const stripped=stripCaptionPrefix(caption),usable=stripped.length>=4;
  return {
    en:usable&&hasLatin(stripped)?bounded(stripped,120):fallback.en,
    ko:usable&&hasKorean(stripped)?bounded(stripped,120):fallback.ko
  };
}
function chartAlt(input={},language='en'){
  const chart=chartTarget(input),reference=figureReference(resolvedFigureNumber(input),resolvedSuffix(input)),page=sourcePage(input),type=clean(chart.finalType||chart.proposedType||input.chartType)||'unknown',label=CHART_LABELS[type]||CHART_LABELS.unknown,units=unique(chart.units||input.units||[]).slice(0,6),hasX=Boolean(chart.xAxis),hasY=Boolean(chart.yAxis),caption=captionText(input),captionPart=caption?(language==='ko'?` 캡션: ${sentence(caption)}`:` Caption: ${sentence(caption)}`):'',axisPart=hasX&&hasY?(language==='ko'?' 가로축과 세로축이 표시되어 있습니다.':' Horizontal and vertical axes are shown.'):hasX||hasY?(language==='ko'?' 하나의 축이 감지되었습니다.':' One chart axis was detected.'):'',unitPart=units.length?(language==='ko'?` 표시 단위: ${units.join(', ')}.`:` Displayed units: ${units.join(', ')}.`):'';
  if(language==='ko')return bounded(`${reference?`그림 ${reference}의 `:`PDF ${page}페이지의 `}${label.ko}.${axisPart}${unitPart}${captionPart}`,360);
  return bounded(`${reference?`${label.en} for Figure ${reference}.`:`${label.en} from PDF page ${page}.`}${axisPart}${unitPart}${captionPart}`,360);
}
function structureAlt(kind,input={},language='en'){
  const structure=structureTarget(input),reference=figureReference(resolvedFigureNumber(input),resolvedSuffix(input)),page=sourcePage(input),caption=captionText(input),captionPart=caption?(language==='ko'?` 캡션: ${sentence(caption)}`:` Caption: ${sentence(caption)}`):'';
  if(kind==='table'){
    const rows=Math.max(0,Math.floor(finite(structure.rows||input.rows))),columns=Math.max(0,Math.floor(finite(structure.columns||input.columns))),estimate=rows&&columns?(language==='ko'?` 추정 ${rows}행 ${columns}열입니다.`:` It has an estimated ${rows} rows and ${columns} columns.`):'';
    return bounded(language==='ko'?`${reference?`그림 ${reference}과 연결된 표.`:`PDF ${page}페이지의 표.`}${estimate}${captionPart}`:`${reference?`Table linked to Figure ${reference}.`:`Table from PDF page ${page}.`}${estimate}${captionPart}`,360);
  }
  if(kind==='panel-group'){
    const count=Math.max(0,Math.floor(finite(structure.panelCount||input.panelCount))),countText=count?(language==='ko'?` ${count}개 패널로 구성되어 있습니다.`:` It contains ${count} panels.`):'';
    return bounded(language==='ko'?`${reference?`그림 ${reference}의 다중 패널 구성.`:`PDF ${page}페이지의 다중 패널 Figure.`}${countText}${captionPart}`:`${reference?`Multi-panel Figure ${reference}.`:`Multi-panel Figure from PDF page ${page}.`}${countText}${captionPart}`,360);
  }
  if(kind==='panel'){
    const label=clean(structure.panelLabel||input.panelLabel)||`${Math.max(1,finite(structure.row||input.row)||1)}-${Math.max(1,finite(structure.column||input.column)||1)}`;
    return bounded(language==='ko'?`${reference?`그림 ${reference}`:`PDF ${page}페이지 Figure`}의 패널 ${label}.${captionPart}`:`Panel ${label} of ${reference?`Figure ${reference}`:`the Figure on PDF page ${page}`}.${captionPart}`,360);
  }
  return '';
}
function figureAlt(input={},language='en'){
  const reference=figureReference(resolvedFigureNumber(input),resolvedSuffix(input)),page=sourcePage(input),caption=captionText(input);
  if(language==='ko')return bounded(`${reference?`그림 ${reference}.`:`PDF ${page}페이지 Figure.`}${caption?` 캡션: ${sentence(caption)}`:''}`,360);
  return bounded(`${reference?`Figure ${reference}.`:`Figure from PDF page ${page}.`}${caption?` Caption: ${sentence(caption)}`:''}`,360);
}
function confidence(input={},kind='figure'){
  let score=30;const caption=captionText(input),structure=structureTarget(input),chart=chartTarget(input);
  if(caption)score+=30;if(resolvedFigureNumber(input))score+=10;
  if(kind==='chart'&&clean(chart.finalType||chart.proposedType)){score+=15;if((chart.units||[]).length)score+=5;if(chart.xAxis||chart.yAxis)score+=5;}
  if(kind==='table'&&finite(structure.rows)&&finite(structure.columns))score+=15;
  if(kind==='panel-group'&&finite(structure.panelCount))score+=15;
  if(kind==='panel'&&clean(structure.panelLabel||input.panelLabel))score+=15;
  return Math.min(95,score);
}

export function buildFigureTextDraft(input={}){
  const kind=inferredKind(input),caption=captionText(input),fallback=genericTitles(kind,input),titles=captionTitles(caption,fallback),structure=structureTarget(input),chart=chartTarget(input),suggestions={titleEn:titles.en,titleKo:titles.ko,altEn:'',altKo:''};
  if(kind==='chart'){suggestions.altEn=chartAlt(input,'en');suggestions.altKo=chartAlt(input,'ko');}
  else if(['table','panel-group','panel'].includes(kind)){suggestions.altEn=structureAlt(kind,input,'en');suggestions.altKo=structureAlt(kind,input,'ko');}
  else {suggestions.altEn=figureAlt(input,'en');suggestions.altKo=figureAlt(input,'ko');}
  const evidence={caption:caption||'',figureNumber:resolvedFigureNumber(input)||null,figureSuffix:resolvedSuffix(input),sourcePage:sourcePage(input),kind,structure:clone(structure),chart:clone(chart)};
  return {schemaVersion:FIGURE_TEXT_DRAFT_SCHEMA_VERSION,type:'alp-figure-text-draft',generatedAt:new Date().toISOString(),method:FIGURE_TEXT_DRAFT_METHOD,kind,confidence:confidence(input,kind),suggestions,evidence,reviewRequired:true};
}

export function assessFigureTextDraft(draft={},values={},options={}){
  const suggestions=draft.suggestions||{},reviewed=Boolean(options.reviewed),fieldStates={};
  for(const field of FIGURE_TEXT_FIELDS){const value=clean(values[field]),suggestion=clean(suggestions[field]);fieldStates[field]=!value?'missing':value===suggestion?'suggested':'edited';if(reviewed&&value)fieldStates[field]='reviewed';}
  const states=Object.values(fieldStates),complete=!states.includes('missing'),status=reviewed&&complete?'reviewed':states.includes('edited')?'edited':complete?'suggested':'incomplete';
  return {...draft,current:Object.fromEntries(FIGURE_TEXT_FIELDS.map(field=>[field,clean(values[field])])),fieldStates,status,operatorEditedFields:FIGURE_TEXT_FIELDS.filter(field=>clean(values[field])&&clean(values[field])!==clean(suggestions[field])),reviewed:status==='reviewed',reviewedAt:status==='reviewed'?(options.reviewedAt||new Date().toISOString()):null,reviewRequired:status!=='reviewed'};
}

export function applyFigureTextDraft(values={},draft={},options={}){
  const mode=clean(options.mode)||'replace',suggestions=draft.suggestions||{},next={...values};
  for(const field of FIGURE_TEXT_FIELDS){if(mode==='empty'&&clean(next[field]))continue;next[field]=clean(suggestions[field]);}
  return next;
}

export function buildFigureTextDraftEvidence(input={},values={},options={}){
  return assessFigureTextDraft(buildFigureTextDraft(input),values,options);
}
