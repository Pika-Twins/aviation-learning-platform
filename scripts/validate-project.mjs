import fs from 'node:fs';
import path from 'node:path';

const root=process.cwd();const failures=[];const warnings=[];
const mode=process.env.ALP_VALIDATION_MODE==='release'?'release':'development';
const releaseVersion=process.env.ALP_RELEASE_VERSION||'0.40.0-rc.47';
const strict=mode==='release';
const contentStrict=process.env.ALP_CONTENT_STRICT==='1';
const assert=(condition,message)=>{if(!condition)failures.push(message);};
const reference=(condition,message)=>{if(condition)return;(contentStrict?failures:warnings).push(message);};
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const exists=file=>fs.existsSync(path.join(root,file));
const json=file=>{try{return JSON.parse(read(file));}catch(error){failures.push(`${file}: invalid JSON (${error.message})`);return null;}};
const walk=(dir='.')=>fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(entry=>{const rel=path.join(dir,entry.name);return entry.isDirectory()&&!['.git','node_modules'].includes(entry.name)?walk(rel):entry.isFile()?[rel.replaceAll('\\','/')]:[];});

const bank=json('data/questions.json');json('data/question-schema.json');json('manifest.json');const media=json('data/media-assets.json');const concept=json('data/concepts/faa-airspace.json');
const goldenManifest=exists('data/golden/manifest.json')?json('data/golden/manifest.json'):null;
const goldenQuestions=(goldenManifest?.files||[]).flatMap(file=>{const document=json(`data/golden/${file}`);return document?.questions||[];});
const questionIds=new Set();
for(const question of bank?.questions||[]){
  assert(question?.id&&!questionIds.has(question.id),`question ID missing or duplicated: ${question?.id||'(empty)'}`);questionIds.add(question?.id);
  assert(question.learningObjective,`${question.id}: missing learningObjective`);
  for(const lang of ['ko','en']){assert(question?.content?.[lang]?.question,`${question.id}: missing ${lang} question`);assert(Array.isArray(question?.content?.[lang]?.choices)&&question.content[lang].choices.length===4&&!question.content[lang].choices.some(v=>!String(v||'').trim()),`${question.id}: ${lang} choices must contain four non-empty items`);assert(question?.content?.[lang]?.explanation,`${question.id}: missing ${lang} explanation`);}
  assert(Number.isInteger(question?.answer?.correctChoice)&&question.answer.correctChoice>=0&&question.answer.correctChoice<=3,`${question.id}: invalid correctChoice`);
}
for(const question of goldenQuestions){
  assert(question?.id&&!questionIds.has(question.id),`Golden question ID missing or duplicated: ${question?.id||'(empty)'}`);
  if(question?.id)questionIds.add(question.id);
}

const mediaIds=new Set();const conceptIds=new Set((concept?.subconcepts||[]).map(item=>item.id));
for(const asset of media?.assets||[]){
  assert(asset.id&&!mediaIds.has(asset.id),`media ID missing or duplicated: ${asset.id||'(empty)'}`);mediaIds.add(asset.id);
  for(const id of asset.usage?.questionIds||[])reference(questionIds.has(id),`${asset.id}: missing question reference ${id}`);
  for(const id of asset.usage?.conceptIds||[])reference(conceptIds.has(id),`${asset.id}: missing concept reference ${id}`);
  if(asset.delivery?.path&&!exists(asset.delivery.path))warnings.push(`${asset.id}: media file pending ${asset.delivery.path}`);
}
for(const item of concept?.subconcepts||[]){for(const id of item.questions||[])reference(questionIds.has(id),`${item.id}: missing question reference ${id}`);}
for(const id of concept?.media||[])reference(mediaIds.has(id),`concept media reference missing: ${id}`);

const htmlFiles=walk().filter(file=>file.endsWith('.html'));
for(const htmlFile of htmlFiles){const html=read(htmlFile);const refs=[...html.matchAll(/(?:src|href)=["']([^"'#?]+)["']/g)].map(match=>match[1]);for(const ref of refs){if(/^(?:https?:|mailto:|tel:|data:|javascript:)/.test(ref))continue;assert(exists(ref),`${htmlFile}: missing referenced asset ${ref}`);}assert(/<main[\s>]/i.test(html),`${htmlFile}: missing main landmark`);assert(/<title>[^<]+<\/title>/i.test(html),`${htmlFile}: missing title`);}

const sw=read('sw.js');const shellMatch=sw.match(/const APP_SHELL = \[([\s\S]*?)\];/);assert(shellMatch,'sw.js: APP_SHELL not found');if(shellMatch){const paths=[...shellMatch[1].matchAll(/'\.\/([^']*)'/g)].map(match=>match[1]).filter(Boolean);for(const asset of paths)assert(exists(asset),`sw.js: missing APP_SHELL asset ${asset}`);}

const report={version:releaseVersion,validationMode:mode,strict,contentStrict,generatedAt:new Date().toISOString(),counts:{questions:bank?.questions?.length||0,goldenQuestions:goldenQuestions.length,media:media?.assets?.length||0,concepts:concept?.subconcepts?.length||0,html:htmlFiles.length},failures,warnings};fs.writeFileSync(path.join(root,'release-report.json'),JSON.stringify(report,null,2));
console.log(`ALP validation mode: ${mode} (${strict?'strict platform':'warnings allowed'}, content ${contentStrict?'strict':'advisory'})`);
if(warnings.length){console.warn(`Validation warnings (${warnings.length}):`);warnings.forEach(message=>console.warn(`- ${message}`));}
if(failures.length){console.error(`Validation failed with ${failures.length} error(s):`);failures.forEach(message=>console.error(`- ${message}`));process.exit(1);}
console.log(`Project validation passed: ${report.counts.questions} base questions, ${report.counts.goldenQuestions} Golden questions, ${report.counts.media} media assets, ${report.counts.concepts} concepts, ${report.counts.html} HTML entry points.`);
