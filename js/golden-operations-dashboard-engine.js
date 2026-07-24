const list=value=>Array.isArray(value)?value:[];
const text=value=>String(value??'').trim();
const percent=(value,total)=>total?Math.round((value/total)*100):0;

const FIELD_LABELS={
  'content.en.question':'영문 질문','content.en.choices':'영문 보기','content.en.explanation':'영문 해설',
  'content.ko.question':'한글 질문','content.ko.choices':'한글 보기','content.ko.explanation':'한글 해설',
  learningObjective:'학습목표',tags:'태그','source.reference':'출처 Reference','source.page':'원본 페이지',
  'source.translation':'번역 상태','pedagogy.conceptId':'Concept',terminology:'Terminology','review.approval':'교육 검수'
};

export function buildGoldenOperationsModel({qualityReports=[],authoringReports=[],targetQuestions=104,prefix='FAA-ATP-SU6-'}={}){
  const qualityByFile=new Map(list(qualityReports).map(item=>[text(item.file),item]));
  const authoringByFile=new Map(list(authoringReports).map(item=>[text(item.file),item]));
  const files=[...new Set([...qualityByFile.keys(),...authoringByFile.keys()])].sort();
  const questions=[];
  const batches=files.map(file=>{
    const quality=qualityByFile.get(file)||{};
    const authoring=authoringByFile.get(file)||{};
    const qualityById=new Map(list(quality.results).map(item=>[text(item.id),item]));
    const rows=list(authoring.results).map(item=>{
      const qualityRow=qualityById.get(text(item.id))||{};
      const state=item.complete?'approved':item.authored?'review':item.skeleton?'planned':'authoring';
      const row={id:text(item.id),file,state,completionRate:item.completionRate||0,missing:list(item.missing),errors:list(qualityRow.errors),warnings:list(qualityRow.warnings),reviewApproved:Boolean(item.reviewApproved)};
      questions.push(row);
      return row;
    });
    const status=rows.length&&rows.every(item=>item.state==='approved')?'approved':rows.some(item=>item.state==='review')?'review':rows.some(item=>item.state==='authoring')?'authoring':'planned';
    return {file,batchId:text(authoring.batchId)||text(quality.datasetId)||file,status,questions:rows.length,complete:rows.filter(item=>item.state==='approved').length,completionRate:percent(rows.reduce((sum,item)=>sum+item.completionRate,0),rows.length*100),errors:(quality.errors?.length||0)+(quality.summary?.questionErrors||0),warnings:quality.summary?.warnings||0};
  });
  const fieldCounts={};
  questions.forEach(question=>question.missing.forEach(field=>{fieldCounts[field]=(fieldCounts[field]||0)+1;}));
  const heatmap=Object.entries(fieldCounts).map(([field,count])=>({field,label:FIELD_LABELS[field]||field,count})).sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label));
  const uniqueIds=new Set(questions.map(item=>item.id).filter(Boolean));
  const approved=questions.filter(item=>item.state==='approved').length;
  const authored=questions.filter(item=>item.state==='review'||item.state==='approved').length;
  const errors=batches.reduce((sum,item)=>sum+item.errors,0);
  const warnings=batches.reduce((sum,item)=>sum+item.warnings,0);
  const grid=Array.from({length:targetQuestions},(_,index)=>{
    const number=index+1;
    const id=`${prefix}${String(number).padStart(3,'0')}`;
    return questions.find(item=>item.id===id)||{id,number,state:'missing',completionRate:0,missing:[]};
  });
  return {
    kpis:{target:targetQuestions,created:uniqueIds.size,remaining:Math.max(0,targetQuestions-uniqueIds.size),productionRate:percent(uniqueIds.size,targetQuestions),authored,approved,errors,warnings},
    batches,grid,heatmap,
    todayTasks:heatmap.slice(0,6),
    statusCounts:['missing','planned','authoring','review','approved'].reduce((acc,state)=>{acc[state]=grid.filter(item=>item.state===state).length;return acc;},{})
  };
}
