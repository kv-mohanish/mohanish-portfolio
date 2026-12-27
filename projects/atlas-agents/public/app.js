import {scenarios} from './scenarios.js';
const el=id=>document.getElementById(id);
const icons={planner:'◈',retrieval:'⌕',research:'⌘',analysis:'▥',synthesis:'▤'};
let current=null,busy=false;
const create=(tag,text,className)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;};
function announce(text,error=false){el('message').textContent=text;el('message').className=error?'error':'';}
function updateSourceCount(){
  const cards=[...el('documents').children];
  cards.forEach((card,i)=>{
    card.querySelector('.doc-id').textContent='S'+(i+1);
    card.querySelector('.doc-title').setAttribute('aria-label','Source '+(i+1)+' title');
    card.querySelector('.doc-text').setAttribute('aria-label','Source '+(i+1)+' text');
    card.querySelector('button').disabled=cards.length===1||busy;
  });
  el('source-count').textContent='('+cards.length+'/16)';
  el('add-source').disabled=cards.length===16||busy;
}
function addSource(doc={title:'',text:''}){
  const wrapper=create('div',undefined,'doc');
  const heading=create('div',undefined,'doc-head');
  heading.append(create('span',undefined,'doc-id'));
  const remove=create('button','Remove','ghost');remove.type='button';
  remove.addEventListener('click',()=>{if(!busy&&el('documents').children.length>1){wrapper.remove();updateSourceCount();}});
  heading.append(remove);
  const title=create('input');title.type='text';title.className='doc-title';title.maxLength=100;title.placeholder='Source title';title.value=doc.title;
  const text=create('textarea');text.className='doc-text';text.rows=4;text.maxLength=8000;text.placeholder='Source text';text.value=doc.text;
  wrapper.append(heading,title,text);el('documents').append(wrapper);updateSourceCount();
}
function loadPreset(key){
  const data=scenarios[key];el('query').value=data.query;el('mode').value=data.mode;el('documents').replaceChildren();
  data.documents.forEach(addSource);announce('');clearResult();
}
function emptyCard(icon,title,description){
  const div=create('div',undefined,'empty-card');div.append(create('span',icon),create('b',title),create('p',description));return div;
}
function clearResult(){
  current=null;el('download').disabled=true;el('state').textContent='AWAITING INPUT';el('trace-count').textContent='0 EVENTS';
  el('task-graph').replaceChildren(emptyCard('⌘','Ready to orchestrate','Run a mission to see selected agents and execution order.'));
  el('trace-list').replaceChildren(emptyCard('⌁','No events yet','Trace events appear after execution.'));
  el('report-content').replaceChildren(emptyCard('▤','Your evidence brief will appear here','Every finding is tied to a source passage.'));
  for(const id of ['agent-count','duration','external'])el(id).textContent='—';
}
function setBusy(value){
  busy=value;for(const id of ['query','preset','mode','run','reset'])el(id).disabled=value;
  for(const input of el('documents').querySelectorAll('input,textarea'))input.disabled=value;
  updateSourceCount();
}
function showResult(run){
  current=run;el('state').textContent='COMPLETE · '+run.route.toUpperCase();el('trace-count').textContent=run.trace.length+' EVENTS';
  el('task-graph').replaceChildren();el('trace-list').replaceChildren();
  for(const task of run.plan){
    const node=create('div',undefined,'task-node');
    node.append(create('span',icons[task.id]||'•','node-icon'));
    const body=create('div',undefined,'node-body');
    const dependency=task.dependsOn.length?' · after '+task.dependsOn.join(', '):'';
    body.append(create('b',task.label),create('small',task.tool+dependency));
    node.append(body,create('span','✓ '+task.durationMs.toFixed(2)+'ms','node-time'));el('task-graph').append(node);
  }
  for(const item of run.trace){
    const entry=create('article',undefined,'trace-entry');const top=create('div',undefined,'trace-top');
    top.append(create('b',icons[item.agent]+' '+item.label),create('small',item.durationMs.toFixed(2)+'ms'));
    entry.append(top,create('code',item.tool+'()'),create('p',item.output));
    const details=create('details');details.append(create('summary','Tool input · '+new Date(item.timestamp).toLocaleTimeString()),create('pre',JSON.stringify(item.input,null,2)));
    entry.append(details);el('trace-list').append(entry);
  }
  el('agent-count').textContent=run.metrics.agentCalls;el('duration').textContent=run.metrics.durationMs.toFixed(1)+'ms';el('external').textContent=run.metrics.externalCalls;
  const report=run.report,content=el('report-content');content.replaceChildren();
  content.append(create('h3',report.headline),create('p',report.summary,'report-summary'));
  const meta=create('div',undefined,'report-meta');
  meta.append(create('span',report.coverage.matchedSources+'/'+report.coverage.totalSources+' SOURCES MATCHED','tag'),create('span',run.metrics.indexedPassages+' INDEXED PASSAGES','tag'),create('span','DETERMINISTIC LOCAL','tag'));content.append(meta);
  if(report.findings.length){
    const findings=create('div',undefined,'findings');
    for(const item of report.findings){const card=create('article',undefined,'finding'),title=create('h4',item.source);title.append(create('span','['+item.citation+']','citation'));card.append(title,create('blockquote',item.quote));findings.append(card);}
    content.append(findings);
  }
  if(report.observations.length){
    content.append(create('h4','Numerical observations (unverified source values)'));
    const ul=create('ul',undefined,'observations');
    for(const item of report.observations){ul.append(create('li','['+item.citation+'] '+item.values.join(' · ')+' — '+item.quote));}content.append(ul);
  }
  content.append(create('h4','Limitations'));
  const limits=create('ul',undefined,'limitations');for(const limit of report.limitations)limits.append(create('li',limit));content.append(limits);
  el('download').disabled=false;
}
async function runMission(){
  if(busy)return;
  const docs=[...el('documents').children].map(card=>({title:card.querySelector('.doc-title').value,text:card.querySelector('.doc-text').value}));
  const query=el('query').value.trim();
  if(query.length<5){announce('Enter an objective of at least five characters.',true);return;}
  if(docs.some(d=>!d.title.trim()||d.text.trim().length<15)){announce('Each source needs a title and at least 15 characters of text.',true);return;}
  clearResult();setBusy(true);el('state').textContent='EXECUTING';announce('Agents are executing the mission on the local engine…');
  try{
    const resp=await fetch('/api/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,documents:docs,mode:el('mode').value}),signal:AbortSignal.timeout(20000)});
    const json=await resp.json();
    if(!resp.ok)throw Error(json.error||'Request failed.');
    showResult(json);announce('Mission complete. Review the graph, trace and evidence report.');
  }catch(error){
    el('state').textContent='FAILED';announce(error.message,true);
  }finally{setBusy(false);}
}
el('preset').addEventListener('change',e=>loadPreset(e.target.value));
el('add-source').addEventListener('click',()=>{if(!busy&&el('documents').children.length<16)addSource({title:'Source '+(el('documents').children.length+1),text:''});});
el('run').addEventListener('click',runMission);
el('reset').addEventListener('click',()=>loadPreset(el('preset').value));
el('download').addEventListener('click',()=>{if(!current)return;const url=URL.createObjectURL(new Blob([JSON.stringify(current,null,2)],{type:'application/json'}));const anchor=document.createElement('a');anchor.href=url;anchor.download='atlas-mission-'+current.id.slice(0,8)+'.json';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
for(const link of document.querySelectorAll('.nav-item'))link.addEventListener('click',()=>{document.querySelector('.nav-item.active')?.classList.remove('active');link.classList.add('active');});
loadPreset('product');
