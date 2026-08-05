import test from 'node:test';
import assert from 'node:assert/strict';
import {updateAccessibilityAsset} from '../js/figure-accessibility-review-engine.js';
import {assessFigureReleaseAsset,assessFigureReleaseAssets,buildFigureReleaseBundleManifest,buildFigureReleaseFileEntries,buildFigureReleaseReadinessReport,buildFigureReleaseRegistry,expectedBinaryChecksum,normalizeSha256,safeReleasePath,validateFigureBinary,validateFigureReleaseMetadata} from '../js/figure-release-bundle-engine.js';

const checksum=`sha256:${'a'.repeat(64)}`;
function readyAsset(id='figure-1',path=`assets/figures/${id}.png`,declared=checksum){
  const asset={id,type:'figure',status:'ready',title:{en:'Figure title',ko:'그림 제목'},source:{publisher:'ALP',edition:'2026',rights:{status:'approved'},crop:{width:120,height:80}},usage:{questionIds:['Q-1'],conceptIds:['C-1']},delivery:{path,checksum:declared,alt:{en:'English description.',ko:'한국어 설명.'}},review:{required:false,reasons:[]}};
  return updateAccessibilityAsset(asset,{titleEn:asset.title.en,titleKo:asset.title.ko,altEn:asset.delivery.alt.en,altKo:asset.delivery.alt.ko},{reviewed:true,reviewer:'reviewer',now:'2026-08-05T00:00:00.000Z'});
}
function binary(overrides={}){return {exists:true,path:'assets/figures/figure-1.png',mimeType:'image/png',bytes:1024,width:120,height:80,checksum,source:'test',...overrides};}

test('release paths and SHA-256 values are normalized conservatively',()=>{
  assert.equal(safeReleasePath('./assets\\figures//a.png'),'assets/figures/a.png');
  assert.equal(safeReleasePath('../secret.png'),'');
  assert.equal(normalizeSha256('A'.repeat(64)),`sha256:${'a'.repeat(64)}`);
  assert.equal(normalizeSha256('bad'),'');
});

test('metadata requires valid accessibility, rights, source, delivery, and completed review',()=>{
  const asset=readyAsset();
  const result=validateFigureReleaseMetadata(asset);
  assert.equal(result.ready,true);
  assert.equal(result.accessibility.status,'reviewed');
  assert.equal(result.rights.status,'approved');
  assert.equal(expectedBinaryChecksum(asset),checksum);
  const blocked=validateFigureReleaseMetadata({...asset,source:{...asset.source,rights:{status:'denied'}},review:{required:true,reasons:['Copyright and permitted-use review required']}});
  assert.equal(blocked.ready,false);
  assert.ok(blocked.blockers.includes('rights-rejected'));
  assert.ok(blocked.blockers.includes('asset-review-required'));
});

test('binary verification blocks missing, non-PNG, checksum, size, and dimension mismatches',()=>{
  const asset=readyAsset();
  assert.equal(validateFigureBinary(asset,binary()).ready,true);
  const result=validateFigureBinary(asset,binary({mimeType:'image/jpeg',checksum:`sha256:${'b'.repeat(64)}`,width:121}));
  assert.equal(result.ready,false);
  assert.ok(result.blockers.includes('image-mime-not-png'));
  assert.ok(result.blockers.includes('image-checksum-mismatch'));
  assert.ok(result.blockers.includes('image-width-mismatch'));
  assert.ok(validateFigureBinary(asset,{exists:false,path:asset.delivery.path}).blockers.includes('image-file-missing'));
});

test('duplicate delivery paths block all affected assets',()=>{
  const first=readyAsset('figure-1','assets/figures/shared.png'),second=readyAsset('figure-2','assets/figures/shared.png');
  const rows=assessFigureReleaseAssets([first,second],{
    'figure-1':binary({path:'assets/figures/shared.png'}),
    'figure-2':binary({path:'assets/figures/shared.png'})
  });
  assert.equal(rows.every(row=>row.ready===false),true);
  assert.equal(rows.every(row=>row.blockers.includes('delivery-path-duplicate')),true);
});

test('manifest, verified registry, readiness report, and ZIP entries preserve binary Evidence',()=>{
  const asset=readyAsset(),row=assessFigureReleaseAsset(asset,binary());
  assert.equal(row.ready,true);
  const registry={schemaVersion:'1.0.0',dataset:{id:'alp-media-assets',updatedAt:'2026-08-05'},assets:[asset]};
  const manifest=buildFigureReleaseBundleManifest(registry,[row],{generatedAt:'2026-08-05T01:02:03.000Z',releaseVersion:'v1.0.0-rc.8',releaser:'operator'});
  assert.equal(manifest.type,'alp-figure-release-bundle');
  assert.equal(manifest.assets[0].binary.checksum,checksum);
  assert.equal(manifest.summary.totalBytes,1024);
  assert.match(manifest.bundleFingerprint,/^fnv1a32:/);
  const verified=buildFigureReleaseRegistry(registry,manifest);
  assert.equal(verified.assets[0].delivery.checksum,checksum);
  assert.equal(verified.assets[0].source.releaseBundle.bundleId,manifest.bundleId);
  const report=buildFigureReleaseReadinessReport(manifest,[row]);
  assert.equal(report.summary.ready,1);
  const blob=new Blob(['png'],{type:'image/png'}),files=buildFigureReleaseFileEntries(registry,manifest,report,{'assets/figures/figure-1.png':blob});
  assert.deepEqual(files.map(file=>file.name),['manifest.json','media-assets.json','evidence/release-readiness.json','evidence/assets/figure-1.json','assets/figures/figure-1.png']);
});

test('bundle generation refuses blocked assessments',()=>{
  const asset=readyAsset(),row=assessFigureReleaseAsset(asset,binary({checksum:`sha256:${'b'.repeat(64)}`})),registry={dataset:{id:'alp-media-assets'},assets:[asset]};
  assert.throws(()=>buildFigureReleaseBundleManifest(registry,[row]),/Release 차단 Figure/);
});
