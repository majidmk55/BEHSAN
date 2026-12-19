const assert = require('node:assert/strict');
const ts = require('typescript'); const fs = require('fs'); const vm = require('vm');
const exportsObj = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/utils/evidence-policy.ts','utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:exportsObj,URL});
const check = exportsObj.isDisplayableEvidence;
const base = {evidenceStatus:'verified',retractionStatus:'active',correctionStatus:'none',sourceUrl:'https://example.org/study'};
assert.equal(check(base),true); assert.equal(check({...base,correctionStatus:'corrected'}),true);
for(const x of [null,undefined,42,'source',{}, {...base,evidenceStatus:'unverified'}, {...base,retractionStatus:'retracted'}, {...base,retractionStatus:'unknown'}, {...base,correctionStatus:'unknown'}, {...base,sourceUrl:'javascript:alert(1)'}, {...base,sourceUrl:'https://user:pass@example.org'}, {...base,sourceUrl:'http://example.org'}, {...base,sourceUrl:null}]) assert.equal(check(x),false);
console.log('PASS: 15 evidence eligibility assertions (2 positive, 13 negative)');
