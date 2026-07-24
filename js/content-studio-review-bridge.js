import { transitionReview } from './review-workflow-engine.js';

export const EDITOR_BANK_KEY='alp-v0.3-editor-bank';
export const STUDIO_REVIEW_REQUEST_KEY='alp-content-studio-review-requests';
const text=value=>String(value??'').trim();
const list=value=>Array.isArray(value)?value:[];
const clone=value=>structuredClone(value);

export function fingerprintStudioQuestion(question={}){
  const stable={...clone(question)};
  delete stable.revision;
  return JSON.stringify(stable);
}

export function detectStudioReviewConflict(request={},question={}){
  if(!request?.baseFingerprint)return {conflict:false,reason:''};
  const current=fingerprintStudioQuestion(question);
  return current===request.baseFingerprint?{conflict:false,reason:''}:{conflict:true,reason:'검수 요청 이후 원본 문제가 변경되었습니다.'};
}

export function upsertStudioQuestionBank(bank={},question={},options={}){
  if(!text(question.id))throw new Error('Question id is required.');
  const next=clone(bank&&typeof bank==='object'?bank:{});
  const questions=list(next.questions);
  const index=questions.findIndex(item=>text(item.id)===text(question.id));
  const bridged={...clone(question),status:'draft',meta:{...(question.meta||{}),contentStudio:true,goldenFile:text(options.file),reviewRequestedAt:text(options.requestedAt)}};
  if(index>=0)questions[index]=bridged;else questions.push(bridged);
  next.questions=questions;
  return next;
}

export function enqueueStudioReview({bank={},reviewStore={},requests=[],question={},file='',note='',requestedBy='browser-user',at=new Date().toISOString()}={}){
  if(!text(question.id))throw new Error('Question id is required.');
  const request={id:`review:${text(question.id)}:${at}`,questionId:text(question.id),file:text(file),status:'requested',requestedBy:text(requestedBy)||'browser-user',note:text(note),requestedAt:at,baseFingerprint:fingerprintStudioQuestion(question),url:`review.html?question=${encodeURIComponent(text(question.id))}`};
  const nextBank=upsertStudioQuestionBank(bank,question,{file,requestedAt:at});
  const nextStore=transitionReview(reviewStore,question.id,'in-review',{reviewer:requestedBy,note,at});
  const nextRequests=list(requests).filter(item=>text(item.questionId)!==request.questionId||item.status!=='requested').concat(request).slice(-100);
  return {bank:nextBank,reviewStore:nextStore,requests:nextRequests,request};
}

export function cancelStudioReview({reviewStore={},requests=[],questionId,actor='browser-user',note='검수 요청 취소',at=new Date().toISOString()}={}){
  if(!text(questionId))throw new Error('Question id is required.');
  return {
    reviewStore:transitionReview(reviewStore,questionId,'draft',{reviewer:actor,note,at}),
    requests:list(requests).map(item=>text(item.questionId)===text(questionId)&&item.status==='requested'?{...item,status:'cancelled',cancelledAt:at,cancelledBy:text(actor)}:item)
  };
}
