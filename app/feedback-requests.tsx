'use client';

import {useMemo,useState} from 'react';
import {
 AlertCircle,CalendarClock,CheckCircle2,ChevronRight,Clock3,Eye,FileCheck2,
 Mail,MailCheck,Search,Send,ShieldCheck,Sparkles,X,
} from 'lucide-react';

type Row=Record<string,any>;
type Data={people:Row[];requirements:Row[];applications:Row[];interviews:Row[];feedback_requests:Row[];emailConfigured:boolean;feedbackDeliveryEnabled:boolean;publicFeedbackReady:boolean};
type QueueState='Ready'|'Waiting for attendance'|'Received'|'Not due'|'Sent'|'Opened'|'Failed'|'Expired';

const INDIA_ZONE='Asia/Kolkata';
const fmt=(value:string,options:Intl.DateTimeFormatOptions={month:'short',day:'numeric'})=>new Date(value).toLocaleString('en-US',{...options,timeZone:INDIA_ZONE});
const hasExactTime=(interview:Row)=>!String(interview.id||'').startsWith('import-i-')&&!/exact time not provided/i.test(String(interview.round||''));
const initials=(name:string)=>name.split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase();

export default function FeedbackRequestsPage({data,onOpen,onNavigate}:{data:Data;onOpen:(kind:string,row?:Row)=>void;onNavigate:(page:string)=>void}){
 const [filter,setFilter]=useState('All'),[query,setQuery]=useState(''),[preview,setPreview]=useState(false);
 const rows=useMemo(()=>data.interviews.map(interview=>{
  const application=data.applications.find(a=>a.id===interview.application_id),person=data.people.find(p=>p.id===application?.person_id),requirement=data.requirements.find(r=>r.id===application?.requirement_id);
  if(person?.kind!=='Internal')return null;
  const ended=new Date(interview.end).getTime(),eligibleAt=ended+24*60*60*1000,request=(data.feedback_requests||[]).find(r=>r.interview_id===interview.id),requestStatus=String(request?.status||'');
  let state:QueueState='Not due';
  if(interview.employee_feedback)state='Received';
  else if(requestStatus==='Submitted')state='Received';
  else if(['Sent','Opened','Failed','Expired'].includes(requestStatus))state=requestStatus as QueueState;
  else if(interview.attendance==='Completed')state=Date.now()>=eligibleAt?'Ready':'Not due';
  else if(['Scheduled','Rescheduled'].includes(interview.attendance)&&ended<Date.now())state='Waiting for attendance';
  return {interview,application,person,requirement,request,state,eligibleAt};
 }).filter(Boolean) as Row[],[data]);
 const counts={Ready:rows.filter(r=>r.state==='Ready').length,Waiting:rows.filter(r=>r.state==='Waiting for attendance').length,Received:rows.filter(r=>r.state==='Received').length};
 const visible=rows.filter(r=>(filter==='All'||filter==='Waiting'&&r.state==='Waiting for attendance'||r.state===filter)&&`${r.person.name} ${r.person.email} ${r.requirement?.title||''} ${r.requirement?.client||''}`.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>String(b.interview.end).localeCompare(String(a.interview.end)));
 const sample=rows.find(r=>r.state==='Ready')||rows[0];
 return <div className="feedback-page">
  <section className="feedback-hero"><div><span>FEEDBACK AUTOMATION</span><h1>Employee feedback requests</h1><p>Turn every completed interview into a structured recollection—without giving employees access to the HR portal.</p><div><button className="btn primary" onClick={()=>setPreview(true)}><Eye size={17}/>Preview employee email</button><button className="btn feedback-secondary" onClick={()=>onNavigate('Interviews')}><CalendarClock size={16}/>Open interviews</button></div></div><aside className={data.feedbackDeliveryEnabled?'connected':'setup'}><span><MailCheck size={21}/></span><div><small>DELIVERY STATUS</small><strong>{data.feedbackDeliveryEnabled?'Automatic delivery is active':data.emailConfigured?'Brevo connected · delivery paused':'Email delivery is not active'}</strong><p>{data.feedbackDeliveryEnabled?'Completed internal interviews enter the next-day delivery queue automatically.':data.emailConfigured?'The sender is connected, but production delivery is paused.':'Connect the approved company sender before enabling next-day requests.'}</p></div><i/></aside></section>

  <section className="feedback-metrics" aria-label="Feedback request summary">
   <button className={filter==='Ready'?'selected':''} onClick={()=>setFilter(filter==='Ready'?'All':'Ready')}><span className="wine"><Send size={20}/></span><div><strong>{counts.Ready}</strong><b>Ready to request</b><small>Completed interviews without feedback</small></div></button>
   <button className={filter==='Waiting'?'selected':''} onClick={()=>setFilter(filter==='Waiting'?'All':'Waiting')}><span className="gold"><AlertCircle size={20}/></span><div><strong>{counts.Waiting}</strong><b>Attendance needed</b><small>Confirm the interview happened first</small></div></button>
   <button className={filter==='Received'?'selected':''} onClick={()=>setFilter(filter==='Received'?'All':'Received')}><span className="sage"><CheckCircle2 size={20}/></span><div><strong>{counts.Received}</strong><b>Feedback received</b><small>Saved to interview history</small></div></button>
   <button onClick={()=>onNavigate('Interviews')}><span className="blue"><CalendarClock size={20}/></span><div><strong>24h</strong><b>Request timing</b><small>One day after completion</small></div></button>
  </section>

  <section className="feedback-flow" aria-label="Feedback request workflow"><div><span><CheckCircle2 size={16}/></span><b>Interview completed</b><small>HR confirms attendance</small></div><i/><div><span><Clock3 size={16}/></span><b>Wait one day</b><small>Respect the employee's time</small></div><i/><div><span><Mail size={16}/></span><b>Secure request</b><small>Unique, expiring link</small></div><i/><div><span><FileCheck2 size={16}/></span><b>Saved automatically</b><small>Questions and answers join the history</small></div></section>

  <section className="feedback-workspace">
   <article className="feedback-queue"><header><div><span>REQUEST QUEUE</span><h2>Employee feedback requests</h2><p>Every row explains the next action so HR never has to guess.</p></div><label><Search size={16}/><span className="sr-only">Search feedback requests</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search employee, client, or role"/>{query&&<button onClick={()=>setQuery('')} aria-label="Clear search"><X size={13}/></button>}</label></header><div className="feedback-tabs">{['All','Ready','Waiting','Received'].map(name=><button className={filter===name?'active':''} onClick={()=>setFilter(name)} key={name}>{name}<span>{name==='All'?rows.length:name==='Waiting'?counts.Waiting:counts[name as keyof typeof counts]}</span></button>)}</div><div className="feedback-list">{visible.map(row=>{const timeKnown=hasExactTime(row.interview);return <button className="feedback-row" key={row.interview.id} onClick={()=>onOpen('interviewDetail',row.interview)}><span className="feedback-avatar">{initials(row.person.name)}</span><span className="feedback-person"><b>{row.person.name}</b><small>{row.person.email}</small></span><span className="feedback-context"><b>{row.requirement?.title||'Requirement unavailable'}</b><small>{row.requirement?.client||'Client unavailable'} · {String(row.interview.round||'Interview').replace(/\s*-\s*exact time not provided\s*$/i,'')}</small></span><span className="feedback-date"><b>{fmt(row.interview.end,{month:'short',day:'numeric'})}</b><small>{row.state==='Ready'?(timeKnown?`Eligible ${fmt(new Date(row.eligibleAt).toISOString(),{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})} IST`:'Eligible 24 hours after completion'):row.state==='Received'?'Stored in interview record':row.state==='Not due'?(timeKnown?`Upcoming ${fmt(row.interview.start,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})} IST`:'Interview time not provided'):row.state==='Waiting for attendance'?'Attendance must be updated':row.state==='Failed'?(row.request?.last_error||'Delivery failed'):row.state==='Expired'?'Secure link expired':row.state==='Opened'?'Employee opened the secure form':'Email delivered to employee'}</small></span><State value={row.state}/><ChevronRight size={17}/></button>})}{!visible.length&&<div className="feedback-empty"><MailCheck size={25}/><h3>No requests match this view</h3><p>Clear the search or select another request state.</p><button className="btn" onClick={()=>{setFilter('All');setQuery('')}}>Clear filters</button></div>}</div></article>

   <aside className="feedback-side"><section><header><span><Sparkles size={17}/></span><div><small>AUTOMATION RULES</small><h3>Thoughtful by default</h3></div></header><div className="feedback-rules"><div><b>Initial request</b><span>24 hours after a completed interview</span></div><div><b>Friendly reminder</b><span>2 days later if feedback is still missing</span></div><div><b>Secure-link expiry</b><span>7 days after the first request</span></div><div><b>Operating time zone</b><span>India Standard Time</span></div></div><button className="btn" onClick={()=>setPreview(true)}><Eye size={15}/>Review employee message</button></section></aside>
  </section>

  {preview&&<div className="feedback-preview-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setPreview(false)}}><section className="feedback-preview" role="dialog" aria-modal="true" aria-labelledby="feedback-preview-title"><header><div><span>EMPLOYEE EMAIL PREVIEW</span><h2 id="feedback-preview-title">A clear request, not another login.</h2></div><button onClick={()=>setPreview(false)} aria-label="Close email preview"><X size={19}/></button></header><div className="feedback-email"><img className="feedback-email-brand" src="/email-header.jpg" alt="NForce Talent"/><div className="feedback-email-body"><small>INTERVIEW FEEDBACK REQUEST</small><h3>Your experience can make the next interview better.</h3><p className="feedback-email-greeting">Hi {sample?.person?.name?.split(' ')[0]||'there'},</p><p>Your <strong>{sample?.requirement?.title||'recent'}</strong> interview with <strong>{sample?.requirement?.client||'the client'}</strong> is complete. Please take a few minutes to share the questions you were asked, how you responded, and anything that would help you prepare for a future conversation.</p><button onClick={()=>window.open('/feedback/preview','_blank','noopener,noreferrer')}>Share interview feedback</button><div className="feedback-email-expiry"><Clock3 size={14}/><span>The secure link expires in 7 days. You do not need a portal account.</span></div></div></div><footer><ShieldCheck size={16}/>Preview only · no message was sent</footer></section></div>}
 </div>;
}

function State({value}:{value:QueueState}){return <span className={`feedback-state ${value.toLowerCase().replaceAll(' ','-')}`}><i/>{value}</span>}
