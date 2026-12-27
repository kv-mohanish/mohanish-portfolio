import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleTraces, validateTraces,summarize,traceCost,percentile,filterTraces,evaluate,alertSummary,timeline,defaultRules} from '../src/core.mjs';
const base={id:'one',timestamp:'2026-12-01T00:00:00Z',model:'Atlas Pro',workflow:'Test',status:'success',latencyMs:500,inputTokens:1000,outputTokens:500,inputCostPerMillion:2,outputCostPerMillion:4,qualityScore:.9};
test('sample deterministic, valid, incident statuses and scores',()=>{
 assert.deepEqual(sampleTraces(),sampleTraces());assert.equal(validateTraces(sampleTraces()).length,96);
 assert.ok(sampleTraces().some(t=>t.status==='timeout'));assert.ok(sampleTraces().some(t=>t.qualityScore===null));
});
test('validates import and rejects missing, malformed and duplicate values',()=>{
 assert.equal(validateTraces({traces:[base]})[0].timestamp,'2026-12-01T00:00:00.000Z');
 for(const record of [{...base,latencyMs:-1},{...base,qualityScore:2},{...base,timestamp:'abc'},{...base,inputTokens:1.5},{...base,status:'unknown'}])assert.throws(()=>validateTraces([record]));
 assert.throws(()=>validateTraces([base,{...base,id:' one '}]));
 assert.throws(()=>validateTraces([]));assert.throws(()=>validateTraces({}));
});
test('cost, P95, errors and mean quality exclude missing scores',()=>{
 let traces=[base,{...base,id:'two',latencyMs:1600,qualityScore:null,status:'error'}],s=summarize(traces);
 assert.equal(traceCost(base),.004);assert.equal(s.cost,.008);assert.equal(s.p95,1600);assert.equal(s.quality,.9);assert.equal(s.evaluated,1);assert.equal(s.errorRate,.5);assert.equal(s.tokens,3000);
 assert.equal(percentile([1,4,9,10],.95),10);assert.equal(summarize([]).quality,null);
});
test('filter dimensions compose and search is case-insensitive',()=>{
 assert.equal(filterTraces([base],{model:'Atlas Pro',status:'success',search:'ONE'}).length,1);
 assert.equal(filterTraces([base],{workflow:'Other'}).length,0);
});
test('rules identify missing scores as unscored and thresholds recalculate',()=>{
 assert.deepEqual(evaluate({...base,qualityScore:null}).map(r=>r.pass),[true,true,true,null]);
 assert.equal(evaluate(base,{...defaultRules,maxLatency:100})[1].pass,false);
 assert.equal(alertSummary([base],{...defaultRules,maxLatency:100})[0].active,true);
 assert.equal(alertSummary([],defaultRules).some(r=>r.active),false);
});
test('timeline bucket totals match input including same timestamp',()=>{
 const traces=sampleTraces(12);assert.equal(timeline(traces).reduce((sum,b)=>sum+b.count,0),12);
 assert.equal(timeline([base,{...base,id:'two'}]).reduce((sum,b)=>sum+b.count,0),2);assert.deepEqual(timeline([]),[]);
});
