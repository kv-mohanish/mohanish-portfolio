import test from 'node:test';
import assert from 'node:assert/strict';
import {runAtlas,validateInput,ValidationError} from '../lib/orchestrator.js';
import {createServer} from '../server.js';
const docs=[{title:'A',text:'Plan A costs $100 per month. Median latency is 100 ms. Customer conversion is 4%.'},{title:'B',text:'Plan B pricing is $200 per month. Response time is 200 ms. Conversion is 5%.'}];
test('compare routes dependencies, evidence, analysis and output',async()=>{
  const run=await runAtlas({query:'Compare cost, latency and conversion.',documents:docs});
  assert.equal(run.route,'compare');assert.equal(run.metrics.agentCalls,5);assert.equal(run.metrics.externalCalls,0);
  assert.deepEqual(run.plan.map(t=>t.id),['planner','retrieval','research','analysis','synthesis']);
  for(const task of run.plan){assert.equal(task.status,'completed');assert.ok(task.durationMs>=0);for(const dep of task.dependsOn)assert.ok(run.plan.findIndex(t=>t.id===dep)<run.plan.indexOf(task));}
  assert.ok(run.analysis.observations.length>1);assert.equal(run.report.coverage.matchedSources,2);
  for(const item of run.report.findings)assert.ok(docs.some(doc=>doc.text.includes(item.quote)));
  assert.ok(run.trace.every(t=>t.tool&&t.input&&t.output));
});
test('decimal observations preserve original values and source text',async()=>{
  const run=await runAtlas({query:'Compare conversion rate',documents:[{title:'Pilot',text:'Conversion rate was 4.8%. Median response time was 1.25 seconds.'}]});
  assert.ok(run.report.observations.some(item=>item.values.includes('4.8%')));
  assert.ok(run.report.findings.some(item=>item.quote.includes('4.8%')));
});
test('answer mode has no fake research or analysis',async()=>{
  const run=await runAtlas({query:'What is latency?',documents:docs,mode:'answer'});
  assert.deepEqual(run.plan.map(t=>t.id),['planner','retrieval','synthesis']);assert.equal(run.analysis,null);
});
test('research expands synonyms and includes corpus evidence',async()=>{
  const run=await runAtlas({query:'Research expenses.',documents:docs,mode:'research'});
  assert.ok(run.evidence.some(e=>e.text.includes('$200')));assert.equal(run.metrics.agentCalls,4);
});
test('unknown query does not invent evidence',async()=>{
  const run=await runAtlas({query:'Tell me about zebras.',documents:docs,mode:'answer'});
  assert.equal(run.report.headline,'Insufficient evidence');assert.deepEqual(run.report.findings,[]);
});
test('validates object, query, source and mode limits',()=>{
  for(const input of [null,{query:'x',documents:docs},{query:'Something',documents:[]},{query:'Something',documents:[{title:'A',text:'short'}]},{query:'Something',documents:docs,mode:'bad'}])assert.throws(()=>validateInput(input),ValidationError);
});
test('local HTTP serves app and validates real API',async()=>{
  const server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try{
    const url='http://127.0.0.1:'+server.address().port;
    const page=await fetch(url);assert.equal(page.status,200);assert.match(await page.text(),/Atlas Agents/);
    const script=await fetch(url+'/app.js');assert.equal(script.status,200);
    const post=payload=>fetch(url+'/api/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    assert.equal((await fetch(url+'/api/run')).status,405);
    const run=await post({query:'Compare cost and latency.',documents:docs});
    assert.equal(run.status,200);assert.equal((await run.json()).status,'completed');
    assert.equal((await post({query:'x'})).status,400);
    assert.equal((await fetch(url+'/api/run',{method:'POST',body:'x'})).status,415);
    assert.equal((await post({query:'Q'.repeat(300000),documents:docs})).status,413);
  }finally{await new Promise(r=>server.close(r));}
});
