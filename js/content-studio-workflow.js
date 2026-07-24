const text=value=>String(value??'').trim();
const list=value=>Array.isArray(value)?value:[];
const clone=value=>JSON.parse(JSON.stringify(value??null));

function stable(value){
  if(Array.isArray(value))return value.map(stable);
  if(value&&typeof value==='object')return Object.keys(value).sort().reduce((acc,key)=>{acc[key]=stable(value[key]);return acc;},{});
  return value;
}

function getPath(source,path){return String(path).split('.').reduce((value,key)=>value?.[key],source);}

export const STUDIO_FIELD_TARGETS={
  learningObjective:'[data-path="learningObjective"]',
  'answer.correctChoice':'[data-path="answer.correctChoice"]',
  'source.translation':'[data-path="source.translation"]',
  'content.en.question':'[data-path="content.en.question"]',
  'content.en.choices':'#enChoices input',
  'content.en.explanation':'[data-path="content.en.explanation"]',
  'content.ko.question':'[data-path="content.ko.question"]',
  'content.ko.choices':'#koChoices input',
  'content.ko.explanation':'[data-path="content.ko.explanation"]',
  'source.publisher':'[data-path="source.publisher"]',
  'source.edition':'[data-path="source.edition"]',
  'source.page':'[data-path="source.pdfPage"]',
  'source.reference':'[data-path="source.reference"]',
  'pedagogy.conceptId':'[data-path="pedagogy.conceptId"]',
  terminology:'#termSearch',
  media:'#mediaSearch'
};

export function resolveStudioFieldTarget(field=''){return STUDIO_FIELD_TARGETS[text(field)]||'';}

export function compareStudioQuestions(original={},draft={}){
  const paths=[
    'learningObjective','answer.correctChoice','source.translation','source.publisher','source.edition','source.pdfPage','source.printedPage','source.reference',
    'content.en.question','content.en.choices','content.en.explanation','content.ko.question','content.ko.choices','content.ko.explanation',
    'pedagogy.conceptId','terminology','media'
  ];
  const changes=[];
  for(const path of paths){
    const before=getPath(original,path);const after=getPath(draft,path);
    if(JSON.stringify(stable(before))!==JSON.stringify(stable(after)))changes.push({path,before:clone(before),after:clone(after)});
  }
  return {changed:changes.length>0,count:changes.length,changes};
}

export function normalizeStudioMedia(media=[]){
  return [...new Set(list(media).map(item=>typeof item==='string'?item:item?.id).map(text).filter(Boolean))];
}

export function buildStudioMediaOptions(assets=[],question={},query=''){
  const selected=new Set(normalizeStudioMedia(question.media));
  const needle=text(query).toLowerCase();
  return list(assets).map(asset=>({
    id:text(asset.id),type:text(asset.type)||'media',title:text(asset.title?.ko)||text(asset.title?.en)||text(asset.id),status:text(asset.status),selected:selected.has(text(asset.id)),recommended:list(asset.usage?.questionIds).includes(text(question.id))
  })).filter(item=>item.id&&(!needle||`${item.id} ${item.title} ${item.type}`.toLowerCase().includes(needle))).sort((a,b)=>Number(b.recommended)-Number(a.recommended)||Number(b.selected)-Number(a.selected)||a.id.localeCompare(b.id));
}
