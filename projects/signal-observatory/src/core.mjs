/** Deterministic, browser-only observability analytics. No services or credentials. */
export const MAX_TRACES = 10000;
const finite = n => typeof n === 'number' && Number.isFinite(n);
function requireField(test, index, key) {
  if (!test) throw new Error(`Trace ${index+1}: invalid ${key}`);
}
export function validateTraces(input) {
  const array = Array.isArray(input) ? input : input && input.traces;
  if (!Array.isArray(array) || !array.length || array.length > MAX_TRACES)
    throw new Error(`Provide 1–${MAX_TRACES.toLocaleString()} traces as an array or {traces: [...]}.`);
  const seen = new Set();
  return array.map((v,i) => {
    requireField(v && typeof v === 'object',i,'record');
    for(const k of ['id','model','workflow']) requireField(typeof v[k] === 'string' && v[k].trim().length > 0 && v[k].length <= 120,i,k);
    requireField(!seen.has(v.id.trim()),i,'duplicate id'); seen.add(v.id.trim());
    requireField(typeof v.timestamp === 'string' && Number.isFinite(Date.parse(v.timestamp)),i,'timestamp');
    requireField(['success','error','timeout'].includes(v.status),i,'status');
    for (const k of ['latencyMs','inputTokens','outputTokens','inputCostPerMillion','outputCostPerMillion']) {
      requireField(finite(v[k]) && v[k]>=0 && v[k]<=1e9,i,k);
    }
    requireField(Number.isInteger(v.inputTokens)&&Number.isInteger(v.outputTokens),i,'token counts');
    requireField(v.qualityScore == null || finite(v.qualityScore) && v.qualityScore>=0 && v.qualityScore<=1,i,'qualityScore (0–1 or null)');
    const optional = k => typeof v[k] === 'string' ? v[k].slice(0,10000) : '';
    return {id:v.id.trim(), model:v.model.trim(),workflow:v.workflow.trim(), timestamp:new Date(v.timestamp).toISOString(),
      status:v.status,latencyMs:v.latencyMs,inputTokens:v.inputTokens,outputTokens:v.outputTokens,inputCostPerMillion:v.inputCostPerMillion,
      outputCostPerMillion:v.outputCostPerMillion,qualityScore:v.qualityScore??null,input:optional('input'),output:optional('output'),error:optional('error')};
  });
}
export const traceCost = t => (t.inputTokens*t.inputCostPerMillion+t.outputTokens*t.outputCostPerMillion)/1e6;
export function percentile(values,p){
 const s=[...values].sort((a,b)=>a-b); return s.length?s[Math.max(0,Math.ceil(p*s.length)-1)]:null;
}
export function mean(values){return values.length?values.reduce((a,b)=>a+b,0)/values.length:null;}
export function summarize(traces){
 const quality=traces.map(t=>t.qualityScore).filter(v=>v!=null);
 return {count:traces.length, p95:percentile(traces.map(t=>t.latencyMs),.95),avgLatency:mean(traces.map(t=>t.latencyMs)),
   errorRate:traces.length?traces.filter(t=>t.status!=='success').length/traces.length:null,
   cost:traces.reduce((a,t)=>a+traceCost(t),0),tokens:traces.reduce((a,t)=>a+t.inputTokens+t.outputTokens,0),
   quality:mean(quality),evaluated:quality.length};
}
export function filterTraces(traces,f={}){
 const search=(f.search||'').trim().toLowerCase();
 return traces.filter(t=> (!f.model||f.model===t.model)&&(!f.workflow||f.workflow===t.workflow)&&(!f.status||f.status===t.status)
 &&(!search||[t.id,t.model,t.workflow].some(v=>v.toLowerCase().includes(search))));
}
export const defaultRules = {maxLatency:2000,maxCost:0.025,minQuality:0.8,maxErrorRate:0.05};
export function evaluate(t,r=defaultRules){
 return [{name:'Request completed',pass:t.status==='success',actual:t.status},
 {name:'Latency within budget',pass:t.latencyMs<=r.maxLatency,actual:t.latencyMs},
 {name:'Cost within budget',pass:traceCost(t)<=r.maxCost,actual:traceCost(t)},
 {name:'Quality meets target',pass:t.qualityScore==null?null:t.qualityScore>=r.minQuality,actual:t.qualityScore}];
}
export function alertSummary(traces,r=defaultRules){
 const s=summarize(traces);
 const row=(name,metric,target,comparison,unit)=>({name,metric,target,comparison,unit,active:metric!=null&&(comparison==='above'?metric>target:metric<target)});
 return [row('P95 latency',s.p95,r.maxLatency,'above','ms'),row('Error rate',s.errorRate,r.maxErrorRate,'above','%'),
 row('Mean quality',s.quality,r.minQuality,'below','%'),row('Cost per trace',traces.length?s.cost/traces.length:null,r.maxCost,'above','$')];
}
export function timeline(traces,segments=12){
 if(!traces.length)return [];
 const times=traces.map(t=>Date.parse(t.timestamp)), start=Math.min(...times),end=Math.max(...times);
 const width=Math.max(1,Math.ceil((end-start+1)/segments)), buckets=Array.from({length:segments},(_,i)=>({time:start+i*width,traces:[]}));
 traces.forEach(t=>buckets[Math.min(segments-1,Math.floor((Date.parse(t.timestamp)-start)/width))].traces.push(t));
 return buckets.map(b=>({time:b.time,...summarize(b.traces)}));
}
/** Reproducible artificial traces; fake model names and illustrative rates. */
export function sampleTraces(count=96){
 let seed=293, random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
 const models=[['Aurora Mini',.25,1],['Atlas Pro',2.5,10],['Lumen Fast',.15,.6]];
 const workflows=['RAG assistant','Agent planner','Document extraction','Support triage'];
 const start=Date.UTC(2026,11,26,8);
 return Array.from({length:count},(_,i)=>{
   const [model,rateIn,rateOut]=models[i%3],workflow=workflows[i%4],incident=i>=71&&i<=80;
   const status=(incident&&random()<.45)||i%29===0?'timeout':i%23===0?'error':'success';
   const latencyMs=Math.round(420+random()*1050+(model==='Atlas Pro'?380:0)+(incident?1200:0));
   return {id:`sgn_${(1400+i).toString(16)}`,timestamp:new Date(start+i*1800000).toISOString(),model,workflow,status,latencyMs,
     inputTokens:Math.round(140+random()*2600),outputTokens:Math.round(35+random()*900),inputCostPerMillion:rateIn,outputCostPerMillion:rateOut,
     qualityScore:status==='success'?Math.round((.71+random()*.28)*100)/100:null,
     input:`Synthetic example · ${workflow}: sample request #${i+1}`,output:status==='success'?`Synthetic response #${i+1}. No real LLM call made.`:'',
     error:status==='success'?'':status==='timeout'?'Simulated upstream timeout':'Simulated validation failure'};
 });
}
