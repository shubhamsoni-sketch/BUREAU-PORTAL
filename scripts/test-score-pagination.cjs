const fs=require('fs'), ts=require('typescript'),vm=require('vm'),assert=require('node:assert/strict');
const m={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/lib/b2c/approved-credit-report.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,{module:m,exports:m.exports,Buffer,process,require:n=>n.includes('report-pdf')?{}:n.includes('cibil-v1-report-adapter')?{adaptCibilV1Report:()=>null}:require(n)});
(async()=>{
const browser=await require('puppeteer-core').launch({executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{for(const count of [0,41,90]){
 const html=m.exports.generateApprovedCreditReportHtml({reportId:'SYNTHETIC-LAYOUT-TEST',rawJson:{consumerCreditData:[{names:[{name:'SYNTHETIC TEST'}],scores:[{score:'742'}],accounts:Array.from({length:count},(_,i)=>({accountType:'05',memberShortName:'Test lender '+i+' International Financial Services Corporation Limited Long Name',currentBalance:1000,amountOverdue:0,paymentHistory: '000'.repeat(36),paymentStartDate:'01082026'}))}]}});
 const page=await browser.newPage(); const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setContent(html);
 const result=await page.evaluate(()=>({historyOverflow:[...document.querySelectorAll('.history-card')].some(c=>c.getBoundingClientRect().bottom>c.closest('.content').getBoundingClientRect().bottom-12),buckets:document.querySelectorAll('.bucket').length,rows:[...document.querySelectorAll('.account-table tbody tr')].length,pages:document.querySelectorAll('.account-table').length,overlaps:[...document.querySelectorAll('.account-table')].some(t=>t.getBoundingClientRect().bottom>t.closest('.content').querySelector('.note').getBoundingClientRect().top-12)}));
 assert.equal(result.rows,count);assert.equal(result.historyOverflow,false);assert.equal(result.buckets,count*36);assert.equal(result.overlaps,false);assert.deepEqual(errors,[]);console.log('PASS PDF pagination',count,result);
 if(count===90){await page.pdf({path:require('node:path').join(require('node:os').tmpdir(),'score-pagination-test.pdf'),format:'A4',printBackground:true,margin:{top:0,right:0,bottom:0,left:0}});const section=await page.$('.history-card');await (await section.evaluateHandle(e=>e.closest('.page'))).screenshot({path:require('node:path').join(require('node:os').tmpdir(),'score-pagination-test.png')});}
 await page.close();
}}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
