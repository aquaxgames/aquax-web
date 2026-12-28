import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const pkg=JSON.parse(readFileSync('package.json','utf8'));
const index=readFileSync('index.html','utf8');
const main=readFileSync('src/main.js','utf8');
test('dependencies are exact-pinned and locked',()=>{
  for(const v of [...Object.values(pkg.dependencies||{}),...Object.values(pkg.devDependencies||{})])
    assert.match(v,/^\d+\.\d+\.\d+$/, `not exact: ${v}`);
  assert.ok(existsSync('package-lock.json'));
  const lock=JSON.parse(readFileSync('package-lock.json','utf8'));
  assert.equal(lock.packages['node_modules/three'].version,pkg.dependencies.three);
  assert.equal(lock.packages['node_modules/vite'].version,pkg.devDependencies.vite);
});
test('index.html has one document close and no duplicate targetFixes tag',()=>{
  assert.equal((index.match(/<\/body>/g)||[]).length,1);
  assert.equal((index.match(/<\/html>/g)||[]).length,1);
  assert.ok(!index.includes('targetFixes'), 'targetFixes must load once via main.js');
  assert.equal((main.match(/targetFixes/g)||[]).length,1);
});
test('entry scripts preserved in order',()=>{
  const order=['/src/main.js','/src/hud.js','/src/raceWorld.js'].map(s=>index.indexOf(s));
  assert.ok(order.every(i=>i>=0)); assert.deepEqual(order,[...order].sort((a,b)=>a-b));
});
