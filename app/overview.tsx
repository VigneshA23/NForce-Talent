'use client';
import {requirementTypeLabel} from '@/lib/requirement-type';
import {interviewOrganization} from '@/lib/interview-type';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ClipboardCheck,
  Clock3,
  MapPin,
  MessageSquare,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import {overviewSummary} from '@/lib/overview';

type Row=Record<string,any>;
const INDIA_ZONE='Asia/Kolkata';
const date=(d:string,o:Intl.DateTimeFormatOptions)=>new Date(d).toLocaleString('en-US',{...o,timeZone:INDIA_ZONE});
const hasExactTime=(interview:Row)=>!String(interview.id||'').startsWith('import-i-')&&!/exact time not provided/i.test(String(interview.round||''));
const initials=(name:string)=>name.split(' ').filter(Boolean).map(part=>part[0]).slice(0,2).join('').toUpperCase();

export default function Overview({data,canWrite,onNavigate,onOpen,onComplete}:{data:Row;canWrite:boolean;onNavigate:(page:string,filter?:string)=>void;onOpen:(kind:string,row?:Row)=>void;onComplete:(id:string)=>void}){
 const now=Date.now(),today=new Date(now).toISOString(),s=overviewSummary(data,now);
 const pmap=Object.fromEntries(data.people.map((p:Row)=>[p.id,p])),rmap=Object.fromEntries(data.requirements.map((r:Row)=>[r.id,r])),amap=Object.fromEntries(data.applications.map((a:Row)=>[a.id,a]));
 const detail=(i:Row)=>{const a=amap[i.application_id];return {person:pmap[a?.person_id],req:rmap[a?.requirement_id]}};
 const hour=Number(date(today,{hour:'numeric',hourCycle:'h23'}));
 const attentionCount=s.attention.length;
 const scrollTo=(id:string)=>document.getElementById(id)?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
 // One outstanding record opens directly; several open the Needs attention list that holds exactly those records.
 const openFocus=()=>attentionCount===1?onOpen('interviewDetail',s.attention[0]):onNavigate('Interviews','Needs attention');
 const focus=<><span>{attentionCount?<AlertCircle size={18}/>:<Check size={18}/>}</span>
  <div><small>TODAY&apos;S FOCUS</small><b>{attentionCount?`${attentionCount} item${attentionCount===1?' needs':'s need'} attention`:'Everything is on track'}</b><p>{attentionCount?'Feedback or attendance needs review.':'No missing interview updates.'}</p></div></>;
 const emailHint=(id:string)=>{const status=(data.feedback_requests||[]).find((r:Row)=>r.interview_id===id)?.status;return status==='Expired'||status==='Failed'?` · Feedback email ${status.toLowerCase()}`:''};
 const openPositions=s.openRequirements.reduce((n:number,r:Row)=>n+r.openings,0);
 const cards=[
  {label:'Open requirements',value:s.openRequirements.length,note:`${openPositions} open position${openPositions===1?'':'s'}`,Icon:BriefcaseBusiness,tone:'wine',action:()=>scrollTo('overview-open-requirements')},
  {label:'Available employees',value:s.availableEmployees.length,note:'Ready for a new opportunity',Icon:Users,tone:'sage',action:()=>scrollTo('overview-available')},
  {label:'Interviews this week',value:s.nextWeek.length,note:'Scheduled in the next 7 days',Icon:CalendarDays,tone:'blue',action:()=>onNavigate('Interviews','This week')},
  {label:'Feedback needed',value:s.needsFeedback.length,note:'Completed interviews to review',Icon:MessageSquare,tone:'gold',action:()=>scrollTo('overview-attention')},
 ];
 return <div className="overview-page">
  <section className="overview-hero">
   <div className="overview-hero-main">
    <span className="overview-eyebrow"><Sparkles size={13}/>HR COMMAND CENTER</span>
    <h1>Good {hour<12?'morning':hour<17?'afternoon':'evening'}, {data.member.name.split(' ')[0]}.</h1>
    <p>Here is what needs attention across talent, requirements, and interviews today.</p>
    <div className="overview-actions">
     {canWrite&&<><button className="btn primary" onClick={()=>onOpen('interview')}><Plus size={17}/>Schedule interview</button><button className="btn overview-secondary" onClick={()=>onOpen('requirement')}><BriefcaseBusiness size={17}/>New requirement</button></>}
    </div>
   </div>
   <div className="overview-hero-side">
    <div className="overview-date-card"><CalendarDays size={21}/><div><span>{date(today,{weekday:'long'})}</span><b>{date(today,{month:'long',day:'numeric',year:'numeric'})}</b></div></div>
    {attentionCount?<button type="button" className="overview-focus has-attention" onClick={openFocus}>{focus}<ArrowRight size={16}/></button>:<div className="overview-focus">{focus}</div>}
   </div>
  </section>

  <div className="overview-stats" aria-label="Talent operations summary">{cards.map(c=><button className={`overview-stat ${c.tone}`} key={c.label} onClick={c.action}>
   <span className="overview-stat-top"><span className="overview-stat-icon"><c.Icon size={20}/></span><ArrowUpRight size={17}/></span>
   <strong>{c.value}</strong><span className="overview-stat-label">{c.label}</span><span className="overview-stat-note">{c.note}</span>
  </button>)}</div>

  <div className="overview-primary-grid">
   <section className="overview-panel overview-attention-panel" id="overview-attention">
    <OverviewHeading eyebrow="PRIORITY QUEUE" title={attentionCount?`Needs attention (${attentionCount})`:'Needs attention'} description="Completed interviews still to review, and past interviews awaiting attendance." action="View interviews" onClick={()=>onNavigate('Interviews','Needs attention')}/>
    {attentionCount?<div className="overview-rows overview-attention-list">{s.attention.map((i:Row)=>{const {person,req}=detail(i),attendance=i.attendance!=='Completed';return <button className="overview-attention-row" key={i.id} onClick={()=>onOpen('interviewDetail',i)}>
     <span className={`overview-attention-icon ${attendance?'attendance':'feedback'}`}>{attendance?<ClipboardCheck size={18}/>:<MessageSquare size={18}/>}</span>
     <span className="overview-row-copy"><b>{person?.name||'Candidate'}</b><span>{req?.title||'Interview'} <i/> {interviewOrganization(i,req)||'NForce One'} <i/> {i.round||'Interview'}</span><small>{attendance?'Confirm attendance for this past interview':`Needs: ${s.reasons(i,now).join(' · ')}${emailHint(i.id)}`}</small></span>
     <span className="overview-row-action">Review <ArrowRight size={15}/></span>
    </button>})}</div>:<OverviewEmpty Icon={Check} title="No items need attention." text="Completed interviews awaiting Q&A or a round result will appear here."/>}
    <div className="overview-panel-note"><AlertCircle size={15}/><span>Interview feedback records the experience and coaching notes. The client hiring result is tracked separately.</span></div>
   </section>

   <section className="overview-panel">
    <OverviewHeading eyebrow="NEXT UP" title="Upcoming interviews" description="Internal and external interviews in chronological order." action="View calendar" onClick={()=>onNavigate('Interviews','Upcoming')}/>
    {s.upcoming.length?<div className="overview-rows">{s.upcoming.slice(0,4).map((i:Row)=>{const {person,req}=detail(i);return <button className="overview-interview" key={i.id} onClick={()=>onOpen('interviewDetail',i)}>
     <span className="overview-day"><b>{date(i.start,{day:'2-digit'})}</b><small>{date(i.start,{month:'short'}).toUpperCase()}</small></span>
     <span className="overview-row-copy"><b>{person?.name||'Candidate'}</b><span>{req?.title||'Interview'} <i/> {interviewOrganization(i,req)||'NForce One'}</span><small><Clock3 size={13}/>{hasExactTime(i)?`${date(i.start,{weekday:'short',hour:'numeric',minute:'2-digit'})}`:`${date(i.start,{weekday:'short',month:'short',day:'numeric'})} · Time not provided`}</small></span>
     <span className={`overview-type ${i.kind==='Client'?'':'internal'}`}>{i.kind==='Client'?'External':i.kind==='NForce One'?'Internal':'Practice'}</span>
    </button>})}</div>:<OverviewEmpty Icon={CalendarDays} title="No interviews scheduled" text="New internal and external interviews will appear here."/>}
   </section>
  </div>

  <div className="overview-secondary-grid">
   <section className="overview-panel" id="overview-open-requirements">
    <OverviewHeading eyebrow="CLIENT DEMAND" title="Open requirements" description="Active roles the recruiting team is working to fill." action="View all" onClick={()=>onNavigate('Requirements')}/>
    {s.openRequirements.length?<div className="overview-rows compact overview-attention-list">{s.openRequirements.map((r:Row)=>{const count=data.applications.filter((a:Row)=>a.requirement_id===r.id).length;return <button className="overview-requirement" key={r.id} onClick={()=>onOpen('requirementDetail',r)}>
     <span className="overview-role-icon"><BriefcaseBusiness size={18}/></span><span className="overview-row-copy"><b>{r.title}</b><span>{requirementTypeLabel(r)} <i/> {r.client} <i/> {r.openings} opening{r.openings!==1?'s':''}</span><small>{count} linked candidate{count===1?'':'s'}</small></span>{r.priority==='High'&&<span className="overview-priority">High</span>}<ArrowUpRight size={16}/>
    </button>})}</div>:<OverviewEmpty Icon={BriefcaseBusiness} title="No open requirements" text="Create a requirement when a client has a role to fill."/>}
   </section>

   <section className="overview-panel" id="overview-available">
    <OverviewHeading eyebrow="INTERNAL TALENT" title="Available now" description="Employees ready to be considered for a requirement." action="View talent" onClick={()=>onNavigate('Talent directory','Available')}/>
    {s.availableEmployees.length?<div className="overview-rows compact overview-attention-list">{s.availableEmployees.map((p:Row)=><button className="overview-person" key={p.id} onClick={()=>onOpen('personDetail',p)}>
     <span className="overview-avatar">{initials(p.name)}</span><span className="overview-row-copy"><b>{p.name}</b><span>{p.title||'NForce employee'}</span><small><MapPin size={12}/>{p.location||'Location not added'}</small></span><span className="overview-ready"><i/>Ready</span>
    </button>)}</div>:<OverviewEmpty Icon={Users} title="No employees marked available" text="Availability updates from the Talent directory will appear here."/>}
   </section>

  </div>
 </div>;
}

function OverviewHeading({eyebrow,title,description,action,onClick}:{eyebrow:string;title:string;description:string;action?:string;onClick?:()=>void}){return <header className="overview-panel-heading"><div><span>{eyebrow}</span><h2>{title}</h2><p>{description}</p></div>{action&&<button onClick={onClick}>{action}<ArrowRight size={15}/></button>}</header>}
function OverviewEmpty({Icon,title,text}:{Icon:any;title:string;text:string}){return <div className="overview-empty"><span><Icon size={23}/></span><h3>{title}</h3><p>{text}</p></div>}
