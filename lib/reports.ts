import {attentionChecker} from './overview';
import {hasOfficialDecision} from './client-decision';

type Row=Record<string,any>;
const percent=(part:number,whole:number)=>whole?Math.round(part/whole*100):0;
const notHeld=(i:Row)=>i.attendance==='Cancelled'||i.attendance==='Candidate no-show';

// Every number on Reports & insights comes from here. `since` is the start of the reporting period (0 = all time).
// Interviews are dated by when they took place; applications, submissions and requirements by when they were recorded.
// Open requirements and requirement health are always the current position, not limited by the period.
export function reportSummary(data:Row,since=0){
 const within=(value?:string)=>!since||!value||new Date(value).getTime()>=since;
 const applications:Row[]=data.applications.filter((a:Row)=>within(a.created_at)),submissions:Row[]=data.submissions.filter((s:Row)=>within(s.created_at));
 const interviews:Row[]=data.interviews.filter((i:Row)=>within(i.start)),requirements:Row[]=data.requirements.filter((r:Row)=>within(r.created_at));
 const completed=interviews.filter(i=>i.attendance==='Completed');
 const reasons=attentionChecker(data);
 const complete=completed.filter(i=>!reasons(i).length),incomplete=completed.filter(i=>reasons(i).length);
 const decided=applications.filter(a=>hasOfficialDecision(a.client_result)),selected=decided.filter(a=>a.client_result==='Selected');
 const pipelinePeople=Array.from(new Set(applications.map(a=>a.person_id)));
 const openRequirements:Row[]=data.requirements.filter((r:Row)=>r.status==='Open');
 const health:Row[]=openRequirements.map(r=>{
  const apps:Row[]=data.applications.filter((a:Row)=>a.requirement_id===r.id),ids=new Set(apps.map(a=>a.id));
  const available=apps.filter(a=>a.client_result!=='Rejected'&&a.client_result!=='Withdrawn').length;
  return {...r,pipeline:apps.length,available,interviewCount:data.interviews.filter((i:Row)=>ids.has(i.application_id)&&!notHeld(i)).length,decisionCount:apps.filter(a=>hasOfficialDecision(a.client_result)).length,coverage:Math.min(100,percent(available,Math.max(1,Number(r.openings))))} as Row;
 }).sort((a,b)=>b.coverage-a.coverage||String(a.created_at).localeCompare(String(b.created_at)));
 return {applications,submissions,interviews,requirements,held:interviews.filter(i=>!notHeld(i)),completed,complete,incomplete,decided,selected,pipelinePeople,openRequirements,health,
  openPositions:openRequirements.reduce((n,r)=>n+Number(r.openings||0),0),completeRate:percent(complete.length,completed.length),selectionRate:percent(selected.length,decided.length),
  decisionCounts:['Selected','Rejected','On hold','Withdrawn'].map(result=>[result,decided.filter(a=>a.client_result===result).length] as [string,number])};
}
