import {sampleTraces,validateTraces,summarize,filterTraces,traceCost,evaluate,alertSummary,timeline,defaultRules} from './core.mjs';
const el=id=>document.getElementById(id);
const escape=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const integer=v=>v==null?'—':Math.round(v).toLocaleString('en-US');
const pct=v=>v==null?'—':(v*100).toFixed(1)+'%';
const money=v=>v==null?'—':'$'+v.toFixed(v<.1?4:2);
const ms=v=>v==null?'—':integer(v)+' ms';
const shortTime=t=>new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'UTC'});
let traces=sampleTraces(),source='sample',rules={...defaultRules},page=0,selected=[],toastTimer;
const pageSize=10;
function toast(message){
 el('toast').textContent=message;el('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el('toast').classList.remove('show'),4500);
}
function updateSource(){
 const tag=el('source-tag');
 tag.innerHTML='<span class="dot amber"></span> '+(source==='sample'?'SYNTHETIC DATA':'IMPORTED JSON');
}
function updateOptions(){
 for(const [id,key,label] of [['model','model','All models'],['workflow','workflow','All workflows']]){
   el(id).replaceChildren(new Option(label,''));
   [...new Set(traces.map(t=>t[key]))].sort().forEach(value=>el(id).add(new Option(value,value)));
 }
 el('status').value='';el('search').value='';page=0;
}
function ruleFields(){
 el('rule-latency').value=rules.maxLatency;el('rule-cost').value=rules.maxCost;el('rule-quality').value=rules.minQuality*100;el('rule-errors').value=rules.maxErrorRate*100;
}
function render(){
 selected=filterTraces(traces,{model:el('model').value,workflow:el('workflow').value,status:el('status').value,search:el('search').value});
 selected.sort((a,b)=>b.timestamp.localeCompare(a.timestamp));
 const s=summarize(selected);
 el('metric-grid').innerHTML=[
   ['Requests','≋',integer(s.count),integer(s.tokens)+' total tokens'],
   ['P95 latency','◷',ms(s.p95),'Mean: '+ms(s.avgLatency)],
   ['Error rate','△',pct(s.errorRate),s.count?integer(selected.filter(t=>t.status!=='success').length)+' failed / timed out':'No matching requests'],
   ['Estimated spend','$',money(s.cost),'Mean quality: '+pct(s.quality)+' · '+s.evaluated+' scored']
 ].map(([label,icon,value,sub])=>`<article class="metric"><div class="metric-head"><span>${label}</span><span class="metric-icon">${icon}</span></div><div class="metric-value">${value}</div><div class="metric-sub">${sub}</div></article>`).join('');
 chart(selected);distribution(selected);table();alerts(selected);evals(selected);
}
function chart(items){
 const data=timeline(items);
 if(!data.length){el('latency-chart').innerHTML='<p class="empty">No request data for this selection.</p>';el('chart-note').textContent='';return;}
 const w=640,h=235,left=48,right=20,top=14,bottom=35,plotW=w-left-right,plotH=h-top-bottom;
 const max=Math.max(1000,Math.ceil(Math.max(rules.maxLatency,...data.map(b=>b.p95||0))/1000)*1000);
 const x=i=>left+i*plotW/(data.length-1),y=v=>top+plotH*(1-v/max);
 const coords=data.map((b,i)=>b.p95==null?null:[x(i),y(b.p95)]);
 const groups=[];let curr=[];
 for(const p of coords){if(p)curr.push(p);else if(curr.length){groups.push(curr);curr=[];}}if(curr.length)groups.push(curr);
 let paths=groups.map(g=>{const d=g.map((p,i)=>(i?'L':'M')+p.join(',')).join(' ');return `<path d="${d}" fill="none" stroke="#48e2c4" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;}).join('');
 const dots=coords.map((p,i)=>p?`<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#48e2c4" stroke="#0e1826" stroke-width="2"><title>${escape(shortTime(data[i].time))} UTC: ${integer(data[i].p95)} ms · ${data[i].count} requests</title></circle>`:'').join('');
 const grid=Array.from({length:5},(_,i)=>{let v=max*i/4;return `<line x1="${left}" x2="${w-right}" y1="${y(v)}" y2="${y(v)}" stroke="#23364b" stroke-dasharray="3 4"/><text x="${left-7}" y="${y(v)+4}" text-anchor="end" fill="#8799af" font-size="10">${integer(v)}</text>`;}).join('');
 const labels=[0,Math.floor(data.length/2),data.length-1].map((i,j)=>`<text x="${x(i)}" y="${h-8}" text-anchor="${['start','middle','end'][j]}" fill="#8799af" font-size="10">${escape(shortTime(data[i].time))}</text>`).join('');
 const threshold=`<line x1="${left}" x2="${w-right}" y1="${y(rules.maxLatency)}" y2="${y(rules.maxLatency)}" stroke="#f7bd6a" stroke-dasharray="7 5" opacity=".7"/>`;
 el('latency-chart').innerHTML=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Time bucket P95 latency chart, ${items.length} requests, threshold ${rules.maxLatency} milliseconds">${grid}${threshold}${paths}${dots}${labels}</svg>`;
 el('chart-note').textContent='12 equal time buckets · UTC · Dashed amber: configured latency threshold. Empty buckets are gaps.';
}
function distribution(items){
 const groups=new Map();
 items.forEach(t=>{let g=groups.get(t.model)||[];g.push(t);groups.set(t.model,g)});
 const sorted=[...groups].sort((a,b)=>b[1].length-a[1].length);
 if(!sorted.length){el('distribution').innerHTML='<p class="empty">No model data.</p>';return;}
 el('distribution').innerHTML=sorted.map(([name,group],i)=>{const s=summarize(group),share=group.length/items.length;return `<div class="distribution-row"><div class="dist-head"><b>${escape(name)}</b><small>${integer(group.length)} traces</small></div><div class="bar" aria-label="${pct(share)} of request volume"><svg viewBox="0 0 1000 7" preserveAspectRatio="none"><rect width="${share*1000}" height="7" rx="3" fill="${['#48e2c4','#719afd','#f7bd6a','#cf98fd'][i%4]}"/></svg></div><div class="dist-foot"><span>${pct(share)} of requests</span><span>${money(s.cost)}</span></div></div>`;}).join('');
}
function table(){
 const total=Math.ceil(selected.length/pageSize);page=Math.max(0,Math.min(page,Math.max(0,total-1)));
 el('trace-count').textContent=`${selected.length} of ${traces.length} traces · newest first`;
 el('trace-table').innerHTML=selected.slice(page*pageSize,(page+1)*pageSize).map((t,i)=>`<tr><td>${escape(t.id)}</td><td>${escape(t.workflow)}</td><td>${escape(t.model)}</td><td><span class="pill ${t.status}">${escape(t.status)}</span></td><td>${ms(t.latencyMs)}</td><td>${integer(t.inputTokens+t.outputTokens)}</td><td>${money(traceCost(t))}</td><td>${pct(t.qualityScore)}</td><td><button class="table-link" data-trace-index="${page*pageSize+i}" aria-label="Open trace ${escape(t.id)}">↗</button></td></tr>`).join('')||'<tr><td colspan="9" class="empty">No matching traces. Adjust the filters or import a new dataset.</td></tr>';
 el('page-count').textContent=total?`Page ${page+1} / ${total}`:'No pages';
 el('prev').disabled=page===0;el('next').disabled=page+1>=total;
}
function metrics(v,u){return u==='ms'?ms(v):u==='%'?pct(v):money(v);}
function alerts(items){
 const rows=alertSummary(items,rules);
 const html=rows.map(r=>`<div class="alert-row ${r.active?'active':''}"><span class="alert-icon">${r.active?'!':'✓'}</span><div><strong>${r.name}</strong><p>${metrics(r.metric,r.unit)} · target ${r.comparison==='above'?'≤':'≥'} ${metrics(r.target,r.unit)}</p></div><span class="alert-state">${r.metric==null?'NO DATA':r.active?'BREACH':'NORMAL'}</span></div>`).join('');
 el('alert-preview').innerHTML=html;el('full-alerts').innerHTML=html;el('nav-count').textContent=rows.filter(r=>r.active).length;
}
function evals(items){
 const names=evaluate({status:'success',latencyMs:0,inputTokens:0,outputTokens:0,inputCostPerMillion:0,outputCostPerMillion:0,qualityScore:null},rules).map(r=>r.name);
 const results=items.map(t=>evaluate(t,rules));
 el('rule-grid').innerHTML=names.map((name,i)=>{
  const evaluated=results.map(r=>r[i].pass).filter(p=>p!==null),pass=evaluated.filter(Boolean).length;
  return `<article class="rule"><strong>${name}</strong><b>${pct(evaluated.length?pass/evaluated.length:null)}</b><p>${pass}/${evaluated.length} pass · ${items.length-evaluated.length} unscored</p></article>`;
 }).join('');
}
function detail(t){
 const values=[['Workflow',t.workflow],['Model',t.model],['Status',t.status],['Timestamp',shortTime(t.timestamp)+' UTC'],['Latency',ms(t.latencyMs)],['Total tokens',integer(t.inputTokens+t.outputTokens)],['Input/output tokens',integer(t.inputTokens)+' / '+integer(t.outputTokens)],['Estimated cost',money(traceCost(t))],['Input/output $ per 1M tokens',t.inputCostPerMillion+' / '+t.outputCostPerMillion],['Supplied quality',pct(t.qualityScore)]];
 el('trace-detail').innerHTML=`<div class="eyebrow">// TRACE DETAIL</div><h2>${escape(t.id)}</h2><div class="detail-grid">${values.map(([a,b])=>`<div class="detail-cell"><span>${a}</span><strong>${escape(b)}</strong></div>`).join('')}</div><h2 class="message-label">Evaluation outcomes</h2>${evaluate(t,rules).map(r=>`<div class="eval-item"><span>${r.name}</span><strong class="${r.pass===null?'muted':r.pass?'pass':'fail'}">${r.pass===null?'NOT SCORED':r.pass?'PASS':'FAIL'}</strong></div>`).join('')}${[['Input',t.input],['Output',t.output],['Error',t.error]].filter(([,b])=>b).map(([a,b])=>`<h2 class="message-label">${a}</h2><pre>${escape(b)}</pre>`).join('')}`;
 el('trace-dialog').showModal();
}
function exportData(items){
 if(!items.length){toast('No traces to export.');return;}
 const blob=new Blob([JSON.stringify({schemaVersion:1,source:source==='sample'?'synthetic':'imported',traces:items},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='signal-traces.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast(`Exported ${items.length} traces.`);
}
function reset(){
 traces=sampleTraces();source='sample';updateOptions();updateSource();render();toast('Synthetic sample restored.');
}
['model','workflow','status','search'].forEach(id=>el(id).addEventListener(id==='search'?'input':'change',()=>{page=0;render()}));
el('clear').addEventListener('click',()=>{updateOptions();render()});
['import-nav','import-top'].forEach(id=>el(id).addEventListener('click',()=>el('file').click()));
['export-nav','export-top'].forEach(id=>el(id).addEventListener('click',()=>exportData(traces)));
el('export-filtered').addEventListener('click',()=>exportData(selected));
['reset-nav','reload-sample'].forEach(id=>el(id).addEventListener('click',reset));
el('file').addEventListener('change',async event=>{
 const file=event.target.files?.[0];if(!file)return;
 try{
  if(file.size>15*1024*1024)throw new Error('JSON file exceeds the 15 MB local import limit.');
  const imported=validateTraces(JSON.parse(await file.text()));
  traces=imported;source='imported';updateOptions();updateSource();render();toast(`Imported ${traces.length} valid traces.`);
 }catch(e){toast('Import rejected: '+e.message);}finally{event.target.value='';}
});
el('prev').addEventListener('click',()=>{page--;table()});el('next').addEventListener('click',()=>{page++;table()});
el('trace-table').addEventListener('click',event=>{const btn=event.target.closest('[data-trace-index]');if(btn)detail(selected[Number(btn.dataset.traceIndex)]);});
el('close-dialog').addEventListener('click',()=>el('trace-dialog').close());
el('rules-form').addEventListener('submit',event=>{
 event.preventDefault();
 const v=id=>Number(el(id).value);rules={maxLatency:v('rule-latency'),maxCost:v('rule-cost'),minQuality:v('rule-quality')/100,maxErrorRate:v('rule-errors')/100};
 render();toast('Thresholds updated. All alerts and evaluations recalculated.');
});
el('defaults').addEventListener('click',()=>{rules={...defaultRules};ruleFields();render();toast('Default thresholds restored.')});
function nav(){
 const hash=location.hash.slice(1)||'overview', titles={overview:'Overview',traces:'Trace explorer',evaluations:'Evaluations',alerts:'Alert simulator'};
 document.querySelectorAll('[data-nav]').forEach(a=>{a.classList.toggle('active',a.dataset.nav===hash);if(a.dataset.nav===hash)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
 el('crumb').textContent=titles[hash]||titles.overview;
}
window.addEventListener('hashchange',nav);updateOptions();updateSource();ruleFields();render();nav();
