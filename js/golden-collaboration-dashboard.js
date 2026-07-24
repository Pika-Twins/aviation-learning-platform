import {calculateStudioReleaseGate,purgeExpiredStudioLocks} from './content-studio-collaboration.js';

const text=value=>String(value??'').trim();
const list=value=>Array.isArray(value)?value:[];

export function buildGoldenCollaborationDashboard({documents=[],assignments={},locks={},comments=[],reviewStore={},at=new Date().toISOString()}={}){
  const activeLocks=purgeExpiredStudioLocks(locks,at);
  const questions=[];
  const batches=list(documents).map(item=>{
    const rows=list(item.document?.questions);
    const gate=calculateStudioReleaseGate(rows,reviewStore,comments);
    const assigned=rows.filter(question=>text(assignments[question.id]?.assignee)).length;
    const locked=rows.filter(question=>activeLocks[question.id]).length;
    const unresolved=list(comments).filter(comment=>!comment.resolved&&rows.some(question=>question.id===comment.questionId)).length;
    const blockers=[];
    if(gate.reference<100)blockers.push(`Reference ${gate.reference}%`);
    if(gate.concept<100)blockers.push(`Concept ${gate.concept}%`);
    if(gate.translation<100)blockers.push(`Translation ${gate.translation}%`);
    if(gate.review<100)blockers.push(`Review ${gate.review}%`);
    if(gate.unresolvedComments)blockers.push(`미해결 댓글 ${gate.unresolvedComments}`);
    rows.forEach(question=>questions.push({
      id:text(question.id),file:item.file,assignee:text(assignments[question.id]?.assignee),dueDate:text(assignments[question.id]?.dueDate),assignmentStatus:text(assignments[question.id]?.status)||'todo',lock:activeLocks[question.id]||null,unresolvedComments:list(comments).filter(comment=>comment.questionId===question.id&&!comment.resolved).length
    }));
    return {file:item.file,batchId:text(item.document?.batch?.id)||text(item.document?.dataset?.id)||item.file,questions:rows.length,assigned,locked,unresolved,gate,blockers};
  });
  const assignees=[...new Set(questions.map(item=>item.assignee).filter(Boolean))].sort();
  const releaseReady=batches.filter(item=>item.gate.ready).length;
  return {questions,batches,assignees,summary:{assigned:questions.filter(item=>item.assignee).length,unassigned:questions.filter(item=>!item.assignee).length,locked:questions.filter(item=>item.lock).length,unresolvedComments:questions.reduce((sum,item)=>sum+item.unresolvedComments,0),releaseReady,totalBatches:batches.length}};
}

export function filterGoldenCollaborationQuestions(questions=[],{assignee='all',state='all'}={}){
  return list(questions).filter(item=>(assignee==='all'||(assignee==='unassigned'?!item.assignee:item.assignee===assignee))&&(state==='all'||(state==='locked'?Boolean(item.lock):state==='comments'?item.unresolvedComments>0:item.assignmentStatus===state)));
}
