import test from 'node:test';
import assert from 'node:assert/strict';
import { blind, batches, validate } from './explanation-handoff.mjs';

const item = { id:'p', type:'mcq', text:'Which value is even?', options:['Four','Five'], correctIndex:0,
  explanation:'old reason', modelAnswer:'Four', sources:['private'] };
const row = { module:'EX', id:'p', childId:null, parentSha:'current' };
const draft = { ...row, status:'proposed', reviewer:'A', verifier:'B', comparison:'MATCH',
  derived:'Four', historical:'Four', evidence:'Manual, p.1, section 2, even numbers',
  explanation:'Four divides by two without a remainder.', holdReason:'' };
test('blind material excludes keys even in children and separates matching pairs', () => {
  const b=blind({...item,subQuestions:[item],pairs:[{premise:'1',target:'Z'},{premise:'2',target:'A'}]});
  assert.deepEqual(b.targets,['A','Z']);
  assert.equal(b.subQuestions[0].correctIndex,undefined);
  assert.doesNotMatch(JSON.stringify(b),/modelAnswer|old reason|private|correctIndex|pairs/);
});
test('batching preserves families, covers IDs exactly once and respects lanes',()=>{
  const data=Array.from({length:26},(_,i)=>({...row,id:i<24?String(i):'family',childId:String(i),priority:'P1'}));
  const out=batches(data);
  assert.deepEqual(out.map(b=>b.rows.length),[24,2]);
  assert.deepEqual(out.flatMap(b=>b.rows),data);
});
test('check worksheet identity, holds, key and style safeguards',()=>{
  const check=(edit,priority='P1')=>validate([{...row,priority,question:item}],[{...draft,...edit}]);
  check({});
  check({status:'held',holdReason:'Missing stem figure',explanation:''},'P0');
  for(const edit of [{childId:'other'},{parentSha:'stale'},{correctIndex:1},{comparison:'PARTIAL'},
    {explanation:'Four'},{explanation:'**Correct Answer: Four**'},{explanation:'According to the textbook.'},
    {evidence:''},{verifier:'A'},{derived:'Five'},{status:'held',holdReason:''}]) assert.throws(()=>check(edit));
  assert.throws(()=>check({},'P0'));
  assert.throws(()=>validate([row],[]));
  assert.throws(()=>validate([row],[draft,draft]));
});
