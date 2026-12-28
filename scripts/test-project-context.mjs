import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogRows, csv } from './project-context.mjs';

const bank = { moduleCode:'BIO-1', moduleName:'Lab, "A"', year:1, semester:2 };
const meta = { meta:bank, bank_sha256:'abc', canonical_path:'src/imports/year-1/semester-2/BIO-1.json' };
const manifest = { 'BIO-1':{year:1,semester:2,totalCount:0,revision:'abc',paths:['../imports/year-1/semester-2/BIO-1.json']} };
const rows = (modules=[meta], current=manifest) => catalogRows(modules,current,()=> 'abc');
test('reject stale snapshots, switched semesters, extra, missing and duplicated banks',()=>{
  assert.throws(()=>rows([{...meta,bank_sha256:'old'}]));
  assert.throws(()=>catalogRows([meta],manifest,()=> 'changed'));
  assert.throws(()=>rows([{...meta,meta:{...bank,semester:1}}]));
  assert.throws(()=>rows([meta,meta]));
  assert.throws(()=>rows([]));
  assert.throws(()=>rows([meta],{}));
});
test('keep empty banks visible without inventing a launchable quiz',()=>{
  const [r]=rows();
  assert.equal(r.questions,0);
  assert.equal(r.practice,'');
  assert.match(r.preview,/year-1\/bio-1\?__preview=1$/);
  assert.match(csv([r]),/"Lab, ""A"""/);
  assert.match(csv([{value:'=1+1'}]),/"'=1\+1"/);
});
