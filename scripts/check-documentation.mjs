import {access,readFile} from 'node:fs/promises';

const required={
  'docs/ARCHITECTURE.md':['Core workflow','Key boundaries'],
  'docs/DATASET.md':['Required question fields','Source evidence'],
  'docs/OPERATIONS_GUIDE.md':['Authoring','Review','Publish','Quality checks'],
  'docs/DEPLOYMENT.md':['Verification','Rollback']
};

const issues=[];
for(const [file,headings] of Object.entries(required)){
  try{
    await access(file);
    const content=await readFile(file,'utf8');
    if(content.trim().length<200)issues.push(`${file}: documentation is too short`);
    for(const heading of headings){
      if(!content.toLowerCase().includes(heading.toLowerCase()))issues.push(`${file}: missing section ${heading}`);
    }
  }catch{
    issues.push(`${file}: missing file`);
  }
}

if(issues.length){
  issues.forEach(issue=>console.error(`[documentation] ${issue}`));
  process.exitCode=1;
}else{
  console.log(`Documentation gate passed: ${Object.keys(required).length} guides verified.`);
}
