import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFlashcardSummary,createFlashcardSession,finalizeFlashcardSession,flashcardPriority,rateFlashcardSession,revealFlashcardSession,saveFlashcardResume,selectFlashcardQuestions} from '../js/flashcard-engine.js';

const now=Date.parse('2026-08-05T00:00:00Z');
const bank={dataset:{id:'test-bank'},questions:[
  {id:'q1',status:'active',type:'single-choice',subjectId:'MET',chapterId:'MET-A',difficulty:2},
  {id:'q2',status:'active',type:'single-choice',subjectId:'MET',chapterId:'MET-B',difficulty:1},
  {id:'q3',status:'active',type:'single-choice',subjectId:'NAV',chapterId:'NAV-A',difficulty:3},
  {id:'q4',status:'draft',type:'single-choice',subjectId:'MET',chapterId:'MET-A',difficulty:5}
]};

const state={
  answers:{q1:{correct:false,answeredAt:'2026-08-04T00:00:00Z'},q3:{correct:true,answeredAt:'2026-08-01T00:00:00Z'}},
  wrong:['q1'],favorites:['q3'],flags:[],resume:{},sessions:[{type:'flashcards',ratings:{q2:'again',q3:'known'}}]
};

test('priority selection favors wrong and again-rated cards',()=>{
  const rows=selectFlashcardQuestions({bank,state,options:{mode:'priority',count:3},now});
  assert.deepEqual(rows.map(row=>row.id),['q2','q1','q3']);
  assert.ok(flashcardPriority(bank.questions[1],state,now)>flashcardPriority(bank.questions[0],state,now));
  assert.ok(flashcardPriority(bank.questions[0],state,now)>flashcardPriority(bank.questions[2],state,now));
});

test('filters cards by taxonomy and learning mode',()=>{
  assert.deepEqual(selectFlashcardQuestions({bank,state,options:{subjectId:'MET',chapterId:'MET-A',mode:'all',count:20},now,seed:'fixed'}).map(row=>row.id),['q1']);
  assert.deepEqual(selectFlashcardQuestions({bank,state,options:{mode:'wrong',count:20},now}).map(row=>row.id),['q1']);
  assert.deepEqual(selectFlashcardQuestions({bank,state,options:{mode:'favorite',count:20},now}).map(row=>row.id),['q3']);
  assert.deepEqual(selectFlashcardQuestions({bank,state,options:{mode:'unseen',count:20},now}).map(row=>row.id),['q2']);
});

test('saves an in-progress flashcard session inside the existing resume object',()=>{
  const session=createFlashcardSession({bank,state,options:{mode:'all',count:2},now,seed:'fixed'});
  const revealed=revealFlashcardSession(session,now+1000);
  const rated=rateFlashcardSession(revealed,'hard',now+2000);
  const nextState=saveFlashcardResume(state,rated);
  assert.equal(nextState.resume.flashcards.index,1);
  assert.equal(nextState.resume.flashcards.ratings[session.questionIds[0]],'hard');
  assert.deepEqual(nextState.answers,state.answers);
});

test('finalizes summary and session history without changing answer accuracy',()=>{
  let session=createFlashcardSession({bank,state,options:{mode:'all',count:2},now,seed:'fixed'});
  session=rateFlashcardSession(revealFlashcardSession(session,now+1000),'known',now+2000);
  session=rateFlashcardSession(revealFlashcardSession(session,now+3000),'again',now+4000);
  const summary=buildFlashcardSummary(session);
  assert.deepEqual(summary,{total:2,rated:2,known:1,hard:0,again:1,complete:true});
  const result=finalizeFlashcardSession({...state,resume:{flashcards:session}},session,now+5000);
  assert.equal(result.state.resume.flashcards,undefined);
  assert.equal(result.record.type,'flashcards');
  assert.equal(result.record.ratings[session.questionIds[1]],'again');
  assert.deepEqual(result.state.answers,state.answers);
});
