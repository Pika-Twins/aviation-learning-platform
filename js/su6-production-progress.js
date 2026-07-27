const list=value=>Array.isArray(value)?value:[];
const text=value=>String(value??'').trim();
const percent=(value,total)=>total?Math.round(value/total*100):0;

export const SU6_SECTIONS=Object.freeze([
  {id:'LAW-AIRSPACE',label:'6.1 Airspace',start:1,end:35},
  {id:'LAW-AIRPORT-MARKINGS',label:'6.2 Airport Markings and Signs',start:36,end:56},
  {id:'LAW-AIRPORT-LIGHTING',label:'6.3 Airport Lighting',start:57,end:86},
  {id:'LAW-VASI',label:'6.4 VASI',start:87,end:91},
  {id:'LAW-PAPI',label:'6.5 PAPI',start:92,end:94},
  {id:'LAW-NOTAMS',label:'6.6 NOTAMs',start:95,end:99},
  {id:'LAW-LAHSO',label:'6.7 LAHSO',start:100,end:103},
  {id:'LAW-BIRD-STRIKES',label:'6.8 Bird Strikes',start:104,end:104}
]);

function questionNumber(question={}){const match=text(question.id).match(/SU6-(\d{3})$/);return match?Number(match[1]):Number(question.source?.originalNumber)||0;}
function translationReady(question={}){const ko=question.content?.ko||{};return Boolean(text(ko.question)&&list(ko.choices).length>=3&&list(ko.choices).every(text)&&text(ko.explanation));}
function explanationReady(question={}){return Boolean(text(question.content?.en?.explanation)&&text(question.content?.ko?.explanation));}
function mediaReady(question={}){return !list(question.media).some(item=>item.status!=='approved'&&item.status!=='ready');}
function reviewReady(question={}){return ['approved','verified'].includes(text(question.review?.status));}

export function buildSu6ProductionProgress(documents=[]){
  const questions=documents.flatMap(item=>list(item.document?.questions));
  const rows=questions.map(question=>({
    id:text(question.id),number:questionNumber(question),chapterId:text(question.chapterId),
    translation:translationReady(question),explanation:explanationReady(question),media:mediaReady(question),review:reviewReady(question)
  })).sort((a,b)=>a.number-b.number);
  const metric=key=>rows.filter(row=>row[key]).length;
  const sections=SU6_SECTIONS.map(section=>{const items=rows.filter(row=>row.number>=section.start&&row.number<=section.end);return {...section,total:section.end-section.start+1,loaded:items.length,translation:metricFor(items,'translation'),explanation:metricFor(items,'explanation'),media:metricFor(items,'media'),review:metricFor(items,'review')};});
  const total=104;
  return {total,loaded:rows.length,translation:metric('translation'),explanation:metric('explanation'),media:metric('media'),review:metric('review'),rates:{loaded:percent(rows.length,total),translation:percent(metric('translation'),total),explanation:percent(metric('explanation'),total),media:percent(metric('media'),total),review:percent(metric('review'),total)},sections,rows};
}

function metricFor(rows,key){return rows.filter(row=>row[key]).length;}
