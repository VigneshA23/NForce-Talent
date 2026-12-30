type Row=Record<string,any>;
export function realRecords<T extends Record<string,any>>(data:T):T{
 const people=(data.people||[]).filter((p:Row)=>!p.sample),requirements=(data.requirements||[]).filter((r:Row)=>!r.sample);
 const pids=new Set(people.map((p:Row)=>p.id)),rids=new Set(requirements.map((r:Row)=>r.id));
 const applications=(data.applications||[]).filter((a:Row)=>pids.has(a.person_id)&&rids.has(a.requirement_id)),aids=new Set(applications.map((a:Row)=>a.id));
 const interviews=(data.interviews||[]).filter((i:Row)=>aids.has(i.application_id)),interviewIds=new Set(interviews.map((i:Row)=>i.id));
 return {...data,people,requirements,applications,interviews,feedback_requests:(data.feedback_requests||[]).filter((r:Row)=>interviewIds.has(r.interview_id)),submissions:(data.submissions||[]).filter((s:Row)=>aids.has(s.application_id)),tasks:(data.tasks||[]).filter((t:Row)=>!t.id.startsWith('demo-')),activity:(data.activity||[]).filter((a:Row)=>!a.entity_id?.startsWith('demo-')&&a.entity_id!=='sample')};
}
// Interviews from before this moment keep the earlier Needs Attention rule, so history is not suddenly incomplete.
// This is the intended production release cutoff, in India time.
export const NEW_WORKFLOW_GO_LIVE_AT='2026-12-31T00:02:02+05:30';
// What still needs doing on an interview, for one data snapshot. Shared by Overview, Interviews and Reports.
export function attentionChecker(data:Row){
 const byId=(rows:Row[]=[])=>new Map(rows.map(r=>[r.id,r]));
 const people=byId(data.people),applications=byId(data.applications),goLive=Date.parse(NEW_WORKFLOW_GO_LIVE_AT);
 const isNew=(value?:string)=>!!value&&Date.parse(value)>=goLive;
 const completedSinceGoLive=new Set((data.activity||[]).filter((a:Row)=>a.action==='Marked interview completed'&&isNew(a.created_at)).map((a:Row)=>a.entity_id));
 return (i:Row,now=Date.now()):string[]=>{
  if((i.attendance==='Scheduled'||i.attendance==='Rescheduled')&&new Date(i.end).getTime()<now)return ['Confirm attendance'];
  if(i.attendance!=='Completed')return [];
  const required=isNew(i.end)||isNew(i.created_at)||completedSinceGoLive.has(i.id)
   ?[!i.employee_feedback&&'Questions & answers',!i.assessment&&'Assessment',(i.round_result||'Pending')==='Pending'&&'Round result']
   :[people.get(applications.get(i.application_id)?.person_id)?.kind==='Internal'&&!i.employee_feedback&&'Questions & answers',i.kind==='Internal demo'&&!i.assessment&&'Assessment'];
  return required.filter(Boolean) as string[];
 };
}
export function overviewSummary(input:Record<string,any>,now=Date.now()){
 const data=realRecords(input),pmap=Object.fromEntries(data.people.map((p:Row)=>[p.id,p])),amap=Object.fromEntries(data.applications.map((a:Row)=>[a.id,a]));
 const selectedPeople=new Set(data.applications.filter((a:Row)=>a.client_result==='Selected').map((a:Row)=>a.person_id));
 const openRequirements=data.requirements.filter((r:Row)=>r.status==='Open');
 const upcoming=data.interviews.filter((i:Row)=>(i.attendance==='Scheduled'||i.attendance==='Rescheduled')&&new Date(i.end).getTime()>=now).sort((a:Row,b:Row)=>a.start.localeCompare(b.start));
 const reasons=attentionChecker(data);
 const byStart=(a:Row,b:Row)=>String(a.start).localeCompare(String(b.start));
 const needsFeedback=data.interviews.filter((i:Row)=>i.attendance==='Completed'&&reasons(i,now).length>0).sort(byStart);
 const attendanceMissing=data.interviews.filter((i:Row)=>i.attendance!=='Completed'&&reasons(i,now).length>0).sort(byStart);
 const followUps=data.tasks.filter((t:Row)=>t.status==='Open').sort((a:Row,b:Row)=>a.due.localeCompare(b.due));
 return {reasons,openRequirements,upcoming,needsFeedback,attendanceMissing,attention:[...needsFeedback,...attendanceMissing],followUps,availableEmployees:data.people.filter((p:Row)=>p.kind==='Internal'&&p.active!==0&&p.availability==='Available now'&&!selectedPeople.has(p.id)),nextWeek:upcoming.filter((i:Row)=>new Date(i.start).getTime()<now+7*86400000),overdue:followUps.filter((t:Row)=>new Date(t.due).getTime()<now)};
}
