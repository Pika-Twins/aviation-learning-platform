import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPdfTableDataHandoff,isPdfTableDataHandoffExpired,PDF_TABLE_DATA_HANDOFF_TTL_MS} from '../js/pdf-table-data-handoff.js';

test('builds a normalized 24 hour table data handoff',()=>{
  const createdAt='2026-08-04T00:00:00.000Z';
  const record=buildPdfTableDataHandoff({
    id:'pdf-table-test',createdAt,blob:new Blob(['png'],{type:'image/png'}),fileName:'page.png',
    source:{pdfFileName:'source.pdf',pdfChecksum:'sha256:abc',pageNumber:2,renderedWidth:100,renderedHeight:80},
    table:{id:'table-1',kind:'table',label:'표 3×3',crop:{x:10,y:10,width:120,height:90},rows:3,columns:3},
    textLayout:{items:[{text:'A',x:15,y:15,width:10,height:8}]}
  });
  assert.equal(record.type,'alp-pdf-table-data-handoff');
  assert.deepEqual(record.table.crop,{x:10,y:10,width:90,height:70});
  assert.equal(record.textLayout.items.length,1);
  assert.equal(new Date(record.expiresAt).getTime()-new Date(createdAt).getTime(),PDF_TABLE_DATA_HANDOFF_TTL_MS);
  assert.equal(isPdfTableDataHandoffExpired(record,new Date(createdAt).getTime()+1000),false);
  assert.equal(isPdfTableDataHandoffExpired(record,new Date(record.expiresAt).getTime()),true);
});

test('rejects non-table selections',()=>{
  assert.throws(()=>buildPdfTableDataHandoff({blob:new Blob(['x']),source:{renderedWidth:10,renderedHeight:10},table:{kind:'panel',crop:{x:0,y:0,width:5,height:5}}}),/table-selection-missing/);
});
