export const STAGES = ['New', 'Review', 'Interview', 'Archived'];
export const ROLES = [
  { id:'role-1', title:'AI Solutions Engineer', department:'Engineering', location:'Bengaluru · Hybrid', summary:'Build reliable AI workflows and integrate model-backed systems.', required:['Python','REST APIs','LLM workflows','SQL'], preferred:['Azure','RAG','Docker','Git'] },
  { id:'role-2', title:'Technical Talent Associate', department:'People', location:'Bengaluru · On-site', summary:'Work with technical teams on sourcing and recruiting operations.', required:['Technical sourcing','Communication','ATS','Stakeholder coordination'], preferred:['Excel','Data analysis','LinkedIn sourcing','Talent research'] },
  { id:'role-3', title:'Product Operations Analyst', department:'Product', location:'Remote · India', summary:'Support product delivery through usage analysis and coordination.', required:['Data analysis','SQL','Stakeholder coordination','Communication'], preferred:['Jira','Excel','Product analytics','Experiment design'] }
];
export const SEED = [
  { id:'TG-101', label:'Demo profile 01', headline:'GenAI developer', skills:['Python','REST APIs','LLM workflows','SQL','Azure','RAG','Git'], evidence:'Sample project portfolio: retrieval pipeline and API integration.', stage:'Review' },
  { id:'TG-102', label:'Demo profile 02', headline:'Recruitment coordinator', skills:['Communication','ATS','Stakeholder coordination','Technical sourcing','Excel','LinkedIn sourcing'], evidence:'Sample recruiting workflow: sourcing and interview coordination.', stage:'Interview' },
  { id:'TG-103', label:'Demo profile 03', headline:'Business analyst', skills:['Data analysis','SQL','Stakeholder coordination','Communication','Excel','Jira'], evidence:'Sample analysis exercise: dashboard and process mapping.', stage:'New' },
  { id:'TG-104', label:'Demo profile 04', headline:'Backend developer', skills:['Python','REST APIs','SQL','Docker','Git'], evidence:'Sample backend API and containerized service.', stage:'Review' },
  { id:'TG-105', label:'Demo profile 05', headline:'Product research associate', skills:['Data analysis','Communication','Product analytics','Experiment design','Stakeholder coordination','Excel'], evidence:'Sample product experiment and research brief.', stage:'New' },
  { id:'TG-106', label:'Demo profile 06', headline:'Talent researcher', skills:['Technical sourcing','Talent research','Communication','Excel','Data analysis'], evidence:'Sample technical market mapping and recruiting research.', stage:'Archived' },
  { id:'TG-107', label:'Demo profile 07', headline:'Applied AI associate', skills:['Python','LLM workflows','RAG','Azure','REST APIs'], evidence:'Sample LLM prototype and documentation.', stage:'New' },
  { id:'TG-108', label:'Demo profile 08', headline:'Operations analyst', skills:['SQL','Data analysis','Communication','Jira','Excel','Stakeholder coordination'], evidence:'Sample operations dashboard and project tracker.', stage:'Interview' }
];

export const normal = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g,' ');
export function distinctSkills(skills) {
  if (!Array.isArray(skills)) return [];
  const found = new Map();
  for (const value of skills) {
    const skill=String(value).trim();
    if (skill && skill.length<=64 && !found.has(normal(skill))) found.set(normal(skill),skill);
  }
  return [...found.values()].slice(0,50);
}
export function match(candidate, role) {
  const skills=new Set(distinctSkills(candidate.skills).map(normal));
  const required=distinctSkills(role.required);
  const preferred=distinctSkills(role.preferred).filter(x=>!required.some(y=>normal(x)===normal(y)));
  const groups = list=>({ matched:list.filter(s=>skills.has(normal(s))), missing:list.filter(s=>!skills.has(normal(s))) });
  const req=groups(required), pref=groups(preferred);
  const total=required.length*2+preferred.length;
  const score=total ? Math.round(100*(req.matched.length*2+pref.matched.length)/total) : 0;
  return { score, required:req, preferred:pref, total, requiredCount:required.length, preferredCount:preferred.length };
}
export function filtered(candidates, options) {
  let result=candidates.filter(c=>{
    const q=normal(options.query);
    return (!q||normal([c.id,c.label,c.headline,...c.skills].join(' ')).includes(q)) &&
      (options.stage==='All'||c.stage===options.stage) &&
      (!options.skill||c.skills.some(s=>normal(s)===normal(options.skill)));
  });
  if (options.sort==='coverage') result=[...result].sort((a,b)=>match(b,options.role).score-match(a,options.role).score||a.id.localeCompare(b.id));
  return result;
}
export function validateImport(value, existing=[]) {
  const records=Array.isArray(value)?value:value?.candidates;
  if (!Array.isArray(records) || !records.length || records.length>100) throw new Error('Choose a JSON array of 1–100 synthetic profiles.');
  const used=new Set(existing.map(c=>normal(c.id)));
  return records.map((item,index)=>{
    const string=(v,max,field)=>{
      if(typeof v!=='string'||!v.trim()||v.trim().length>max)throw new Error('Profile '+(index+1)+': invalid '+field+'.');
      return v.trim();
    };
    if(!item||Array.isArray(item)||typeof item!=='object')throw new Error('Profile '+(index+1)+': expected an object.');
    const id=string(item.id,36,'ID');
    if(!/^[A-Za-z0-9_-]+$/.test(id)||used.has(normal(id)))throw new Error('Profile '+(index+1)+': ID already used or invalid.');
    used.add(normal(id));
    const label=string(item.label,70,'label');
    const headline=string(item.headline,80,'headline');
    const skills=distinctSkills(item.skills);
    if(!skills.length)throw new Error('Profile '+(index+1)+': at least one skill is required.');
    if(!STAGES.includes(item.stage))throw new Error('Profile '+(index+1)+': invalid pipeline stage.');
    const evidence=typeof item.evidence==='string'?item.evidence.trim().slice(0,400):'';
    return {id,label,headline,skills,stage:item.stage,evidence};
  });
}
export function updateStage(candidates,id,stage) {
  if(!STAGES.includes(stage))throw new Error('Invalid stage.');
  return candidates.map(c=>c.id===id?{...c,stage}:c);
}
export function stageCounts(candidates) {
  return Object.fromEntries(STAGES.map(stage=>[stage,candidates.filter(c=>c.stage===stage).length]));
}
export function coverage(candidates, role) {
  return [...distinctSkills(role.required),...distinctSkills(role.preferred)].map(skill=>({skill,count:candidates.filter(c=>c.skills.some(s=>normal(s)===normal(skill))).length,required:role.required.some(s=>normal(s)===normal(skill))}));
}
const csvValue=v=>'"'+String(v??'').replace(/^[=+\-@\t\r]/,x=>"'"+x).replaceAll('"','""')+'"';
export function exportCsv(candidates,role) {
  return [['ID','Label','Headline','Stage','Skills','Role','Coverage (%)','Required matched','Required missing'],...candidates.map(c=>{const m=match(c,role);return[c.id,c.label,c.headline,c.stage,c.skills.join('; '),role.title,m.score,m.required.matched.join('; '),m.required.missing.join('; ')];})].map(row=>row.map(csvValue).join(',')).join('\r\n');
}
