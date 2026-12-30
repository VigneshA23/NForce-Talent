'use client';

import {reportSummary} from '@/lib/reports';
import {interviewOrganization,interviewTypeLabel} from '@/lib/interview-type';
import {useEffect,useMemo,useState} from 'react';
import {Activity,BriefcaseBusiness,CalendarCheck2,CheckCircle2,ClipboardList,Download,Filter,History,Search,Target,TrendingUp,UserRoundCheck,Users,X} from 'lucide-react';

type Row=Record<string,any>;
type Data={people:Row[];requirements:Row[];applications:Row[];interviews:Row[];submissions:Row[];activity:Row[]};
type ExportKind='applications'|'requirements'|'interviews'|'employee-history'|'activity';

const fmt=(value:string,options:Intl.DateTimeFormatOptions={month:'short',day:'numeric',year:'numeric'})=>new Date(value).toLocaleString('en-US',{...options,timeZone:'Asia/Kolkata'});
const initials=(name:string)=>name.split(' ').filter(Boolean).map(x=>x[0]).slice(0,2).join('').toUpperCase()||'?';
const stamp=(row:Row)=>row.created_at||row.start||row.completed_at||'';

export default function ReportsPage({data,onNavigate,onOpen,onExport}:{data:Data;onNavigate:(page:string,filter?:string)=>void;onOpen:(kind:string,row:Row)=>void;onExport:(kind:ExportKind,rows:Row[])=>void}){
 const [scope,setScope]=useState('All time'),[query,setQuery]=useState(''),[actor,setActor]=useState('All people');
 const threshold=useMemo(()=>{const now=new Date();if(scope==='Last 30 days')now.setDate(now.getDate()-30);else if(scope==='Last 90 days')now.setDate(now.getDate()-90);else if(scope==='This year')now.setMonth(0,1);else return 0;now.setHours(0,0,0,0);return now.getTime()},[scope]);
 const within=(row:Row)=>!threshold||!stamp(row)||new Date(stamp(row)).getTime()>=threshold;
 const summary=reportSummary(data,threshold),{applications,requirements,interviews,submissions,completed,complete,incomplete,decided,selected,selectionRate,completeRate}=summary;
 const [drill,setDrill]=useState('');
 useEffect(()=>{if(drill)document.getElementById('report-records')?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest'})},[drill]);
 const pmap=Object.fromEntries(data.people.map(p=>[p.id,p])),rmap=Object.fromEntries(data.requirements.map(r=>[r.id,r])),amap=Object.fromEntries(data.applications.map(a=>[a.id,a]));
 const funnel=[
  {label:'Role connections',value:applications.length,note:'Distinct applications'},
  {label:'Resume submissions',value:submissions.length,note:'Recorded submissions'},
  {label:'Interview activity',value:summary.held.length,note:'Scheduled or completed; cancelled and no-show excluded'},
  {label:'Client decision',value:decided.length,note:'Official result recorded'},
 ];
 const maxFunnel=Math.max(1,...funnel.map(x=>x.value));
 const activityRows=data.activity.filter(within).filter(a=>actor==='All people'||a.actor_name===actor).filter(a=>`${a.actor_name} ${a.action} ${a.entity_id}`.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
 const actors=['All people',...Array.from(new Set(data.activity.map(a=>a.actor_name).filter(Boolean)))];
 const byApplication=(id:string)=>{const a=amap[id];return {person:pmap[a?.person_id],req:rmap[a?.requirement_id]}};
 const interviewRecord=(i:Row)=>{const {person,req}=byApplication(i.application_id);return {id:i.id,title:person?.name||'Candidate',note:`${req?.title||'Requirement'} · ${interviewOrganization(i,req)} · ${i.round} · ${interviewTypeLabel(i.kind)}`,open:()=>onOpen('interviewDetail',i)}};
 const applicationRecord=(a:Row)=>({id:a.id,title:pmap[a.person_id]?.name||'Candidate',note:`${rmap[a.requirement_id]?.title||'Requirement'} · ${rmap[a.requirement_id]?.client||''} · ${a.client_result}`,open:()=>onOpen('personDetail',pmap[a.person_id])});
 const drills:Record<string,[string,{id:string;title:string;note:string;open:()=>void}[]]>={
  requirements:['Open requirements',summary.openRequirements.map(r=>({id:r.id,title:r.title,note:`${r.client} · ${r.openings} opening${Number(r.openings)===1?'':'s'}`,open:()=>onOpen('requirementDetail',r)}))],
  people:['People in pipeline',summary.pipelinePeople.map(id=>({id,title:pmap[id]?.name||'Person',note:pmap[id]?.title||'',open:()=>onOpen('personDetail',pmap[id])}))],
  completed:['Completed interviews',completed.map(interviewRecord)],
  complete:['Complete interview records',complete.map(interviewRecord)],
  incomplete:['Records needing context',incomplete.map(interviewRecord)],
  decisions:['Official client decisions',decided.map(applicationRecord)],
  selected:['Client selections',selected.map(applicationRecord)],
 };
 const reports=[
  {kind:'applications' as ExportKind,title:'Application register',text:'Every person-to-requirement connection, current stage, and official client result.',icon:ClipboardList,rows:applications},
  {kind:'interviews' as ExportKind,title:'Interview register',text:'Interview schedule, attendance, panel, type, and connected employee or candidate.',icon:CalendarCheck2,rows:interviews},
  {kind:'employee-history' as ExportKind,title:'Employee interview history',text:'A person-by-person history of interviews, feedback status, and client outcomes.',icon:UserRoundCheck,rows:interviews},
  {kind:'requirements' as ExportKind,title:'Requirements register',text:'Client demand, JD version, openings, priority, ownership, and current status.',icon:BriefcaseBusiness,rows:requirements},
  {kind:'activity' as ExportKind,title:'Activity ledger',text:'Permanent operational history showing who changed what and when.',icon:History,rows:activityRows},
 ];
 return <div className="reports-page">
  <section className="reports-hero"><div><span>OPERATIONS INTELLIGENCE</span><h1>Reports &amp; insights</h1><p>Understand demand, interview progress, client decisions, and team activity from the records your HR team already maintains.</p></div><label className="reports-scope"><Filter size={15}/><span>Reporting period</span><select value={scope} onChange={e=>setScope(e.target.value)}>{['All time','Last 30 days','Last 90 days','This year'].map(x=><option key={x}>{x}</option>)}</select></label></section>
  <section className="report-metrics" aria-label="Reporting summary">
   <button onClick={()=>setDrill('requirements')}><span className="ruby"><BriefcaseBusiness size={20}/></span><div><strong>{summary.openRequirements.length}</strong><b>Open requirements</b><small>{summary.openPositions} positions still open</small></div></button>
   <button onClick={()=>setDrill('people')}><span className="blue"><Users size={20}/></span><div><strong>{summary.pipelinePeople.length}</strong><b>People in pipeline</b><small>{applications.length} role connections in period</small></div></button>
   <button onClick={()=>setDrill('completed')}><span className="gold"><CalendarCheck2 size={20}/></span><div><strong>{completed.length}</strong><b>Completed interviews</b><small>{completeRate}% have their required records</small></div></button>
   <button onClick={()=>setDrill('selected')}><span className="sage"><Target size={20}/></span><div><strong>{selected.length}</strong><b>Client selections</b><small>{selectionRate}% of recorded decisions</small></div></button>
  </section>
  {drill&&<section className="report-card report-records" id="report-records"><CardHead eyebrow="RECORDS" title={`${drills[drill][0]} (${drills[drill][1].length})`} text="The records behind this number. Select one to open it." action={<button onClick={()=>setDrill('')}>Close</button>}/><div className="report-record-list">{drills[drill][1].map(row=><button key={row.id} onClick={row.open}><b>{row.title}</b><small>{row.note}</small></button>)}{!drills[drill][1].length&&<div className="report-empty">No records in this period.</div>}</div></section>}
  <section className="reports-grid reports-primary">
   <article className="report-card pipeline-card"><CardHead eyebrow="PIPELINE" title="Pipeline movement" text="Recorded activity volume in the selected period—never an estimated conversion."/><div className="pipeline-funnel">{funnel.map(step=><div className="pipeline-step" key={step.label}><div className="pipeline-step-copy"><div><b>{step.label}</b><small>{step.note}</small></div><strong>{step.value}</strong></div><div><i style={{width:`${Math.max(step.value?12:0,step.value/maxFunnel*100)}%`}}/></div></div>)}</div><footer><span><TrendingUp size={15}/>Each bar represents a recorded business event.</span><button onClick={()=>onExport('applications',applications)}><Download size={14}/>Export applications</button></footer></article>
   <article className="report-card readiness-card"><CardHead eyebrow="RECORD QUALITY" title="Decision readiness" text="Where the team has enough information to move forward confidently."/><div className="readiness-score"><div className="score-ring" style={{'--score':`${completeRate*3.6}deg`} as React.CSSProperties}><span><strong>{completeRate}%</strong><small>records complete</small></span></div><div className="readiness-copy"><button onClick={()=>setDrill('complete')}><span className="good"><CheckCircle2 size={15}/></span><p><b>{complete.length} of {completed.length} completed interviews are complete</b><small>Nothing required for these interviews is missing.</small></p></button><button onClick={()=>setDrill('incomplete')}><span className="warn"><Activity size={15}/></span><p><b>{incomplete.length} record{incomplete.length===1?' needs':'s need'} context</b><small>Completed interviews missing a required record.</small></p></button><button onClick={()=>setDrill('decisions')}><span className="neutral"><Target size={15}/></span><p><b>{decided.length} official client decision{decided.length===1?'':'s'}</b><small>{summary.decisionCounts.map(([name,count])=>`${count} ${name.toLowerCase()}`).join(' · ')}</small></p></button></div></div></article>
  </section>
  <section className="report-card requirement-health"><CardHead eyebrow="CLIENT DEMAND" title="Requirement health" text="Current open requirements, whatever the reporting period. Coverage counts connected people not rejected or withdrawn, per opening." action={<button onClick={()=>onNavigate('Requirements')}>View requirements</button>}/><div className="requirement-health-table"><div className="health-head"><span>Requirement</span><span>Openings</span><span>Pipeline</span><span>Interviews</span><span>Decisions</span><span>Coverage</span></div>{summary.health.map(r=><button className="health-row" key={r.id} onClick={()=>onOpen('requirementDetail',r)}><span><b>{r.title}</b><small>{r.client}</small></span><strong>{r.openings}</strong><strong>{r.pipeline}</strong><strong>{r.interviewCount}</strong><strong>{r.decisionCount}</strong><span className="coverage"><i><em style={{width:`${r.coverage}%`}}/></i><b>{r.coverage}%</b></span></button>)}{!summary.health.length&&<div className="report-empty">No open requirements are available for this report.</div>}</div></section>
  <section className="reports-grid reports-bottom">
   <article className="report-card export-center"><CardHead eyebrow="DOWNLOAD CENTER" title="Operational registers" text="Exports use the current reporting period and preserve spreadsheet-safe formatting."/><div className="export-list">{reports.map(({kind,title,text,icon:Icon,rows})=><button key={kind} onClick={()=>onExport(kind,rows)}><span><Icon size={17}/></span><div><b>{title}</b><small>{text}</small></div><em>{rows.length} rows</em><Download size={15}/></button>)}</div></article>
   <article className="report-card activity-card"><CardHead eyebrow="AUDIT TRAIL" title="Recent activity" text="Original contributions stay with their author, even when ownership changes."/><div className="activity-controls"><label><Search size={15}/><span className="sr-only">Search activity</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search action, person, or record"/>{query&&<button onClick={()=>setQuery('')} aria-label="Clear activity search"><X size={13}/></button>}</label><select aria-label="Filter activity author" value={actor} onChange={e=>setActor(e.target.value)}>{actors.map(x=><option key={x}>{x}</option>)}</select></div><div className="report-activity-list">{activityRows.slice(0,6).map(row=><div key={row.id}><span>{initials(row.actor_name||'System')}</span><div><b>{row.action}</b><small>{row.actor_name||'System'} · {String(row.entity_id||'Record').startsWith('preview')?'Sample record':String(row.entity_id||'Record').slice(0,10)}</small></div><time>{fmt(row.created_at,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</time></div>)}{!activityRows.length&&<div className="report-empty"><History size={24}/><b>No activity matches this view</b><span>Change the reporting period, author, or search.</span></div>}</div></article>
  </section>
 </div>;
}

function CardHead({eyebrow,title,text,action}:{eyebrow:string;title:string;text:string;action?:React.ReactNode}){return <header className="report-card-head"><div><span>{eyebrow}</span><h2>{title}</h2><p>{text}</p></div>{action}</header>}
