const assert=require('node:assert/strict'), ts=require('typescript'), fs=require('fs'), vm=require('vm');
const exportsObj={}; vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/utils/answer-policy.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:exportsObj});
const f=exportsObj.answerSummary; let n=0; function eq(a,b){assert.equal(a,b);n++}
for(const x of [null,undefined,123,{},'', '  ','<script>','a\u0000b','x'.repeat(1201)])eq(f(x),undefined);
eq(f('  خلاصه علمی  '),'خلاصه علمی');eq(f('x'.repeat(1200)),'x'.repeat(1200));eq(f('الف\nب'),'الف\nب');
for(const [kind,field] of [['articles','article'],['news','item']]){const s=fs.readFileSync(`src/app/(frontend)/${kind}/[slug]/page.tsx`,'utf8');eq(s.includes(`<AnswerSummary summary={content.${field}.summary} />`),true);eq(s.includes('if (!content) notFound()'),true);eq(s.includes('id="verified-sources"'),true);eq(s.includes('index: false'),true);}
console.log(`PASS: ${n} answer policy and static integration assertions`);
