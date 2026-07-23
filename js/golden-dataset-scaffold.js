const text=value=>String(value??'').trim();
const list=value=>Array.isArray(value)?value:[];

export function createQuestionSkeleton(id,{subjectId='LAW',chapterId='LAW-AIRSPACE',bank='FAA-ATP',authority='GLEIM-2020'}={}){
  const number=text(id).match(/(\d+)$/)?.[1]||'';
  return {
    id,
    bank,
    authority,
    subjectId,
    chapterId,
    learningObjective:number?`FAA-ATP.SU6.${number}`:'',
    difficulty:3,
    type:'single-choice',
    status:'draft',
    content:{
      en:{question:'',choices:['','',''],explanation:''},
      ko:{question:'',choices:['','',''],explanation:''}
    },
    answer:{correctChoice:0},
    tags:['airspace'],
    terminology:[],
    pedagogy:{conceptId:'FAA-AIRSPACE-CLASSIFICATION',reviewState:'draft',easyExplanation:{en:'',ko:''},wrongChoiceExplanations:{en:[],ko:[]},relatedQuestions:[]},
    media:[],
    source:{type:'pdf-import',publisher:'Gleim Publications',edition:'ATP 2020',pdfPage:null,printedPage:null,originalNumber:number?String(Number(number)):'',reference:'',language:'en',translation:'not-started'},
    review:{required:true,status:'draft',reasons:['Content authoring required','Aviation instructor review required']},
    revision:{version:1,updatedAt:new Date().toISOString().slice(0,10)}
  };
}

export function createGoldenBatchDocument(batch,{datasetTitle='GLEIM ATP SU6 Airspace Golden Review',subjectId='LAW',chapterId='LAW-AIRSPACE'}={}){
  if(!batch?.id)throw new Error('Batch id is required.');
  const questionIds=list(batch.questionIds).filter(Boolean);
  return {
    schemaVersion:'1.0.0',
    dataset:{
      id:text(batch.id).toLowerCase(),
      title:{en:`${datasetTitle} ${text(batch.id)}`,ko:`GLEIM ATP SU6 공역 골든 검수 ${text(batch.id)}`},
      updatedAt:new Date().toISOString().slice(0,10),
      status:'draft',
      batchId:text(batch.id),
      targetRange:list(batch.ranges).join(', ')
    },
    questions:questionIds.map(id=>createQuestionSkeleton(id,{subjectId,chapterId}))
  };
}

export function createBatchChecklist(batch={}){
  const ids=list(batch.questionIds);
  return [
    `# ${text(batch.id)||'Golden Dataset Batch'} Checklist`,
    '',
    `- Range: ${list(batch.ranges).join(', ')||'-'}`,
    `- Target questions: ${ids.length}`,
    `- Suggested file: ${text(batch.suggestedFile)||'-'}`,
    '',
    '## Content',
    '- [ ] English question, choices, and explanation completed',
    '- [ ] Korean question, choices, and explanation completed',
    '- [ ] Correct answer index verified',
    '- [ ] Learning objective and tags verified',
    '',
    '## Source and media',
    '- [ ] Publisher, edition, page, and reference recorded',
    '- [ ] Figure or media assets extracted or explicitly marked pending',
    '- [ ] Terminology and concept links added',
    '',
    '## Review and release',
    '- [ ] Aviation instructor review completed',
    '- [ ] `npm run validate:golden` passes',
    '- [ ] `npm run report:golden` shows no duplicate or invalid IDs',
    '- [ ] Import → Review → Approve → Publish rehearsal completed',
    '',
    '## Question IDs',
    ...ids.map(id=>`- [ ] ${id}`),
    ''
  ].join('\n');
}
