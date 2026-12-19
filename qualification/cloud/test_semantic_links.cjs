const assert=require('node:assert/strict'), ts=require('typescript'), fs=require('fs'), vm=require('vm');
const modules={};
for(const name of ['evidence-policy','route-path','semantic-links']) {const exports={}; const r=ts.transpileModule(fs.readFileSync(`src/utils/${name}.ts`,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},reportDiagnostics:true}); assert.equal(r.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error).length,0);vm.runInNewContext(r.outputText,{exports,URL,require:n=>modules[n]});modules['./'+name]=exports;}
const {rankSemanticLinks:rank,entityIds}=modules['./semantic-links'];
const source={evidenceStatus:'verified',retractionStatus:'active',correctionStatus:'none',sourceUrl:'https://example.org'};
const item={title:'test',slug:'test',reviewStatus:'approved',visibility:'preview',entities:[1,2],sources:[source]};
const c=(patch={},collection='scientificArticles')=>({collection,item:{...item,...patch}});
let n=0;const eq=(a,b)=>{assert.deepEqual(JSON.parse(JSON.stringify(a)),b);n++};
eq(entityIds([1,{id:1},2,null,{},false,-1,'bad id']),[1,2]);
eq(rank([c({slug:'low',entities:[1]}),c()], [1,2],'/').map(x=>x.href),['/articles/test','/articles/low']);
for(const patch of [{reviewStatus:'draft'},{visibility:'draft'},{slug:'../x'},{sources:[]},{sources:[1]},{sources:[{...source,retractionStatus:'retracted'}]},{entities:[3]},{title:''}])eq(rank([c(patch)],[1,2],'/'),[]);
eq(rank([c()],[1,2],'/articles/test/'),[]);eq(rank([c(),c()],[1,2],'/').length,1);eq(rank([c({routePath:'/admin/'},'pages')],[1,2],'/'),[]);eq(rank([c({routePath:'/services/'},'pages')],[1,2],'/')[0].href,'/services');eq(rank(Array.from({length:8},(_,i)=>c({slug:'x'+i})),[1,2],'/').length,5);eq(rank([c({entities:[1,1,1]})],[1,2],'/')[0].score,1);
console.log(`PASS: ${n} semantic link assertions`);
