const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const {spawnSync}=require('node:child_process');
const {createCoverageMap}=require('istanbul-lib-coverage');
const cwd=path.resolve(__dirname,'../..'), tmp=fs.mkdtempSync(path.join(os.tmpdir(),'armored-coverage-'));
const report=path.resolve(process.argv[2]??'coverage.json');
const env={...process.env,REPORT:path.join(tmp,'counts')};
function run(args){const x=spawnSync(process.execPath,args,{cwd,stdio:'inherit',env});if(x.error)throw x.error;if(x.status!==0)throw Error('Tests failed: '+(x.status??x.signal));}
try{
 run(['--test','tests/rules.test.cjs']);
 run(['--require',path.join(__dirname,'instrument.cjs'),'--test','tests/rules.test.cjs',path.join(__dirname,'app.test.cjs')]);
 const m=createCoverageMap({}), hits=fs.readdirSync(tmp).sort();
 if(hits.length!==2)throw Error('Expected counters from both suites, got '+hits.length);
 for(const n of hits)m.merge(JSON.parse(fs.readFileSync(path.join(tmp,n))));
 const {lines,branches}=m.getCoverageSummary().toJSON();
 console.log('AUTHORED game.ts',lines.covered+'/'+lines.total,branches.covered+'/'+branches.total);
 fs.writeFileSync(report,JSON.stringify(m.toJSON()));
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
