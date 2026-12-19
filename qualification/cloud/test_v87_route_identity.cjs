// Render actual managed legacy HTML using the existing framework-independent renderer.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);
const {renderLegacyManagedPage}=require('../../src/legacy/render.ts');
const {routes}=require('../../src/legacy/slot-manifest.json');
(async()=>{
 const out=process.argv[2]; assert.ok(out);fs.mkdirSync(out,{recursive:true});
 for(const spec of routes){
  const html=await renderLegacyManagedPage({title:'عنوان سردبیر',routePath:spec.routePath,sourcePath:spec.sourcePath,sourceSha256:spec.sha256,textSlots:spec.slots.map(s=>({key:s.key,text:s.sourceText}))});
  assert.match(html,new RegExp('data-behsan-route="'+spec.routePath+'"'),'Missing verified route marker: '+spec.routePath);
  fs.writeFileSync(path.join(out,(spec.routePath.replaceAll('/','_')||'_')+'.html'),html);
 }
 console.log('PASS: '+routes.length+' actual renderer route markers');
})().catch(e=>{console.error(e);process.exitCode=1});
