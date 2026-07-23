import fs from 'node:fs';
import path from 'node:path';
import { analyzeGoldenSequence } from '../js/golden-dataset-sequence.js';
import { buildGoldenBatchPlan, reconcileGoldenBatchPlan } from '../js/golden-dataset-batch-plan.js';
import { createGoldenBatchDocument, createBatchChecklist } from '../js/golden-dataset-scaffold.js';

const root=process.cwd();
const goldenDir=path.join(root,'data/golden');
const checklistDir=path.join(root,'docs/golden-batches');
const args=process.argv.slice(2);
const valueOf=name=>{const index=args.indexOf(name);return index>=0?args[index+1]:'';};
const force=args.includes('--force');
const targetQuestions=Number(process.env.ALP_GOLDEN_TARGET||104);
const batchSize=Number(process.env.ALP_GOLDEN_BATCH_SIZE||10);
const prefix=process.env.ALP_GOLDEN_PREFIX||'FAA-ATP-SU6-';
const filePrefix=process.env.ALP_GOLDEN_FILE_PREFIX||'gleim-atp-su6-airspace-review-';

const files=fs.readdirSync(goldenDir).filter(name=>name.endsWith('.json')).sort();
const documents=files.map(file=>({file,document:JSON.parse(fs.readFileSync(path.join(goldenDir,file),'utf8'))}));
const sequence=analyzeGoldenSequence(documents,{targetQuestions,prefix});
const plan=reconcileGoldenBatchPlan(buildGoldenBatchPlan(sequence,{targetQuestions,batchSize,prefix,filePrefix}),documents.map(item=>item.document));
const requested=valueOf('--batch');
const batch=requested?plan.batches.find(item=>item.id===requested):plan.nextBatch;
if(!batch){console.log('No remaining Golden Dataset batch to create.');process.exit(0);}

const filename=valueOf('--file')||batch.suggestedFile;
const output=path.join(goldenDir,filename);
const checklist=path.join(checklistDir,`${batch.id.toLowerCase()}.md`);
if((fs.existsSync(output)||fs.existsSync(checklist))&&!force){
  console.error(`Refusing to overwrite existing batch assets. Use --force to replace: ${filename}`);
  process.exit(1);
}
fs.mkdirSync(checklistDir,{recursive:true});
const document=createGoldenBatchDocument({...batch,questionIds:batch.remainingIds?.length?batch.remainingIds:batch.questionIds});
fs.writeFileSync(output,JSON.stringify(document,null,2)+'\n');
fs.writeFileSync(checklist,createBatchChecklist({...batch,questionIds:document.questions.map(question=>question.id),suggestedFile:filename})+'\n');
console.log(`Created ${path.relative(root,output)} with ${document.questions.length} question skeleton(s).`);
console.log(`Created ${path.relative(root,checklist)}.`);
console.log('Complete the content, then run npm run validate:golden and npm run report:golden.');
