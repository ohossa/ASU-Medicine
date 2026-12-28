// Node 24, portal root. Private worksheets only. There is no bank writer here.
import { csv } from './review-csv.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { incomingQuestionIssues } from '../data-format-v2/scripts/question-quality.ts';
import { studentFeedback } from '../src/app/utils/studentFeedback.ts';

const labels = {P0:'Answer uncertainty', P1:'Objective reasoning', P2:'Essay reasoning', P3:'Case synthesis'};
const key = (module,id,childId) => JSON.stringify([module,id,childId]);
const read = file => JSON.parse(readFileSync(file,'utf8'));
const json = value => JSON.stringify(value,null,2)+'\n';

export function blind(q) {
  const {id,type,text,options,pairs,subQuestions} = q;
  return {id,type,text,options,premises:pairs?.map(p=>p.premise),targets:pairs?.map(p=>p.target).sort(),
    subQuestions:subQuestions?.map(blind)};
}

function targets() {
  const { review } = JSON.parse(execFileSync(process.execPath,['scripts/audit-student-feedback.ts'],{maxBuffer:16*1024*1024}));
  const flags = new Map(review.map(r=>[key(r.module,r.id,r.childId),r.reason]));
  const rows = [];
  for (const path of globSync('src/imports/year-*/semester-*/*.json').sort()) {
    const {meta,chapters} = read(path);
    const {moduleCode:module,year,semester} = meta;
    assert.match(module,/^[A-Z0-9-]+$/);
    for (const chapter of chapters) for (const subject of chapter.subjects) for (const parent of subject.questions) {
      for (const question of [parent,...parent.subQuestions??[]]) {
        const childId = question===parent ? null : question.id;
        const k = key(module,parent.id,childId);
        if (!flags.has(k)) continue;
        const reason = flags.get(k);
        flags.delete(k);
        const priority = reason.startsWith('answer uncertainty') ? 'P0'
          : question.type==='essay' ? 'P2' : question.type==='case' ? 'P3' : 'P1';
        const lecture = question.lecture ?? parent.lecture;
        rows.push({module,id:parent.id,childId,priority,reason,type:question.type,year,semester,
          chapter:chapter.title,chapterId:chapter.id,subject:subject.name,lecture,
          lectureName:subject.lectureNames?.[subject.lectureNumbers?.indexOf(lecture) ?? lecture-1],path,
          parentSha:createHash('sha256').update(JSON.stringify(parent)).digest('hex'),parent,question});
      }
    }
  }
  assert.equal(rows.length,review.length);
  assert.equal(flags.size,0);
  return rows.sort((a,b)=>a.priority.localeCompare(b.priority)||a.module.localeCompare(b.module));
}

export function batches(rows) {
  const out = [];
  for (const [lane,group] of Map.groupBy(rows,r=>r.priority+'-'+r.module)) {
    let batch, index=0;
    for (const family of Map.groupBy(group,r=>r.id).values()) {
      assert(family.length<=25);
      if (!batch || batch.rows.length+family.length>25) {
        batch={name:lane+'-'+String(++index).padStart(3,'0'),rows:[]};
        out.push(batch);
      }
      batch.rows.push(...family);
    }
  }
  return out;
}

const identity = ({module,id,childId,parentSha}) => ({module,id,childId,parentSha});
const blank = row => ({...identity(row), status:'pending',reviewer:'',verifier:'',derived:'',historical:'',
  comparison:'',evidence:'',explanation:'',holdReason:''});

export function validate(rows,decisions) {
  assert(Array.isArray(decisions) && decisions.length===rows.length,'Missing or extra decisions');
  decisions.forEach((d,i)=>{
    const row=rows[i];
    assert.deepEqual(identity(d),identity(row),'Wrong ID, order or stale parent at row '+(i+1));
    assert.deepEqual(Object.keys(d).sort(),Object.keys(blank(row)).sort());
    for (const field of Object.keys(blank(row)).slice(4)) assert.equal(typeof d[field],'string');
    if (d.status==='pending') return;
    if (d.status==='held') {
      assert(d.holdReason.trim() && !d.explanation.trim(),'Give a hold reason and leave explanation blank');
      return;
    }
    assert.equal(d.status,'proposed');
    assert.notEqual(row.priority,'P0','Uncertain answers require separate adjudication');
    assert.equal(d.comparison,'MATCH');
    assert(!d.holdReason.trim() && d.reviewer.trim() && d.verifier.trim() && d.reviewer.trim()!==d.verifier.trim());
    assert(d.derived.trim() && d.historical.trim() && d.evidence.trim(),'Missing decision or evidence');
    const {subQuestions,keyConcept,...q}=row.question;
    if (['mcq','truefalse'].includes(q.type)) {
      assert.equal(d.derived,q.options[q.correctIndex]);
      assert.equal(d.historical,d.derived);
    }
    const explanation=d.explanation.trim();
    assert(explanation && explanation.length<=400 && !/[\n\r]|[*]{2}|<\/?\w/.test(explanation));
    assert.deepEqual(incomingQuestionIssues({...q,explanation}),[]);
    assert.equal(studentFeedback({...q,explanation}).explanation,explanation);
  });
}

function overview(summary) {
  const html=[`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>A-Plus · Explanation review</title><style>
:root{color-scheme:light dark;--accent:light-dark(#006354,#7ee4cb)}
body{font:16px/1.55 system-ui;margin:auto;max-width:56rem;padding:4vw}
h1,h2{letter-spacing:-.03em;line-height:1.2}h2{margin:2em 0 .3em}
a{color:var(--accent);text-underline-offset:.2em}summary{padding:.8em 0;cursor:pointer;font-weight:600}
details{border-bottom:1px solid #8886}li{padding:.5em 0}small{display:block}
</style><b>A-PLUS &nbsp; / &nbsp; PRIVATE REVIEW</b><h1>Explanation review</h1>
<a href="ANTIGRAVITY.md">Agent instructions</a> · <a href="Tracker.csv">All records</a> · <a href="Batches.csv">Batch tracker</a>
<p>Review priority runs from P0 to P3. Check the queue before assigning work. Proposals still need approval.</p>`];
  const count = rows => ['total','pending','held','proposed'].map(k=>rows.reduce((n,r)=>n+r[k],0)+' '+k).join(' · ');
  html.push('<b>'+count(summary)+'</b>');
  for (const [priority,lane] of Map.groupBy(summary,b=>b.priority)) {
    html.push('<h2>'+priority+' · '+labels[priority]+'</h2><p>'+count(lane)+'</p>');
    for (const [module,group] of Map.groupBy(lane,b=>b.module)) {
      html.push('<details><summary>'+module+' · '+count(group)+'</summary><ul>');
      for (const b of group) {
        const path='Batches/'+b.batch+'/';
        html.push(`<li>${b.batch} · <a href="${path}Blind.json">Questions</a> · <a href="${path}Decisions.json">Decisions</a><small>${count([b])}</small></li>`);
      }
      html.push('</ul></details>');
    }
  }
  return html.join('\n')+'</html>';
}

function run(mode,dir) {
  assert(['init','check'].includes(mode) && dir,'Use init or check followed by a private output directory');
  const root=resolve(dir);
  assert(relative('.',root).startsWith('../'),'Use an output folder outside the portal');
  process.umask(0o077);
  const work=batches(targets());
  const init=mode==='init';
  if (init) {
    mkdirSync(root);
    mkdirSync(root+'/Batches');
    writeFileSync(root+'/ANTIGRAVITY.md',readFileSync('question-workflow/ANTIGRAVITY.md'));
    writeFileSync(root+'/START HERE.md','# Explanation review\n\nOpen Overview.html for batch links and counts. Open Tracker.csv to filter by module, priority or lecture. Use Batches.csv for assignments. Read ANTIGRAVITY.md before starting. Only edit Decisions.json and create evidence files in your assigned batch. The CSV files are regenerated.\n\nPortal checkout on this Mac\n\n    '+process.cwd()+'\n\nCheck the private queue from that checkout\n\n    node scripts/explanation-handoff.mjs check '+JSON.stringify(root)+'\n');
  }
  if (!init) assert.deepEqual(globSync('*/Decisions.json',{cwd:root+'/Batches'}).sort(),work.map(b=>b.name+'/Decisions.json').sort());
  const tracker=[],summary=[];
  for(const {name,rows} of work) {
    const folder=root+'/Batches/'+name;
    const inputs=rows.map(r=>({id:r.id,childId:r.childId,question:blind(r.parent)}));
    if(init) {
      mkdirSync(folder);
      writeFileSync(folder+'/Blind.json',json(inputs));
      writeFileSync(folder+'/Decisions.json',json(rows.map(blank)));
    }
    const decisions=read(folder+'/Decisions.json');
    try {
      assert.deepEqual(read(folder+'/Blind.json'),JSON.parse(json(inputs)),'Changed blind input');
      validate(rows,decisions);
      if (decisions.some(d=>d.status==='proposed')) {
        for (const file of ['Reviewer-A.json','Reviewer-B.json']) {
          const reviews=read(folder+'/'+file);
          assert.deepEqual(reviews.map(({id,childId})=>[id,childId]),rows.map(r=>[r.id,r.childId]),
            'Check reviewer artifact IDs in '+file);
        }
      }
    } catch(error) {throw new Error(name+': '+error.message);}
    const {priority,module}=rows[0];
    const batch={batch:name,priority,task:labels[priority],module,total:rows.length,pending:0,held:0,proposed:0};
    rows.forEach(({question,parent,...r},i)=>{
      const {status,holdReason}=decisions[i];
      batch[status]++;
      tracker.push({batch:name,status,task:labels[priority],...r,holdReason});
    });
    summary.push(batch);
  }
  writeFileSync(root+'/Overview.html',overview(summary));
  writeFileSync(root+'/Tracker.csv',csv(tracker));
  writeFileSync(root+'/Batches.csv',csv(summary));
  console.log(work.length,'batches,',tracker.length,'records');
  for(const [priority,label] of Object.entries(labels)) {
    const rows=tracker.filter(r=>r.priority===priority);
    console.log(priority,label,rows.length,rows.filter(r=>r.status==='pending').length,'pending');
  }
}

if (import.meta.main) run(...process.argv.slice(2));
