import test from 'node:test';
import assert from 'node:assert/strict';
import {ACCESSIBILITY_REVIEW_REASON,assessAccessibilityAsset,buildAccessibilityReviewReport,filterAccessibilityAssets,reopenAccessibilityReview,summarizeAccessibilityAssets,updateAccessibilityAsset,upsertAccessibilityRegistry} from '../js/figure-accessibility-review-engine.js';

function asset(overrides={}){
  return {
    id:'figure-1',type:'figure',title:{en:'Figure 1',ko:'그림 1'},
    delivery:{path:'assets/figures/figure-1.png',alt:{en:'Figure 1.',ko:'그림 1.'}},
    source:{publisher:'Source',edition:'2026',figure:1,textDraft:{confidence:75,suggestions:{titleEn:'Figure 1',titleKo:'그림 1',altEn:'Figure 1.',altKo:'그림 1.'},method:'evidence-template-draft-v1',evidence:{kind:'figure',sourcePage:1}}},
    usage:{questionIds:['Q-1'],conceptIds:['C-1']},review:{required:true,reasons:['Copyright and permitted-use review required','Automatic Figure title and alt-text draft verification required']},
    ...overrides
  };
}

test('classifies incomplete, suggested, edited, and reviewed assets',()=>{
  assert.equal(assessAccessibilityAsset(asset()).status,'suggested');
  assert.equal(assessAccessibilityAsset(asset({delivery:{path:'x.png',alt:{en:'',ko:'그림 1.'}}})).status,'incomplete');
  assert.equal(assessAccessibilityAsset(asset({title:{en:'Operator title',ko:'그림 1'}})).status,'edited');
  const reviewed=updateAccessibilityAsset(asset(),{titleEn:'Figure 1',titleKo:'그림 1',altEn:'Figure 1.',altKo:'그림 1.'},{reviewed:true,reviewer:'operator',now:'2026-08-05T00:00:00.000Z'});
  const assessed=assessAccessibilityAsset(reviewed);
  assert.equal(assessed.status,'reviewed');
  assert.equal(assessed.reviewer,'operator');
  assert.equal(assessed.reviewedAt,'2026-08-05T00:00:00.000Z');
});

test('review completion requires all four text fields',()=>{
  assert.throws(()=>updateAccessibilityAsset(asset(),{titleEn:'Figure 1',titleKo:'그림 1',altEn:'',altKo:'그림 1.'},{reviewed:true}),/모두 입력/);
});

test('accessibility review preserves unrelated review reasons',()=>{
  const reviewed=updateAccessibilityAsset(asset(),{titleEn:'Figure 1',titleKo:'그림 1',altEn:'Figure 1.',altKo:'그림 1.'},{reviewed:true,now:'2026-08-05T00:00:00.000Z'});
  assert.ok(reviewed.review.reasons.includes('Copyright and permitted-use review required'));
  assert.ok(!reviewed.review.reasons.includes(ACCESSIBILITY_REVIEW_REASON));
  assert.ok(!reviewed.review.reasons.includes('Automatic Figure title and alt-text draft verification required'));
  assert.equal(reviewed.review.required,true);
});

test('editing reviewed text invalidates the saved content fingerprint',()=>{
  const reviewed=updateAccessibilityAsset(asset(),{titleEn:'Figure 1',titleKo:'그림 1',altEn:'Figure 1.',altKo:'그림 1.'},{reviewed:true});
  const changed={...reviewed,title:{...reviewed.title,en:'Changed title'}};
  assert.equal(assessAccessibilityAsset(changed).status,'edited');
  const reopened=reopenAccessibilityReview(reviewed,{now:'2026-08-05T01:00:00.000Z'});
  assert.notEqual(assessAccessibilityAsset(reopened).status,'reviewed');
  assert.ok(reopened.review.reasons.includes(ACCESSIBILITY_REVIEW_REASON));
});

test('filters queue and summarizes accessibility states',()=>{
  const reviewed=updateAccessibilityAsset(asset(),{titleEn:'Figure 1',titleKo:'그림 1',altEn:'Figure 1.',altKo:'그림 1.'},{reviewed:true});
  const incomplete=asset({id:'table-2',type:'table',title:{en:'Table 2',ko:''},delivery:{path:'table.png',alt:{en:'',ko:''}}});
  const rows=filterAccessibilityAssets([reviewed,incomplete],{status:'incomplete',type:'table'});
  assert.deepEqual(rows.map(item=>item.id),['table-2']);
  const summary=summarizeAccessibilityAssets([reviewed,incomplete]);
  assert.equal(summary.total,2);
  assert.equal(summary.reviewed,1);
  assert.equal(summary.incomplete,1);
});

test('upserts editor registry and builds auditable report',()=>{
  const reviewed=updateAccessibilityAsset(asset(),{titleEn:'Figure 1',titleKo:'그림 1',altEn:'Figure 1.',altKo:'그림 1.'},{reviewed:true,reviewer:'operator'});
  const registry=upsertAccessibilityRegistry({assets:[asset({id:'other'})]},reviewed,{now:'2026-08-05T00:00:00.000Z'});
  assert.equal(registry.assets.length,2);
  assert.equal(registry.assets.find(item=>item.id==='figure-1').source.accessibilityReview.status,'reviewed');
  const report=buildAccessibilityReviewReport(registry.assets,{generatedAt:'2026-08-05T00:00:00.000Z'});
  assert.equal(report.type,'alp-figure-accessibility-review-report');
  assert.equal(report.assets.find(item=>item.id==='figure-1').reviewer,'operator');
});
