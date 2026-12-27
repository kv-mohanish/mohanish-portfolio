import {performance} from 'node:perf_hooks';
import {randomUUID} from 'node:crypto';

const STOP=new Set('a an the is are am was were be been being this that it its in on of to for with and or but from as by at not what which how why who would could should i me my you your we our can will do does did about please tell find summarize analyse analyze compare research'.split(' '));
const GROUPS=[['cost','price','pricing','budget','expense','expenses','fees'],['time','latency','speed','response','duration','delay'],['customer','user','users','customers','client','clients'],['risk','risks','issue','issues','problem','problems','blocker','blockers'],['revenue','sales','income','turnover'],['conversion','conversions','convert','rate'],['security','privacy','compliance','protection'],['hiring','recruiting','recruitment','talent','staff'],['performance','quality','accuracy','metrics','results'],['recommend','recommendation','options','decision','tradeoff','tradeoffs']];
const LABELS={
  planner:{label:'Planner / Router',tool:'route_task',detail:'Classify objective and build dependency plan'},
  retrieval:{label:'Retrieval Agent',tool:'lexical_search',detail:'Search the supplied evidence corpus'},
  research:{label:'Research Agent',tool:'expand_query',detail:'Explore related terms and diversify sources'},
  analysis:{label:'Analysis Agent',tool:'inspect_evidence',detail:'Extract numerical observations and coverage'},
  synthesis:{label:'Synthesis Agent',tool:'compose_report',detail:'Compose a grounded, cited report'}
};
export class ValidationError extends Error {}
function words(text){return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).filter(w=>w.length>1&&!STOP.has(w));}
function distinct(values){return [...new Set(values)];}
function sentences(text){
  // Split at sentence terminators followed by whitespace, not decimal points.
  const parts=text.split(/(?<=[.!?])\s+|\n+/u).map(s=>s.trim()).filter(Boolean);
  const passages=[];
  for(const part of parts){
    let remaining=part;
    while(remaining.length>1500){
      const boundary=remaining.lastIndexOf(' ',1500);
      const cut=boundary>0?boundary:1500;
      passages.push(remaining.slice(0,cut));remaining=remaining.slice(cut).trimStart();
    }
    if(remaining)passages.push(remaining);
  }
  return passages;
}
export function validateInput(payload){
  if(!payload||typeof payload!=='object'||Array.isArray(payload))throw new ValidationError('Provide a JSON object.');
  const {query,documents,mode='auto'}=payload;
  if(typeof query!=='string'||query.trim().length<5||query.length>1000)throw new ValidationError('Objective must contain 5–1,000 characters.');
  if(!Array.isArray(documents)||documents.length<1||documents.length>16)throw new ValidationError('Supply 1–16 source documents.');
  if(!['auto','research','compare','answer'].includes(mode))throw new ValidationError('Unsupported workflow mode.');
  const normalized=documents.map((doc,index)=>{
    if(!doc||typeof doc.title!=='string'||typeof doc.text!=='string'||!doc.title.trim()||doc.title.length>100||doc.text.trim().length<15||doc.text.length>8000)throw new ValidationError('Document '+(index+1)+' requires a title (1–100 characters) and text (15–8,000).');
    return {id:'S'+(index+1),title:doc.title.trim(),text:doc.text.trim()};
  });
  if(normalized.reduce((n,d)=>n+d.text.length,0)>80000)throw new ValidationError('Total corpus must be under 80,000 characters.');
  return {query:query.trim(),documents:normalized,mode};
}
function plan(query,mode){
  const objective=mode!=='auto'?mode:/\b(compare|versus|vs\.?|trade.?off|rank|difference|cost|budget|evaluate|analy[sz]e)\b/i.test(query)?'compare':/\b(research|investigate|summari[sz]e|explore|assess|insights|risks|recommend)\b/i.test(query)?'research':'answer';
  const tasks=[
    {id:'planner',dependsOn:[]},
    {id:'retrieval',dependsOn:['planner']},
    ...(objective==='answer'?[]:[{id:'research',dependsOn:['retrieval']}]),
    ...(objective==='compare'?[{id:'analysis',dependsOn:['research']}]:[]),
    {id:'synthesis',dependsOn:[objective==='compare'?'analysis':objective==='research'?'research':'retrieval']}
  ];
  return {objective,tasks:tasks.map(t=>({...t,...LABELS[t.id]})),reason:'Selected '+objective+' workflow '+(mode==='auto'?'from objective keywords.':'from explicit workflow mode.')};
}
function chunkDocuments(docs){
  const chunks=[];
  for(const doc of docs){
    const parts=sentences(doc.text);
    for(let i=0;i<parts.length;i++){
      const text=parts[i];
      chunks.push({id:doc.id+'-'+(i+1),sourceId:doc.id,title:doc.title,text,terms:words(text)});
    }
  }
  return chunks;
}
function rank(chunks,queryTerms,limit=8){
  const terms=distinct(queryTerms);
  const df=new Map(terms.map(t=>[t,chunks.filter(c=>c.terms.includes(t)).length]));
  const results=chunks.map(c=>{
    const counts=new Map();
    for(const term of c.terms)counts.set(term,(counts.get(term)||0)+1);
    const matching=terms.filter(t=>counts.has(t));
    const score=matching.reduce((sum,term)=>sum+(Math.log(1+(chunks.length-df.get(term)+.5)/(df.get(term)+.5)))*(counts.get(term)/(counts.get(term)+1.2)),0);
    return {id:c.id,sourceId:c.sourceId,title:c.title,text:c.text,score:Number(score.toFixed(4)),matches:matching};
  }).filter(c=>c.score>0).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  return results.slice(0,limit);
}
function expand(terms){
  const result=distinct(terms.flatMap(term=>[term,...GROUPS.filter(g=>g.includes(term)).flat()]));
  return result.slice(0,40);
}
function mergeEvidence(initial,expanded,limit=10){
  const map=new Map();
  for(const item of [...initial,...expanded]){
    const prev=map.get(item.id);
    if(!prev||item.score>prev.score)map.set(item.id,item);
  }
  const sorted=[...map.values()].sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  // Prefer the highest-ranking hit from each source before duplicates.
  const sourceSeen=new Set(),first=[],rest=[];
  for(const item of sorted)(sourceSeen.has(item.sourceId)?rest:first).push(item),sourceSeen.add(item.sourceId);
  return [...first,...rest].slice(0,limit);
}
function inspect(evidence,docCount){
  const facts=[];
  for(const item of evidence){
    const matches=item.text.match(/(?:[$₹€£]\s*)?\b\d[\d,]*(?:\.\d+)?\s*(?:%|ms\b|seconds?\b|minutes?\b|hours?\b|days?\b|months?\b|years?\b|million\b|billion\b|LPA\b|INR\b|USD\b|users?\b|customers?\b|tickets?\b|orders?\b|requests?\b)?/gi)||[];
    if(matches.length)facts.push({citation:item.id,values:matches.map(x=>x.trim()).slice(0,8),quote:item.text});
  }
  const coverage=distinct(evidence.map(x=>x.sourceId)).length;
  const terms=new Map();
  for(const item of evidence)for(const t of words(item.text))terms.set(t,(terms.get(t)||0)+1);
  return {observations:facts,coverage:{matchedSources:coverage,totalSources:docCount},topTerms:[...terms].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,6).map(([term,count])=>({term,count}))};
}
function synthesize(query,objective,evidence,analysis,docCount){
  if(!evidence.length)return {headline:'Insufficient evidence',summary:'No source passages matched the objective. Try more specific terms or add relevant documents.',findings:[],observations:[],coverage:{matchedSources:0,totalSources:docCount},limitations:['The local corpus does not support an answer. No information was invented.']};
  const coverage=analysis?.coverage??{matchedSources:distinct(evidence.map(x=>x.sourceId)).length,totalSources:docCount};
  return {
    headline:objective==='compare'?'Evidence comparison':objective==='research'?'Evidence brief':'Source-grounded answer',
    summary:'Found '+evidence.length+' relevant passage'+(evidence.length===1?'':'s')+' across '+coverage.matchedSources+' of '+docCount+' supplied sources. The report quotes retrieved evidence rather than generating unsupported conclusions.',
    findings:evidence.slice(0,6).map(item=>({source:item.title,citation:item.id,quote:item.text,matchedTerms:item.matches})),
    observations:analysis?.observations??[],coverage,
    limitations:['Lexical retrieval can miss paraphrases and context.','Numbers are quoted from passages, not verified or normalized into a ranking.','No external research or LLM inference occurred in deterministic mode.']
  };
}
export async function runAtlas(raw){
  const input=validateInput(raw),started=performance.now(),id=randomUUID();
  const trace=[],states={},context={};
  const execute=async (task,fn,inputInfo)=>{
    const start=performance.now(),timestamp=new Date().toISOString();
    states[task.id]={status:'running',startedAt:timestamp};
    try{
      const value=await fn(),durationMs=Number((performance.now()-start).toFixed(2));
      states[task.id]={status:'completed',startedAt:timestamp,finishedAt:new Date().toISOString(),durationMs};
      trace.push({agent:task.id,label:task.label,tool:task.tool,status:'completed',timestamp,durationMs,input:inputInfo,output:value.summary});
      return value.data;
    }catch(error){
      states[task.id]={status:'failed',startedAt:timestamp,error:'Execution failed.'};
      trace.push({agent:task.id,label:task.label,tool:task.tool,status:'failed',timestamp,durationMs:Number((performance.now()-start).toFixed(2)),input:inputInfo,output:'Execution failed.'});
      throw error;
    }
  };
  const planned=await execute({id:'planner',...LABELS.planner},()=>{const p=plan(input.query,input.mode);return {data:p,summary:p.reason+' '+p.tasks.length+' tasks.'};},{objective:input.query,requestedMode:input.mode});
  const chunks=chunkDocuments(input.documents),terms=distinct(words(input.query));
  const tasks=planned.tasks.filter(t=>t.id!=='planner');
  for(const task of tasks){
    if(task.dependsOn.some(id=>states[id]?.status!=='completed'))throw Error('Dependency incomplete');
    if(task.id==='retrieval'){
      context.evidence=await execute(task,()=>{const data=rank(chunks,terms);return {data,summary:'Retrieved '+data.length+' matching passages from '+chunks.length+' indexed passages.'};},{terms,documentCount:input.documents.length});
    }else if(task.id==='research'){
      const expanded=expand(terms);
      context.evidence=await execute(task,()=>{const data=mergeEvidence(context.evidence,rank(chunks,expanded,12));return {data,summary:'Expanded '+terms.length+' terms to '+expanded.length+' and retained '+data.length+' diverse passages.'};},{expandedTerms:expanded,existingHits:context.evidence.length});
    }else if(task.id==='analysis'){
      context.analysis=await execute(task,()=>{const data=inspect(context.evidence,input.documents.length);return {data,summary:'Extracted '+data.observations.length+' passages containing numerical mentions; matched '+data.coverage.matchedSources+' sources.'};},{evidenceCount:context.evidence.length});
    }else if(task.id==='synthesis'){
      context.report=await execute(task,()=>{const data=synthesize(input.query,planned.objective,context.evidence,context.analysis,input.documents.length);return {data,summary:'Prepared '+data.findings.length+' cited findings; '+data.headline+'.'};},{evidenceCount:context.evidence.length});
    }
  }
  return {id,mode:'deterministic-local',status:'completed',objective:input.query,route:planned.objective,plan:planned.tasks.map(t=>({...t,...states[t.id]})),trace,report:context.report,analysis:context.analysis??null,evidence:context.evidence,metrics:{documents:input.documents.length,indexedPassages:chunks.length,agentCalls:trace.length,externalCalls:0,durationMs:Number((performance.now()-started).toFixed(2))}};
}
