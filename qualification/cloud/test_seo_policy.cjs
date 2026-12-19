const assert = require('node:assert/strict'), ts=require('typescript'), fs=require('fs'), vm=require('vm');
const exportsObj={}; vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/utils/seo-policy.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:exportsObj,URL});
const {configuredHttpsOrigin:o,canonicalUrl:c,serializeStructuredData:s}=exportsObj; let n=0; function eq(a,b){assert.equal(a,b);n++}
const origin='https://example.org';eq(o(origin),origin);eq(o(origin+'/'),origin);
for(const x of [undefined,'http://example.org','https://u:p@example.org',origin+'/path',origin+'?x=1',origin+'#x',' https://example.org','https://example.org\\evil'])eq(o(x),undefined);
for(const x of ['//evil.org','/a/../b','/a%2fb','/a?x','/a#x','/a\\b','/a//b','https://evil.org','/a\n',null])eq(c(origin,x),undefined);
eq(c(origin,'/'),origin+'/');eq(c(origin,'/articles/test/'),origin+'/articles/test');eq(c(undefined,'/a'),undefined);
const attack='</script><script>alert(1)</script>';eq(s({name:attack}).includes('<'),false);eq(JSON.parse(s({name:attack})).name,attack);
for(const file of ['pages/[slug]/page.tsx','news/[slug]/page.tsx','articles/[slug]/page.tsx','[[...path]]/route.ts']){const text=fs.readFileSync('src/app/(frontend)/'+file,'utf8');eq(text.includes('serializeStructuredData({'),true);eq(/index: false|noindex/.test(text),true);const r=ts.transpileModule(text,{compilerOptions:{jsx:ts.JsxEmit.Preserve},reportDiagnostics:true});eq(r.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error).length,0)}
console.log(`PASS: ${n} SEO policy and static integration assertions`);
