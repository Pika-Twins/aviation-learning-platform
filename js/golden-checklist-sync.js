const list=value=>Array.isArray(value)?value:[];
const text=value=>String(value??'').trim();

export function parseChecklist(markdown=''){
  const items=[];
  for(const line of String(markdown).split(/\r?\n/)){
    const match=line.match(/^\s*-\s*\[([ xX])\]\s+(.+?)\s*$/);
    if(!match)continue;
    items.push({checked:match[1].toLowerCase()==='x',label:match[2]});
  }
  const questions=items.filter(item=>/^FAA-[A-Z0-9-]+-\d+$/.test(item.label));
  return {items,questions};
}

export function reconcileChecklist(batch={},markdown=''){
  const parsed=parseChecklist(markdown);
  const expected=new Map(list(batch.questions).map(question=>[text(question.id),Boolean(question.complete)]).filter(([id])=>id));
  const actual=new Map();
  const duplicates=[];
  for(const item of parsed.questions){
    if(actual.has(item.label))duplicates.push(item.label);
    actual.set(item.label,item.checked);
  }
  const missingIds=[...expected.keys()].filter(id=>!actual.has(id));
  const unknownIds=[...actual.keys()].filter(id=>!expected.has(id));
  const overchecked=[];
  const underchecked=[];
  for(const [id,complete] of expected){
    if(!actual.has(id))continue;
    const checked=actual.get(id);
    if(checked&&!complete)overchecked.push(id);
    if(!checked&&complete)underchecked.push(id);
  }
  return {
    valid:duplicates.length===0&&unknownIds.length===0&&overchecked.length===0,
    missingIds,unknownIds,duplicates:[...new Set(duplicates)],overchecked,underchecked,
    expectedCount:expected.size,checklistCount:actual.size
  };
}

export function renderBatchChecklist(batch={}){
  const questions=list(batch.questions);
  const tasks=list(batch.tasks);
  return [
    `# ${text(batch.batchId)||text(batch.datasetId)||'Golden Dataset Batch'} Worklist`,
    '',
    `- File: ${text(batch.file)||'-'}`,
    `- Status: ${text(batch.status)||'-'}`,
    `- Completion: ${Number(batch.completionRate)||0}%`,
    `- Remaining questions: ${Number(batch.remainingQuestions)||0}`,
    '',
    '## Next tasks',
    ...(tasks.length?tasks.map(task=>`- [ ] ${text(task.label)} (${Number(task.count)||0})`):['- [x] No remaining authoring tasks']),
    '',
    '## Question IDs',
    ...questions.map(question=>`- [${question.complete?'x':' '}] ${text(question.id)}`),
    ''
  ].join('\n');
}

export function renderGoldenWorklist(worklist={}){
  const batches=list(worklist.batches);
  return [
    '# FAA Golden Dataset Authoring Worklist',
    '',
    `- Batches: ${batches.length}`,
    `- Completed: ${Number(worklist.completedBatches)||0}`,
    `- Remaining: ${Number(worklist.remainingBatches)||0}`,
    '',
    ...batches.flatMap(batch=>[
      `## ${text(batch.batchId)||text(batch.datasetId)||text(batch.file)}`,
      '',
      `- File: ${text(batch.file)||'-'}`,
      `- Status: ${text(batch.status)||'-'}`,
      `- Completion: ${Number(batch.completionRate)||0}%`,
      ...list(batch.tasks).map(task=>`- [ ] ${text(task.label)} (${Number(task.count)||0})`),
      '',
      ...list(batch.questions).map(question=>`- [${question.complete?'x':' '}] ${text(question.id)} — ${list(question.nextTasks).join(', ')||'완료'}`),
      ''
    ])
  ].join('\n');
}
