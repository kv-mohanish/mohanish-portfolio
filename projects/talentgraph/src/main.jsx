import React, {useEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ROLES,SEED,STAGES,match,filtered,stageCounts,coverage,validateImport,exportCsv,updateStage} from './model.js';
import './styles.css';

const ICONS={
  grid:<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  brief:<><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13h18M10 13v3h4v-3"/></>,
  users:<><circle cx="9" cy="8" r="3"/><path d="M3 20v-3a6 6 0 0112 0v3M16 5a3 3 0 010 6m2 3a5 5 0 013 5"/></>,
  columns:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m6-16v16"/></>,
  settings:<><circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3m0-14-3 3m-8 8-3 3"/></>,
  search:<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
  arrow:<path d="m8 10 4 4 4-4"/>,
  export:<><path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/></>,
  upload:<><path d="M12 15V3m-4 4 4-4 4 4M4 16v5h16v-5"/></>,
  chevron:<path d="m9 18 6-6-6-6"/>,
  close:<path d="m6 6 12 12M18 6 6 18"/>,
  check:<path d="m5 12 4 4L19 6"/>,
  info:<><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9h.01"/></>,
  graph:<><circle cx="5" cy="12" r="3"/><circle cx="19" cy="5" r="3"/><circle cx="19" cy="19" r="3"/><path d="m8 11 8-5m-8 7 8 5"/></>,
  plus:<path d="M12 5v14M5 12h14"/>,
  menu:<path d="M4 6h16M4 12h16M4 18h16"/>
};
function Icon({name,size=18}){return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{ICONS[name]}</svg>}
const STORAGE='talentgraph-v1';
function load(){try{let data=JSON.parse(localStorage.getItem(STORAGE));return data?.length?validateImport(data):SEED;}catch{return SEED;}}
const stageClass=stage=>stage.toLowerCase();
function Chip({children,kind=''}){return <span className={'chip '+kind}>{children}</span>}
function RoleSelect({role,change}){return <label className="role-select"><Icon name="brief" size={17}/><span className="sr-only">Select role</span><select value={role.id} onChange={e=>change(e.target.value)}>{ROLES.map(r=><option value={r.id} key={r.id}>{r.title}</option>)}</select><Icon name="arrow" size={14}/></label>}
function Score({value}){return <div className="score" aria-label={value+' percent skill coverage'}><div className="score-track"><div style={{width:value+'%'}}/></div><strong>{value}%</strong></div>}
function App(){
  const [candidates,setCandidates]=useState(load);
  const [roleId,setRoleId]=useState(ROLES[0].id);
  const [page,setPage]=useState('Overview');
  const [query,setQuery]=useState('');
  const [stage,setStage]=useState('All');
  const [skill,setSkill]=useState('');
  const [sort,setSort]=useState('default');
  const [selected,setSelected]=useState(null);
  const [toast,setToast]=useState('');
  const [navOpen,setNavOpen]=useState(false);
  const upload=useRef(null);
  const role=ROLES.find(r=>r.id===roleId);
  const counts=useMemo(()=>stageCounts(candidates),[candidates]);
  const results=useMemo(()=>filtered(candidates,{query,stage,skill,sort,role}),[candidates,query,stage,skill,sort,role]);
  const skills=useMemo(()=>[...new Set(candidates.flatMap(c=>c.skills))].sort(),[candidates]);
  const active=candidates.find(c=>c.id===selected);
  const cover=coverage(results,role);
  const inspected=active?match(active,role):null;
  useEffect(()=>{try{localStorage.setItem(STORAGE,JSON.stringify(candidates))}catch{setToast('Could not save locally; changes remain open in this session.')}},[candidates]);
  useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToast(''),5000);return ()=>clearTimeout(timer)},[toast]);
  useEffect(()=>{function close(e){if(e.key==='Escape'){setSelected(null);setNavOpen(false)}}window.addEventListener('keydown',close);return ()=>window.removeEventListener('keydown',close)},[]);
  function navigate(p){setPage(p);setNavOpen(false)}
  function notify(message){setToast(message)}
  function move(id,newStage){setCandidates(c=>updateStage(c,id,newStage));notify('Pipeline updated manually.')}
  function download(content,name,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);notify('Export prepared.')}
  async function importFile(e){const file=e.target.files?.[0];if(!file)return;try{if(file.size>300000)throw new Error('File must be under 300 KB.');const data=validateImport(JSON.parse(await file.text()),candidates);setCandidates(c=>[...c,...data]);notify('Imported '+data.length+' synthetic profiles.')}catch(err){notify(err.message||'Could not import.')}finally{e.target.value=''}}
  const nav=[['Overview','grid'],['Candidates','users'],['Roles','brief'],['Pipeline','columns']];
  const metadata=page==='Overview'?['Talent overview','Explore role-aligned skills and coordinate thoughtful screening.']:page==='Candidates'?['Candidate workspace','Explore evidence, filter profiles and review individual skill coverage.']:page==='Roles'?['Role library','Review transparent skill requirements for each sample role.']:['Talent pipeline','Manually move sample profiles between review stages.'];
  return <div className="layout">
    <aside className={'sidebar '+(navOpen?'open':'')}>
      <div className="brand"><span className="brandmark"><Icon name="graph" size={24}/></span><div><strong>talent<span>graph</span></strong><small>INTELLIGENCE STUDIO</small></div></div>
      <div className="workspace"><span className="workspace-avatar">TG</span><div><strong>Demo workspace</strong><small>Personal sandbox</small></div><Icon name="arrow" size={14}/></div>
      <div className="nav-label">WORKSPACE</div>
      <nav>{nav.map(([p,icon])=><button key={p} className={'nav-item '+(page===p?'active':'')} onClick={()=>navigate(p)} aria-current={page===p?'page':undefined}><Icon name={icon}/>{p}{page===p&&<span className="nav-indicator"/>}</button>)}</nav>
      <div className="sidebar-footer"><div className="safe-banner"><span className="tiny-icon"><Icon name="info" size={16}/></span><strong>Human-led by design</strong><p>Skill coverage supports review. It never makes hiring decisions.</p></div><div className="developer"><span className="avatar">KV</span><span><strong>Mohanish K V</strong><small>Portfolio project</small></span></div></div>
    </aside>
    <main>
      <header className="topbar"><div className="breadcrumbs"><button className="mobile-menu icon-btn" onClick={()=>setNavOpen(!navOpen)} aria-label="Open navigation"><Icon name="menu"/></button><span>Workspace</span><Icon name="chevron" size={15}/><strong>{page}</strong></div><div className="top-actions"><span className="demo-tag"><span className="dot"/> Synthetic data</span><button className="button outline" onClick={()=>upload.current.click()}><Icon name="upload" size={15}/> Import</button><button className="button primary" onClick={()=>download(exportCsv(results,role),'talentgraph-coverage.csv','text/csv')}><Icon name="export" size={16}/> Export CSV</button></div><input type="file" ref={upload} accept="application/json,.json" hidden onChange={importFile}/></header>
      <div className="content">
        <section className="page-head"><div><div className="eyebrow"><span className="kicker-dot"/> TALENT OPERATIONS / WORKSPACE</div><h1>{metadata[0]}<span>.</span></h1><p>{metadata[1]}</p></div><RoleSelect role={role} change={setRoleId}/></section>
        {page==='Overview'&&<>
          <div className="stats-grid">
            <div className="stat"><span className="stat-icon"><Icon name="users"/></span><div className="stat-label">Talent pool</div><div className="stat-value">{candidates.length}<span> profiles</span></div><small>All fictional sample records</small></div>
            <div className="stat"><span className="stat-icon warm"><Icon name="brief"/></span><div className="stat-label">Open demo roles</div><div className="stat-value">{ROLES.length}<span> roles</span></div><small>Engineering · People · Product</small></div>
            <div className="stat"><span className="stat-icon blue"><Icon name="columns"/></span><div className="stat-label">In active review</div><div className="stat-value">{counts.Review+counts.Interview}<span> profiles</span></div><small>{counts.Review} review · {counts.Interview} interview</small></div>
          </div>
          <section className="insight-row">
            <div className="panel role-panel"><div className="panel-top"><span className="panel-label">CURRENT ROLE</span><span className="role-id">/ {role.id.toUpperCase()}</span></div><h2>{role.title}</h2><p>{role.summary}</p><span className="subtle">{role.department} · {role.location}</span><div className="skill-group"><h3>Required <small>2× weight</small></h3><div className="chips">{role.required.map(s=><Chip key={s} kind="required">{s}</Chip>)}</div><h3>Preferred <small>1× weight</small></h3><div className="chips">{role.preferred.map(s=><Chip key={s}>{s}</Chip>)}</div></div><button className="text-btn" onClick={()=>navigate('Roles')}>Explore role requirements <Icon name="chevron" size={15}/></button></div>
            <div className="panel coverage-panel"><div className="panel-top"><span className="panel-label">SKILL COVERAGE</span><Icon name="graph"/></div><h2>Skill signals</h2><p>Profiles with each listed skill · {results.length} in view</p><div className="bars">{cover.slice(0,6).map(s=><div className="bar-row" key={s.skill}><span>{s.skill}</span><div className="bar-track"><i className={s.required?'':'preferred'} style={{width:results.length?s.count/results.length*100+'%':'0%'}}/></div><b>{s.count}/{results.length}</b></div>)}</div><div className="legend"><span><i/> Required</span><span><i className="preferred"/> Preferred</span></div></div>
          </section>
        </>}
        {(page==='Overview'||page==='Candidates')&&<section className="panel table-panel"><div className="table-heading"><div><div className="panel-label">TALENT DIRECTORY</div><h2>Candidate profiles <span className="count-pill">{results.length}</span></h2><p>Coverage reflects explicitly listed skills, not a recommendation.</p></div><button className="button outline" onClick={()=>download(JSON.stringify({candidates:results},null,2),'talentgraph-profiles.json','application/json')}><Icon name="export" size={15}/> JSON</button></div><div className="filters"><label className="search"><Icon name="search"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search profiles or skills" aria-label="Search profiles or skills"/></label><label><span className="sr-only">Filter stage</span><select value={stage} onChange={e=>setStage(e.target.value)}>{['All',...STAGES].map(s=><option key={s} value={s}>{s==='All'?'All stages':s}</option>)}</select></label><label><span className="sr-only">Filter skill</span><select value={skill} onChange={e=>setSkill(e.target.value)}><option value="">All skills</option>{skills.map(s=><option key={s}>{s}</option>)}</select></label><label><span className="sr-only">Sort profiles</span><select value={sort} onChange={e=>setSort(e.target.value)}><option value="default">Original order</option><option value="coverage">Skill coverage ↓</option></select></label><button className="text-btn clear" onClick={()=>{setQuery('');setStage('All');setSkill('');setSort('default')}}>Clear</button></div>
        <div className="table-scroll"><table><thead><tr><th>PROFILE</th><th>LISTED SKILLS</th><th>ROLE COVERAGE</th><th>STAGE</th><th><span className="sr-only">Details</span></th></tr></thead><tbody>{results.map((c,i)=><tr key={c.id}><td><div className="profile"><span className={'person p'+(i%4)}>{c.id.slice(-2)}</span><div><strong>{c.label}</strong><small>{c.headline} · {c.id}</small></div></div></td><td><div className="chips table-chips">{c.skills.slice(0,3).map(s=><Chip key={s}>{s}</Chip>)}{c.skills.length>3&&<span className="more">+{c.skills.length-3}</span>}</div></td><td><Score value={match(c,role).score}/></td><td><span className={'stage '+stageClass(c.stage)}><i/>{c.stage}</span></td><td><button className="icon-btn detail" onClick={()=>setSelected(c.id)} aria-label={'Inspect '+c.label}><Icon name="chevron"/></button></td></tr>)}</tbody></table>{!results.length&&<div className="empty">No profiles match these filters. Try clearing them.</div>}</div>
        <div className="table-footer"><span>Showing {results.length} of {candidates.length} profiles</span><span><Icon name="info" size={15}/> Scores are deterministic skill coverage, not suitability.</span></div></section>}
        {page==='Roles'&&<div className="role-cards">{ROLES.map(r=><article className={'panel role-card '+(r.id===roleId?'chosen':'')} key={r.id}><span className="panel-label">{r.department.toUpperCase()}</span><h2>{r.title}</h2><p>{r.summary}</p><p className="subtle">{r.location}</p><h3>Required skills</h3><div className="chips">{r.required.map(s=><Chip key={s} kind="required">{s}</Chip>)}</div><h3>Preferred skills</h3><div className="chips">{r.preferred.map(s=><Chip key={s}>{s}</Chip>)}</div><button className="button primary" onClick={()=>{setRoleId(r.id);navigate('Candidates')}}>Inspect coverage <Icon name="chevron" size={15}/></button></article>)}</div>}
        {page==='Pipeline'&&<><div className="pipeline-note"><Icon name="info"/> Every stage update is a manual action. Coverage scores never change stages automatically.</div><div className="kanban">{STAGES.map(s=><section className="column" key={s}><header><span className={'stage '+stageClass(s)}><i/>{s}</span><span>{counts[s]}</span></header>{candidates.filter(c=>c.stage===s).map(c=><article className="pipeline-card" key={c.id}><span className="panel-label">{c.id}</span><h3>{c.label}</h3><p>{c.headline}</p><Score value={match(c,role).score}/><label className="sr-only" htmlFor={'stage-'+c.id}>Move {c.label}</label><select id={'stage-'+c.id} value={c.stage} onChange={e=>move(c.id,e.target.value)}>{STAGES.map(x=><option key={x}>{x}</option>)}</select><button className="text-btn" onClick={()=>setSelected(c.id)}>Review evidence <Icon name="chevron" size={15}/></button></article>)}{counts[s]===0&&<p className="empty-column">No profiles in this stage.</p>}</section>)}</div></>}
        <footer className="footer"><span>TalentGraph © 2026 · A portfolio experiment by KV</span><span>Browser-only demo · <button onClick={()=>download(JSON.stringify({candidates:SEED.slice(0,1).map(c=>({...c,id:'TG-IMPORT-01'}))},null,2),'talentgraph-import-template.json','application/json')}>Import template</button> · <button onClick={()=>{if(window.confirm('Reset the synthetic workspace and discard local changes?')){setCandidates(SEED);notify('Sample workspace reset.')}}}>Reset demo</button></span></footer>
      </div>
    </main>
    {active&&inspected&&<div className="overlay" onClick={()=>setSelected(null)}><aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="detail-title" onClick={e=>e.stopPropagation()}><div className="drawer-top"><span className="panel-label">PROFILE EVIDENCE / {active.id}</span><button autoFocus className="icon-btn" aria-label="Close profile" onClick={()=>setSelected(null)}><Icon name="close"/></button></div><div className="drawer-title"><span className="person p0">{active.id.slice(-2)}</span><div><h2 id="detail-title">{active.label}</h2><p>{active.headline}</p></div></div><div className="drawer-score"><span>Skill coverage for {role.title}</span><strong>{inspected.score}%</strong><Score value={inspected.score}/><small>Required skills count twice; preferred skills count once. No predictions or automated outcomes.</small></div><div className="drawer-block"><h3>Required skills</h3><div className="chips">{inspected.required.matched.map(s=><Chip kind="good" key={s}><Icon name="check" size={12}/>{s}</Chip>)}{inspected.required.missing.map(s=><Chip kind="gap" key={s}>{s} · not listed</Chip>)}</div><h3>Preferred skills</h3><div className="chips">{inspected.preferred.matched.map(s=><Chip kind="good" key={s}><Icon name="check" size={12}/>{s}</Chip>)}{inspected.preferred.missing.map(s=><Chip kind="gap" key={s}>{s} · not listed</Chip>)}</div></div><div className="drawer-block"><h3>Sample evidence</h3><p>{active.evidence||'No evidence provided.'}</p><h3>All listed skills</h3><div className="chips">{active.skills.map(s=><Chip key={s}>{s}</Chip>)}</div></div><div className="drawer-block"><h3>Manual pipeline stage</h3><label className="sr-only" htmlFor="drawer-stage">Stage</label><select id="drawer-stage" onChange={e=>move(active.id,e.target.value)} value={active.stage}>{STAGES.map(s=><option key={s}>{s}</option>)}</select><p>Missing skills are not proof of missing ability. Review evidence and speak with people before making decisions.</p></div></aside></div>}
    {toast&&<div className="toast" role="status"><Icon name="info"/>{toast}<button className="icon-btn" onClick={()=>setToast('')} aria-label="Dismiss message"><Icon name="close" size={16}/></button></div>}
  </div>
}
createRoot(document.getElementById('root')).render(<App/>);
