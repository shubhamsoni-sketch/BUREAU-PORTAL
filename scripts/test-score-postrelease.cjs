const fs=require('fs'),ts=require('typescript'),vm=require('vm'),assert=require('node:assert/strict');
const {NextRequest}=require('next/server');
function load(file,mocks){const m={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module:m,exports:m.exports,process,require:n=>mocks[n]||require(n)});return m.exports;}
(async()=>{
 const route=load('src/app/api/score/logout/route.ts',{'@/lib/score/session':{scoreViewerCookie:'ct_score_viewer'}});
 const cross=await route.POST(new NextRequest('https://score.credittrust.in/api/score/logout',{method:'POST',headers:{origin:'https://evil.example'}}));assert.equal(cross.status,403);
 const ok=await route.POST(new NextRequest('https://score.credittrust.in/api/score/logout',{method:'POST',headers:{origin:'https://score.credittrust.in'}}));assert.equal(ok.status,200);
 for(const name of ['ct_score_viewer','ct_score_verified_mobile']) { assert.equal(ok.cookies.get(name).value,'');assert.equal(ok.cookies.get(name).maxAge,0); }
 console.log('PASS logout clears both Score cookies and rejects cross-origin requests');
 const s=fs.readFileSync('src/app/score/ScoreJourney.tsx','utf8');const finish=s.slice(s.indexOf('function finishOrder('),s.indexOf('  useEffect(() => {',s.indexOf('function finishOrder(')));
 assert(!finish.includes('window.location'));assert(finish.includes('setPaymentConfirmed(true)'));assert(finish.includes('setReportReady(true)'));assert(finish.includes('request_id='));console.log('PASS payment handler has no automatic dashboard navigation');
})().catch(e=>{console.error(e);process.exitCode=1;});
