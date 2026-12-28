// Run from the portal root. Export metadata only, never question text or account state.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { csv } from './review-csv.mjs';
export { csv };

const base = 'http://127.0.0.1:5184';
export function catalogRows(modules, manifest, hash) {
  assert(modules.length,'Empty destination catalog');
  assert.deepEqual(modules.map(m=>m.meta.moduleCode).sort(),Object.keys(manifest).sort(),'Bank inventory drift');
  return modules.map(({meta,canonical_path:path,bank_sha256})=>{
    const {moduleCode:code,moduleName:name,year,semester}=meta;
    const bank=manifest[code];
    assert.match(code,/^[A-Z0-9-]+$/);
    assert.equal(path,'src/imports/year-'+year+'/semester-'+semester+'/'+code+'.json');
    assert.deepEqual([bank.year,bank.semester,bank.paths],[year,semester,['../'+path.slice(4)]],code);
    assert.equal(hash(path),bank.revision,'Regenerate the bank manifest for '+code);
    assert.equal(bank_sha256,bank.revision,'Refresh the portable destination catalog for '+code);
    const route=base+'/year-'+year+'/'+code.toLowerCase();
    return {year,semester,code,name,questions:bank.totalCount,preview:route+'?__preview=1',
      practice:bank.totalCount ? route+'/mixed?__preview=1' : '',path,revision:bank.revision};
  });
}

const screens = [
  ['Study desk','/?__preview=1','Open a module, switch appearance and resume a draft'],
  ['Progress','/learning?__preview=1','Check pending and confirmed states with a disposable fixture'],
  ['Search','/question-search?__preview=1','Select a result and return with filters intact'],
  ['Flags','/flagged-questions?__preview=1','Flag and reopen a question in a test profile'],
  ['Calculator','/marks-calculator?__preview=1','Switch modules and check boundary values'],
  ['Sign in','/','Check the signed-out view separately from guest mode'],
  ['Support','/support','Check both languages and public navigation'],
];
const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

if (import.meta.main) {
  const read = path=>JSON.parse(readFileSync(path,'utf8'));
  const catalog=read('question-workflow/website-destination-context.json');
  const manifest=read('src/app/generated/bankManifest.json');
  assert.deepEqual(globSync('src/imports/year-*/semester-*/*.json').sort(),catalog.modules.map(m=>m.canonical_path).sort());
  const rows=catalogRows(catalog.modules,manifest,path=>createHash('sha256').update(readFileSync(path)).digest('hex'));
  for(const file of ['AGENTS.md','CLAUDE.md','MEMORY.md','PROJECT.md','GEMINI.md','.agents/AGENTS.md',
      '.github/copilot-instructions.md','.cursor/rules/aplus.mdc','.agent/rules/aplus.md',
      'docs/AGENT_SKILLS_AND_MEMORY_PLAYBOOK.md','docs/ARCHITECTURE_ENCYCLOPEDIA.md','AI_HINT_SETUP.md']){
    const text=readFileSync(file,'utf8');
    for(const [,link] of text.matchAll(/\]\(([^()#\s]+)(?:#[^)]*)?\)/g)){
      if(!/^https?:/.test(link))assert(existsSync(resolve(dirname(file),link)),file+' missing '+link);
    }
    if(['CLAUDE.md','GEMINI.md','.agents/AGENTS.md','.github/copilot-instructions.md','.cursor/rules/aplus.mdc','.agent/rules/aplus.md'].includes(file))
      assert(text.includes('AGENTS.md'),file+' must point to AGENTS.md');
  }
  const total=rows.reduce((sum,r)=>sum+r.questions,0);
  const summary=rows.length+' banks · '+total+' top-level records · '+catalog.metadata_review_flags.length+' lecture metadata checks';
  console.log(summary);
  if(!process.argv.includes('--check')){
    const out='.aplus-local';
    mkdirSync(out,{recursive:true});
    const save=(name,data)=>writeFileSync(out+'/'+name,data);
    save('Modules.csv',csv(rows));
    save('Preview checks.csv',csv(screens.map(([screen,path,check])=>({screen,url:base+path,check,
      viewport:'',language:'',appearance:'',result:'Untested',evidence:''}))));
    save('Lecture checks.csv',csv(catalog.metadata_review_flags,['module','chapter_id','subject','issue']));
    const head=execFileSync('git',['rev-parse','--short','HEAD'],{encoding:'utf8'}).trim();
    const links=screens.map(([name,path])=>'<a href="'+base+path+'">'+name+'</a>').join(' ');
    const lines=rows.map(r=>'<tr><td>'+r.year+' / '+r.semester+'</td><td><a href="'+r.preview+'">'+r.code+'</a> '+escape(r.name)+'</td><td>'+(r.practice?'<a href="'+r.practice+'">'+r.questions+'</a>':'Empty')+'</td></tr>');
    save('Preview.html',`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>A-Plus · Local review</title>
<style>:root{color-scheme:light dark}body{font:16px/1.6 system-ui;max-width:58rem;margin:auto;padding:4vw}h1{line-height:1.15;letter-spacing:-.04em}a{color:light-dark(#006054,#75e2c9);text-underline-offset:.2em}nav{display:flex;flex-wrap:wrap;gap:0 1.2em}nav a{padding:.65em 0}td,th{text-align:left;padding:.7em .25em;border-bottom:1px solid #8886}table{width:100%;border-collapse:collapse}td:last-child{text-align:right}a:focus-visible{outline:3px solid currentColor}</style>
<small>A-PLUS / LOCAL REVIEW · base ${head} with working files · ${new Date().toISOString().slice(0,10)}</small>
<h1>Website previews</h1><p>${summary}</p><nav>${links}</nav>
<p>Start this checkout on port 5184 with <code>npm run preview:study</code>. Guest mode uses local browser storage. A reachable page does not confirm sign-in or server sync.</p>
<nav><a href="Modules.csv">Module sheet</a><a href="Preview%20checks.csv">Blank review sheet</a><a href="Lecture%20checks.csv">Lecture checks</a></nav>
<p>Choose a code for the module or a count for mixed practice. Counts exclude case children, practical supplements and live edits. Make a copy of the blank sheet before recording results.</p>
<table><thead><tr><th>Year / term</th><th>Module</th><th>Records</th></tr></thead><tbody>${lines.join('\n')}</tbody></table></html>`);
    console.log(resolve(out,'Preview.html'));
  }
}
