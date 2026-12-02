const fs=require('node:fs'),vm=require('node:vm'),{stripTypeScriptTypes}=require('node:module');
const {createInstrumenter}=require('istanbul-lib-instrument');
const instrumenter=createInstrumenter({esModules:false,parserPlugins:['typescript'],coverageGlobalScope:'globalThis',coverageGlobalScopeFunc:false});
const wrapped=stripTypeScriptTypes(instrumenter.instrumentSync(fs.readFileSync('game.ts','utf8'),'game.ts'),{mode:'strip'});
const totals=require('istanbul-lib-coverage').createCoverageMap({'game.ts':instrumenter.lastFileCoverage()});
const shipped=fs.readFileSync("game.js","utf8");
const scopes=new Set();const original=vm.runInContext;
vm.runInContext=function(code,context,...rest){
 if(typeof code==='string'&&code===shipped){
  scopes.add(context);return original(wrapped,context,...rest);
 }
 return original(code,context,...rest);
};
process.on('exit',()=>{for(const c of scopes)totals.merge(c.__coverage__);if(!scopes.size)return;const cov=totals.toJSON();fs.writeFileSync(process.env.REPORT+'-'+process.pid,JSON.stringify(cov));const {lines,branches}=totals.getCoverageSummary().toJSON();console.log('AUTHORED',lines.covered,lines.total,branches.covered,branches.total);});
