import test from 'node:test';
import assert from 'node:assert/strict';
import {updateAccessibilityAsset} from '../js/figure-accessibility-review-engine.js';
import {applyAccessibilityPackage,assetFingerprint,buildAccessibilityApprovalPackage,fingerprintValue,previewAccessibilityPackage,registryFingerprint,validateAccessibilityPackage} from '../js/figure-accessibility-package-engine.js';

function baseAsset(id='figure-1'){
  return {id,type:'figure',title:{en:'Old title',ko:'기존 제목'},source:{publisher:'ALP',edition:'Test',figure:1,textDraft:{confidence:80,suggestions:{titleEn:'Draft title',titleKo:'초안 제목',altEn:'Draft alt.',altKo:'초안 설명.'}}},delivery:{path:`assets/figures/${id}.png`,alt:{en:'Old alt.',ko:'기존 설명.'}},review:{required:true,reasons:['Automatic Figure title and alt-text draft verification required','Copyright review required']}};
}
function reviewedAsset(asset=baseAsset(),values={titleEn:'Reviewed title',titleKo:'검수 제목',altEn:'Reviewed alt.',altKo:'검수 설명.'}){
  return updateAccessibilityAsset(asset,values,{reviewed:true,reviewer:'operator-1',note:'checked',now:'2026-08-05T00:00:00.000Z'});
}
function registry(assets=[baseAsset()]){return {schemaVersion:'1.0.0',dataset:{id:'alp-media-assets',updatedAt:'2026-08-04'},assets};}

test('fingerprints are stable across object key order',()=>{
  assert.equal(fingerprintValue({b:2,a:1}),fingerprintValue({a:1,b:2}));
  assert.equal(registryFingerprint({assets:[{id:'b'},{id:'a'}]}),registryFingerprint({assets:[{id:'a'},{id:'b'}]}));
});

test('approval packages only accept current reviewed assets',()=>{
  const base=registry(),reviewed=reviewedAsset();
  const pkg=buildAccessibilityApprovalPackage(base,[reviewed],['figure-1'],{generatedAt:'2026-08-05T00:01:00.000Z',approver:'operator-1'});
  assert.equal(pkg.assetCount,1);
  assert.equal(pkg.assets[0].baseAssetFingerprint,assetFingerprint(base.assets[0]));
  assert.equal(validateAccessibilityPackage(pkg).valid,true);
  assert.throws(()=>buildAccessibilityApprovalPackage(base,[base.assets[0]],['figure-1']),/검수가 완료되지/);
});

test('unrelated dataset drift warns but does not block selected asset apply',()=>{
  const base=registry(),reviewed=reviewedAsset(),pkg=buildAccessibilityApprovalPackage(base,[reviewed],['figure-1'],{generatedAt:'2026-08-05T00:01:00.000Z',approver:'operator-1'});
  const drifted=registry([...base.assets,{id:'figure-other',type:'figure',title:{en:'Other',ko:'기타'},delivery:{path:'other.png',alt:{en:'Other',ko:'기타'}}}]);
  const preview=previewAccessibilityPackage(drifted,pkg);
  assert.equal(preview.baseFingerprintMatch,false);
  assert.equal(preview.conflicts.length,0);
  assert.equal(preview.applicable,true);
  assert.equal(preview.rows[0].status,'update');
});

test('same asset drift blocks apply',()=>{
  const base=registry(),reviewed=reviewedAsset(),pkg=buildAccessibilityApprovalPackage(base,[reviewed],['figure-1'],{generatedAt:'2026-08-05T00:01:00.000Z',approver:'operator-1'});
  const changed=registry([{...base.assets[0],title:{...base.assets[0].title,en:'Changed after package'}}]);
  const preview=previewAccessibilityPackage(changed,pkg);
  assert.equal(preview.applicable,false);
  assert.equal(preview.rows[0].status,'conflict');
  assert.throws(()=>applyAccessibilityPackage(changed,pkg),/기준 자산이 변경/);
});

test('apply creates report and rollback restores original registry',()=>{
  const base=registry(),reviewed=reviewedAsset(),pkg=buildAccessibilityApprovalPackage(base,[reviewed],['figure-1'],{generatedAt:'2026-08-05T00:01:00.000Z',approver:'operator-1'});
  const applied=applyAccessibilityPackage(base,pkg,{appliedAt:'2026-08-05T00:02:00.000Z'});
  assert.equal(applied.registry.assets[0].title.en,'Reviewed title');
  assert.equal(applied.report.summary.update,1);
  assert.equal(applied.report.changes[0].fields.length,4);
  assert.equal(applied.rollback.type,'alp-figure-accessibility-rollback-package');
  const restored=applyAccessibilityPackage(applied.registry,applied.rollback,{appliedAt:'2026-08-05T00:03:00.000Z'});
  assert.equal(restored.registry.assets[0].title.en,'Old title');
  assert.equal(assetFingerprint(restored.registry.assets[0]),assetFingerprint(base.assets[0]));
});

test('new reviewed assets can be added and removed by rollback',()=>{
  const base=registry([]),asset=reviewedAsset(baseAsset('figure-new')),pkg=buildAccessibilityApprovalPackage(base,[asset],['figure-new'],{generatedAt:'2026-08-05T00:01:00.000Z',approver:'operator-1'});
  assert.equal(previewAccessibilityPackage(base,pkg).rows[0].status,'create');
  const applied=applyAccessibilityPackage(base,pkg);
  assert.equal(applied.registry.assets.length,1);
  const restored=applyAccessibilityPackage(applied.registry,applied.rollback);
  assert.equal(restored.registry.assets.length,0);
});
