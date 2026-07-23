const list=value=>Array.isArray(value)?value:[];
const text=value=>String(value??'').trim();
const percent=(value,total)=>total?Math.round((value/total)*100):0;

export function buildGoldenProgress(reports=[],{targetQuestions=104}={}){
  const files=list(reports);
  const questions=files.reduce((sum,item)=>sum+(item.summary?.questions||0),0);
  const bilingual=files.reduce((sum,item)=>sum+(item.summary?.bilingual||0),0);
  const errors=files.reduce((sum,item)=>sum+(item.errors?.length||0)+(item.summary?.questionErrors||0),0);
  const warnings=files.reduce((sum,item)=>sum+(item.summary?.warnings||0),0);
  const pendingMedia=files.reduce((sum,item)=>sum+(item.summary?.pendingMedia||0),0);
  const approved=files.reduce((sum,item)=>sum+list(item.results).filter(result=>result.reviewApproved).length,0);
  return {
    targetQuestions,
    files:files.length,
    questions,
    remaining:Math.max(0,targetQuestions-questions),
    productionRate:percent(questions,targetQuestions),
    bilingual,
    bilingualRate:percent(bilingual,questions),
    approved,
    approvalRate:percent(approved,questions),
    errors,
    warnings,
    pendingMedia,
    ready:questions>=targetQuestions&&errors===0&&warnings===0,
    priorities:[
      errors?{severity:'error',count:errors,label:'차단 오류 수정'}:null,
      pendingMedia?{severity:'warning',count:pendingMedia,label:'Figure·Media 추출'}:null,
      warnings?{severity:'warning',count:warnings,label:'품질 경고 정리'}:null,
      bilingual<questions?{severity:'warning',count:questions-bilingual,label:'양언어 완성'}:null,
      approved<questions?{severity:'warning',count:questions-approved,label:'교육 검수 승인'}:null,
      questions<targetQuestions?{severity:'info',count:targetQuestions-questions,label:'문제 추가 제작'}:null
    ].filter(Boolean)
  };
}

export function buildGoldenFileProgress(report={}){
  const questions=report.summary?.questions||0;
  const validQuestions=list(report.results).filter(item=>item.valid).length;
  return {
    file:text(report.file),
    datasetId:text(report.datasetId),
    status:text(report.status),
    questions,
    validQuestions,
    completionRate:percent(validQuestions,questions),
    bilingual:report.summary?.bilingual||0,
    errors:(report.errors?.length||0)+(report.summary?.questionErrors||0),
    warnings:report.summary?.warnings||0,
    pendingMedia:report.summary?.pendingMedia||0
  };
}
