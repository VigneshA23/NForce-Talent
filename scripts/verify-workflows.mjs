import {DatabaseSync} from 'node:sqlite';
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),ts=require('typescript');
const root=resolve(import.meta.dirname,'..'),out=resolve(root,'.sites-runtime/verification');mkdirSync(out,{recursive:true});
function compile(source,file,replace=[]){let code=readFileSync(resolve(root,source),'utf8');if(source==='lib/workspace.ts')code=code.replace(/export async function session\(\):Promise<Member>\{[^\n]+\}/,'export async function session():Promise<Member>{return platformMember()}');for(const [a,b] of replace)code=code.replace(a,b);writeFileSync(resolve(out,file),ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText)}
writeFileSync(resolve(out,'portal-auth.mjs'),'export const portalAccount=async()=>null;');
writeFileSync(resolve(out,'brevo.mjs'),"export const feedbackEmailState=()=>({providerConfigured:true,publicFormConfigured:false,deliveryEnabled:false,senderAddress:'sender@example.com'});export const sendPortalAccessEmail=async message=>{if(globalThis.__failAccessEmail)throw new Error('Email provider unavailable');globalThis.__sentAccess=message;return {messageId:'test-message'}};");
compile('lib/passwords.ts','passwords.mjs');
compile('lib/workspace.ts','workspace.mjs',[["'./portal-auth'","'./portal-auth.mjs'"],["import { env } from 'cloudflare:workers';","const env=globalThis.__testEnv;"],["import { getChatGPTUser } from '@/app/chatgpt-auth';","const getChatGPTUser=async()=>globalThis.__testIdentity;"]]);
compile('lib/feedback-token.ts','feedback-token.mjs',[["import {env} from 'cloudflare:workers';",'const env=globalThis.__testEnv;'],["'./passwords'","'./passwords.mjs'"]]);compile('app/api/feedback/route.ts','feedback-route.mjs',[["'@/lib/workspace'","'./workspace.mjs'"],["'@/lib/feedback-token'","'./feedback-token.mjs'"],["'@/lib/interview-type'","'./interview-type.mjs'"]]);compile('lib/seed.ts','seed.mjs');compile('lib/access-policy.ts','access-policy.mjs');compile('lib/interview-type.ts','interview-type.mjs');compile('lib/requirement-type.ts','requirement-type.mjs');compile('lib/requirement-input.ts','requirement-input.mjs',[["'./requirement-type'","'./requirement-type.mjs'"],["from 'zod'","from 'zod'"]]);compile('lib/feedback-timing.ts','feedback-timing.mjs');writeFileSync(resolve(out,'brevo-followup.mjs'),"export const feedbackEmailState=()=>({providerConfigured:true,publicFormConfigured:true,deliveryEnabled:true});export const publicFeedbackUrl=token=>`https://talent.test/feedback/${encodeURIComponent(token)}`;export const sendFeedbackEmail=async message=>{if(globalThis.__failFeedbackEmail)throw new Error('Email provider unavailable');(globalThis.__feedbackMail??=[]).push(message);return {messageId:'follow-up'}};");compile('lib/feedback-delivery.ts','feedback-delivery.mjs',[["'./workspace'","'./workspace.mjs'"],["'./feedback-token'","'./feedback-token.mjs'"],["'./brevo'","'./brevo-followup.mjs'"],["'./feedback-timing'","'./feedback-timing.mjs'"],["'./interview-type'","'./interview-type.mjs'"]]);compile('app/api/feedback-dispatch/route.ts','dispatch-route.mjs',[["import {env} from 'cloudflare:workers';",'const env=globalThis.__testEnv;'],["'@/lib/workspace'","'./workspace.mjs'"],["'@/lib/feedback-delivery'","'./feedback-delivery.mjs'"]]);compile('lib/reports.ts','reports.mjs',[["'./overview'","'./overview.mjs'"],["'./client-decision'","'./client-decision.mjs'"]]);compile('lib/brevo.ts','brevo-real.mjs',[["import {env} from 'cloudflare:workers';",'const env=globalThis.__testEnv;']]);compile('lib/overview.ts','overview.mjs');compile('lib/client-decision.ts','client-decision.mjs');compile('app/api/workspace/route.ts','route.mjs',[["'@/lib/access-policy'","'./access-policy.mjs'"],["'@/lib/workspace'","'./workspace.mjs'"],["'@/lib/seed'","'./seed.mjs'"],["'@/lib/brevo'","'./brevo.mjs'"],["'@/lib/passwords'","'./passwords.mjs'"],["'@/lib/client-decision'","'./client-decision.mjs'"],["'@/lib/requirement-input'","'./requirement-input.mjs'"],["'@/lib/interview-type'","'./interview-type.mjs'"]]);
const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');for(const file of readdirSync(resolve(root,'drizzle')).filter(x=>x.endsWith('.sql')).sort())sqlite.exec(readFileSync(resolve(root,'drizzle',file),'utf8'));
sqlite.exec("DELETE FROM portal_credentials WHERE member_id='initial-hr-account';DELETE FROM members WHERE id='initial-hr-account'");
function prepared(sql,params=[]){return {sql,params,bind(...p){return prepared(sql,p)},async first(){return sqlite.prepare(sql).get(...params)??null},async all(){return {results:sqlite.prepare(sql).all(...params)}},async run(){const r=sqlite.prepare(sql).run(...params);return {success:true,meta:{changes:Number(r.changes)}}}}}
const DB={prepare:prepared,async batch(items){sqlite.exec('BEGIN');try{const r=[];for(const s of items)r.push(/^\s*SELECT/i.test(s.sql)?await s.all():await s.run());sqlite.exec('COMMIT');return r}catch(e){sqlite.exec('ROLLBACK');throw e}}};
globalThis.__testEnv={DB};globalThis.__sentAccess=null;globalThis.__testIdentity={userId:'owner',email:'owner@example.com',fullName:'Workspace Owner'};
const {GET,POST}=await import(pathToFileURL(resolve(out,'route.mjs')).href);
const post=async body=>{const r=await POST(new Request('https://talent.test/api/workspace',{method:'POST',headers:{'Content-Type':'application/json','Origin':'https://talent.test'},body:JSON.stringify(body)}));return {status:r.status,data:await r.json()}};
let snap=await(await GET()).json();assert.equal(snap.member.role,'hr');assert.equal((await post({action:'seed'})).status,200);snap=await(await GET()).json();assert.equal(snap.people.filter(row=>row.sample===1).length,8);assert.equal(snap.requirements.filter(row=>row.sample===1).length,5);assert.equal(snap.interviews.filter(row=>row.id.startsWith('demo-')).length,5);await post({action:'seed'});assert.equal((await(await GET()).json()).people.filter(row=>row.sample===1).length,8);console.log('PASS sample import is transactional and idempotent alongside production records');
assert.equal((await post({action:'application',personId:'demo-p1',requirementId:'demo-r1'})).status,400);assert.throws(()=>sqlite.prepare("INSERT INTO applications SELECT 'duplicate',person_id,requirement_id,stage,client_result,result_source,jd_version,owner_id,created_at,version FROM applications WHERE id='demo-a1'").run());console.log('PASS duplicate person/requirement blocked in API and database');
let p=await post({action:'person',name:'Test Employee',email:'employee@example.com',kind:'Internal',title:'Developer',skills:'TypeScript',location:'Albany',availability:'Not confirmed',project:''});const personId=p.data.id;assert.equal(p.status,200);p=await post({action:'personEdit',id:personId,name:'Test Employee',email:'employee@example.com',kind:'Internal',title:'Senior Developer',skills:'TypeScript, React',location:'Albany, NY',availability:'Available now',project:'Client readiness'});assert.equal(p.status,200);let updatedPerson=sqlite.prepare('SELECT * FROM people WHERE id=?').get(personId);assert.equal(updatedPerson.title,'Senior Developer');assert.equal(updatedPerson.availability,'Available now');assert.equal((await post({action:'personStatus',id:personId,active:false})).status,200);assert.equal(sqlite.prepare('SELECT active FROM people WHERE id=?').get(personId).active,0);assert.equal((await post({action:'personStatus',id:personId,active:true})).status,200);assert.equal((await post({action:'personEdit',id:personId,name:'Test Employee',email:'arjun@example.com',kind:'Internal',title:'Developer',skills:'TypeScript',location:'Albany',availability:'Available now',project:''})).status,400);console.log('PASS talent profile edit, lifecycle status and duplicate-email protection');
const employeeId='legacy-employee';sqlite.prepare('INSERT INTO members(id,email,name,role,person_id,active) VALUES(?,?,?,?,?,1)').run(employeeId,'employee@example.com','Test Employee','employee',personId);assert.equal((await post({action:'member',name:'Unsupported role',email:'recruiter@example.com',role:'recruiter'})).status,400);
globalThis.__testIdentity={userId:'employee-auth',email:'employee@example.com',fullName:'Test Employee'};assert.equal((await GET()).status,403);assert.equal((await post({action:'requirement',requirementType:'External',title:'Unauthorized',client:'X',location:'NY',skills:'SQL',jd:'X',priority:'Normal',openings:1})).status,403);console.log('PASS legacy employee accounts cannot sign in or write portal records');
globalThis.__testIdentity={userId:'owner',email:'owner@example.com',fullName:'Workspace Owner'};p=await post({action:'member',name:'Observer',email:'admin@example.com',role:'admin'});assert.equal(p.status,200);assert.equal(p.data.emailSent,true);assert.equal(p.data.temporaryPassword,undefined);assert.equal(globalThis.__sentAccess.email,'admin@example.com');assert.ok(globalThis.__sentAccess.temporaryPassword);globalThis.__testIdentity={userId:'admin-auth',email:'admin@example.com',fullName:'Observer'};await GET();p=await post({action:'requirement',requirementType:'External',title:'Integration Engineer',client:'Test Client',location:'Remote',skills:'APIs, TypeScript',jd:'Initial role description',priority:'Normal',openings:1});assert.equal(p.status,200);const adminRequirementId=p.data.id;let adminRequirement=sqlite.prepare('SELECT * FROM requirements WHERE id=?').get(adminRequirementId);assert.equal(adminRequirement.jd_version,1);p=await post({action:'requirementEdit',requirementType:'External',id:adminRequirementId,title:'Senior Integration Engineer',client:'Test Client',location:'Remote',skills:'APIs, TypeScript',jd:'Updated role description',priority:'High',status:'Open',openings:2});assert.equal(p.status,200);adminRequirement=sqlite.prepare('SELECT * FROM requirements WHERE id=?').get(adminRequirementId);assert.equal(adminRequirement.jd_version,2);assert.equal(adminRequirement.openings,2);assert.equal(sqlite.prepare('SELECT count(*) AS count FROM jd_versions WHERE requirement_id=?').get(adminRequirementId).count,2);p=await post({action:'requirementEdit',requirementType:'External',id:adminRequirementId,title:'Senior Integration Engineer',client:'Test Client',location:'Remote',skills:'APIs, TypeScript',jd:'Updated role description',priority:'High',status:'Open',openings:2});assert.equal(p.status,200);assert.equal(sqlite.prepare('SELECT jd_version FROM requirements WHERE id=?').get(adminRequirementId).jd_version,2);assert.equal((await post({action:'requirementStatus',id:adminRequirementId,status:'On hold'})).status,200);assert.equal(sqlite.prepare('SELECT status FROM requirements WHERE id=?').get(adminRequirementId).status,'On hold');assert.equal((await post({action:'task',title:'Please review feedback',due:new Date().toISOString()})).status,200);console.log('PASS account creation emails private temporary access and admin can manage requirements, JD versions, lifecycle status and follow-ups');
globalThis.__testIdentity={userId:'owner',email:'owner@example.com',fullName:'Workspace Owner'};globalThis.__failAccessEmail=true;p=await post({action:'member',name:'Undelivered User',email:'undelivered@example.com',role:'admin'});assert.equal(p.status,400);assert.equal(sqlite.prepare('SELECT id FROM members WHERE email=?').get('undelivered@example.com'),undefined);assert.equal(sqlite.prepare('SELECT member_id FROM portal_credentials WHERE member_id NOT IN (SELECT id FROM members)').get(),undefined);globalThis.__failAccessEmail=false;console.log('PASS failed access email rolls back the account and credential instead of leaving unusable access');
p=await post({action:'task',title:'Review integration feedback',due:'2026-11-21T15:00:00.000Z',timezone:'America/New_York',priority:'High',category:'Requirement',notes:'Confirm the next client step.',assigneeId:'owner',relatedType:'Requirement',relatedId:adminRequirementId});assert.equal(p.status,200);const followupId=p.data.id;let followup=sqlite.prepare('SELECT * FROM tasks WHERE id=?').get(followupId);assert.equal(followup.priority,'High');assert.equal(followup.owner_id,'owner');p=await post({action:'taskEdit',id:followupId,title:'Review updated integration feedback',due:'2026-11-22T16:00:00.000Z',timezone:'America/Chicago',priority:'Normal',category:'Client',notes:'Confirm the decision source.',assigneeId:'owner',relatedType:'Requirement',relatedId:adminRequirementId});assert.equal(p.status,200);followup=sqlite.prepare('SELECT * FROM tasks WHERE id=?').get(followupId);assert.equal(followup.timezone,'America/Chicago');assert.equal(followup.category,'Client');assert.equal((await post({action:'taskStatus',id:followupId,status:'Done'})).status,200);assert.equal(sqlite.prepare('SELECT status FROM tasks WHERE id=?').get(followupId).status,'Done');assert.equal((await post({action:'taskStatus',id:followupId,status:'Open'})).status,200);assert.equal(sqlite.prepare('SELECT completed_at FROM tasks WHERE id=?').get(followupId).completed_at,null);console.log('PASS follow-up ownership, connected records, editing, completion and reopening');
globalThis.__testIdentity={userId:'owner',email:'owner@example.com',fullName:'Workspace Owner'};
p=await post({action:'application',personId,requirementId:'demo-r1'});assert.equal(p.status,200);const applicationId=p.data.id;
p=await post({action:'interview',applicationId,kind:'Internal demo',round:'Self assessment attempt',start:'2026-10-20T14:00:00.000Z',end:'2026-10-20T15:00:00.000Z',timezone:'America/New_York',interviewerId:employeeId,interviewerName:'Test Employee',meetingUrl:''});assert.equal(p.status,400);
p=await post({action:'interview',applicationId,kind:'Internal demo',round:'Technical practice',start:'2026-10-20T14:00:00.000Z',end:'2026-10-20T15:00:00.000Z',timezone:'America/New_York',interviewerId:'owner',interviewerName:'Workspace Owner',meetingUrl:''});assert.equal(p.status,200);const interviewId=p.data.id;
assert.equal((await post({action:'interviewEdit',id:interviewId,kind:'Internal demo',round:'Technical practice – updated',start:'2026-10-20T15:00:00.000Z',end:'2026-10-20T16:00:00.000Z',timezone:'America/New_York',interviewerId:'owner',interviewerName:'Workspace Owner',meetingUrl:'https://meet.example.com/practice'})).status,200);let editedInterview=sqlite.prepare('SELECT * FROM interviews WHERE id=?').get(interviewId);assert.equal(editedInterview.round,'Technical practice – updated');assert.equal(editedInterview.attendance,'Rescheduled');
const assessment={readiness:'Ready with preparation',strengths:'Explains APIs clearly',gaps:'SQL tuning practice',recommendation:'Review query plans',technical:3,communication:4,problemSolving:null};assert.equal((await post({action:'assessment',id:interviewId,assessment})).status,400);await post({action:'attendance',id:interviewId,attendance:'Completed'});assert.equal((await post({action:'interviewEdit',id:interviewId,kind:'Internal demo',round:'Late edit',start:'2026-10-20T17:00:00.000Z',end:'2026-10-20T18:00:00.000Z',timezone:'America/New_York',interviewerId:'owner',interviewerName:'Workspace Owner',meetingUrl:''})).status,200);assert.equal(sqlite.prepare('SELECT attendance FROM interviews WHERE id=?').get(interviewId).attendance,'Completed');assert.equal((await post({action:'assessment',id:interviewId,assessment})).status,200);assert.equal((await post({action:'assessment',id:interviewId,assessment})).status,400);
const hrFeedback={summary:'Clear technical discussion with a focused follow-up.',strengths:'API communication',improvements:'SQL tuning examples',nextStep:'Review query plans before client round',overall:'Positive'};assert.equal((await post({action:'hrFeedback',id:interviewId,feedback:hrFeedback})).status,200);assert.equal(JSON.parse(sqlite.prepare('SELECT hr_feedback FROM interviews WHERE id=?').get(interviewId).hr_feedback).overall,'Positive');
globalThis.__testIdentity={userId:'employee-auth',email:'employee@example.com',fullName:'Test Employee'};assert.equal((await GET()).status,403);assert.equal((await post({action:'hrFeedback',id:interviewId,feedback:hrFeedback})).status,403);
globalThis.__testIdentity={userId:'owner',email:'owner@example.com',fullName:'Workspace Owner'};await post({action:'release',id:interviewId});snap=await(await GET()).json();assert.equal(JSON.parse(snap.interviews.find(i=>i.id===interviewId).assessment).problemSolving,null);assert.equal(snap.applications.find(a=>a.id===applicationId).client_result,'Pending');console.log('PASS schedule editing, HR-only notes, internal assessment release and independent client outcome');
{
const asOwner=()=>{globalThis.__testIdentity={userId:'owner',email:'owner@example.com',fullName:'Workspace Owner'}},asAdmin=()=>{globalThis.__testIdentity={userId:'admin-auth',email:'admin@example.com'}};
const adminMemberId=sqlite.prepare("SELECT id FROM members WHERE lower(email)='admin@example.com'").get().id;
const qa={topics:'APIs and SQL',questions:[{question:'Explain indexing',answer:'Covered b-tree basics'},{question:'Describe a join',answer:'Inner versus left join'}],strengths:'Clear explanations',improvements:'More depth on tuning',performance:'Good',result:'Next round',notes:''};
const roundAssessment={readiness:'Ready with preparation',strengths:'Structured answers',gaps:'Tuning depth',recommendation:'Practise query plans',technical:4,communication:3,problemSolving:null};
const schedule=async(appId,name)=>{const r=await post({action:'interview',applicationId:appId,kind:'Client',round:name,start:'2026-10-21T14:00:00.000Z',end:'2026-10-21T15:00:00.000Z',timezone:'America/New_York',interviewerName:'Client panel',meetingUrl:''});assert.equal(r.status,200);return r.data.id};
const revision=(iid,kind)=>sqlite.prepare('SELECT actor_id FROM feedback_revisions WHERE interview_id=? AND kind=? ORDER BY created_at DESC').get(iid,kind);
const row=iid=>sqlite.prepare('SELECT * FROM interviews WHERE id=?').get(iid);
asOwner();
const ext=await post({action:'person',name:'External Candidate',email:'external-candidate@example.com',kind:'External',title:'Engineer',skills:'Java',location:'Remote',availability:'Available',project:''});assert.equal(ext.status,200);const externalId=ext.data.id;
const extApp=await post({action:'application',personId:externalId,requirementId:'demo-r1'});assert.equal(extApp.status,200);
for(const [label,appId] of [['Internal',applicationId],['External',extApp.data.id]]){
 for(const actor of ['owner','admin']){
  actor==='owner'?asOwner():asAdmin();
  const iid=await schedule(appId,`${label} round by ${actor}`);
  assert.equal(row(iid).round_result,'Pending');
  assert.equal((await post({action:'roundResult',id:iid,result:'Pass'})).status,400);assert.equal(row(iid).round_result,'Pending');
  const early=await post({action:'feedback',id:iid,feedback:qa});assert.equal(early.status,400);assert.match(early.data.error,/questions & answers/i);assert.doesNotMatch(early.data.error,/reflection/i);assert.equal((await post({action:'assessment',id:iid,assessment:roundAssessment})).status,400);
  assert.equal((await post({action:'attendance',id:iid,attendance:'Completed'})).status,200);
  for(const answer of ['','   ',undefined]){const bad=await post({action:'feedback',id:iid,feedback:{...qa,questions:[{question:'Explain indexing',answer}]}});assert.equal(bad.status,400);assert.match(bad.data.error,/answer/i);assert.equal(row(iid).employee_feedback,null)}
  assert.equal((await post({action:'feedback',id:iid,feedback:qa})).status,200);
  assert.deepEqual(JSON.parse(row(iid).employee_feedback).questions,qa.questions);
  assert.equal(JSON.parse(row(iid).employee_feedback).questions.length,2);assert.equal(revision(iid,'employee').actor_id,actor==='owner'?'owner':adminMemberId);
  assert.equal((await post({action:'feedback',id:iid,feedback:qa})).status,400);
  assert.equal((await post({action:'assessment',id:iid,assessment:roundAssessment})).status,200);
  assert.equal(JSON.parse(row(iid).assessment).readiness,'Ready with preparation');assert.equal(revision(iid,'assessment').actor_id,actor==='owner'?'owner':adminMemberId);
  assert.equal((await post({action:'assessment',id:iid,assessment:roundAssessment})).status,400);
  assert.equal((await post({action:'roundResult',id:iid,result:'Maybe'})).status,400);
  for(const result of ['Pass','Fail','Hold','Pending']){assert.equal((await post({action:'roundResult',id:iid,result})).status,200);assert.equal(row(iid).round_result,result)}
  assert.equal((await post({action:'roundResult',id:iid,result:'Pass'})).status,200);
  assert.equal((await post({action:'attendance',id:iid,attendance:'Cancelled'})).status,200);assert.equal(row(iid).round_result,'Pending');assert.ok(row(iid).employee_feedback&&row(iid).assessment);assert.ok(sqlite.prepare("SELECT id FROM activity WHERE entity_id=? AND action LIKE 'Reset round result to Pending%'").get(iid));assert.equal((await post({action:'roundResult',id:iid,result:'Pass'})).status,400);assert.equal((await post({action:'attendance',id:iid,attendance:'Completed'})).status,200);assert.equal(row(iid).round_result,'Pending');
  assert.equal((await post({action:'attendance',id:iid,attendance:'Cancelled'})).status,200);p=await post({action:'release',id:iid});assert.equal(p.status,400);assert.match(p.data.error,/completed interview/);assert.equal(row(iid).released,0);assert.equal((await post({action:'attendance',id:iid,attendance:'Completed'})).status,200);assert.equal((await post({action:'release',id:iid})).status,200);assert.equal(row(iid).released,1);
  snap=await(await (async()=>GET())()).json();assert.equal(snap.applications.find(a=>a.id===appId).client_result,'Pending');
  assert.ok(snap.feedback_revisions.some(r=>r.interview_id===iid&&r.kind==='employee'&&!('body' in r)));
 }
}
globalThis.__testIdentity={userId:'employee-auth',email:'employee@example.com',fullName:'Test Employee'};assert.equal((await post({action:'roundResult',id:interviewId,result:'Pass'})).status,403);assert.equal((await post({action:'feedback',id:interviewId,feedback:qa})).status,403);
asOwner();assert.equal((await post({action:'personDelete',id:externalId})).status,200);
console.log('PASS HR and Admin record Q&A, assessment and round result for internal and external candidates; round result defaults to Pending and is Completed-only');
}
{
 globalThis.__testIdentity={userId:'owner',email:'owner@example.com',fullName:'Workspace Owner'};globalThis.__testEnv.FEEDBACK_TOKEN_SECRET='workflow-test-feedback-secret-0123456789';
 const {createFeedbackToken,feedbackTokenHash}=await import(pathToFileURL(resolve(out,'feedback-token.mjs')).href),feedbackRoute=await import(pathToFileURL(resolve(out,'feedback-route.mjs')).href);
 const publicGet=async token=>{const r=await feedbackRoute.GET(new Request(`https://talent.test/api/feedback?token=${encodeURIComponent(token)}`));return {status:r.status,data:await r.json()}};
 const publicPost=async token=>{const r=await feedbackRoute.POST(new Request('https://talent.test/api/feedback',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://talent.test'},body:JSON.stringify({token,topics:'APIs',questions:[{question:'Explain indexing',answer:'Covered'}],strengths:'Clear',improvements:'Depth',performance:'Good',result:'Next round',notes:''})}));return {status:r.status,data:await r.json()}};
 const made=await post({action:'interview',applicationId,kind:'Client',round:'Public feedback guard',start:'2026-10-22T14:00:00.000Z',end:'2026-10-22T15:00:00.000Z',timezone:'America/New_York',interviewerName:'Client panel',meetingUrl:''});assert.equal(made.status,200);const fid=made.data.id;
 assert.equal((await post({action:'attendance',id:fid,attendance:'Completed'})).status,200);
 const requestId='public-feedback-guard-request',now=Date.now(),secureToken=await createFeedbackToken(requestId);
 sqlite.prepare("INSERT INTO feedback_requests(id,interview_id,token_hash,status,scheduled_at,sent_at,last_sent_at,expires_at,reminder_count,created_by,created_at) VALUES(?,?,?,'Sent',?,?,?,?,0,'automation',?)").run(requestId,fid,feedbackTokenHash(secureToken),now,now,now,now+7*86400000,now);
 const frow=()=>sqlite.prepare('SELECT f.status,f.opened_at,f.submitted_at,i.employee_feedback FROM feedback_requests f JOIN interviews i ON i.id=f.interview_id WHERE f.id=?').get(requestId);
 for(const status of ['Cancelled','Candidate no-show','Rescheduled']){
  assert.equal((await post({action:'attendance',id:fid,attendance:status})).status,200);
  const g=await publicGet(secureToken);assert.equal(g.status,400);assert.match(g.data.error,/not currently open/);
  const s=await publicPost(secureToken);assert.equal(s.status,400);assert.match(s.data.error,/not currently open/);
  assert.equal(frow().employee_feedback,null);assert.equal(frow().opened_at,null);assert.equal(frow().submitted_at,null);assert.equal(frow().status,'Sent');
 }
 assert.equal((await post({action:'attendance',id:fid,attendance:'Completed'})).status,200);
 const ok=await publicGet(secureToken);assert.equal(ok.status,200);assert.equal(ok.data.status,'Open');
 assert.equal((await publicPost(secureToken)).status,200);assert.ok(frow().employee_feedback);assert.equal(frow().status,'Submitted');
 assert.equal((await publicPost(secureToken)).status,400);
 assert.equal(sqlite.prepare("SELECT actor_id FROM feedback_revisions WHERE interview_id=? AND kind='employee'").get(fid).actor_id,'secure-feedback-form');
 assert.equal((await post({action:'interviewDelete',id:fid})).status,200);
 console.log('PASS public feedback form is open only while the interview is Completed; an already-issued token is blocked after Cancelled, Rescheduled or No-show and works again once Completed');
}
{
 globalThis.__testIdentity={userId:'owner',email:'owner@example.com',fullName:'Workspace Owner'};
 const appRow=id=>sqlite.prepare('SELECT client_result,version FROM applications WHERE id=?').get(id);
 const decide=(applicationId,result)=>post({action:'result',applicationId,result,source:'Client contact',version:appRow(applicationId).version});
 const made=await post({action:'person',name:'Decision Rule',email:'decision-rule@example.com',kind:'External',title:'Engineer',skills:'Java',location:'Remote',availability:'Available',project:''});assert.equal(made.status,200);
 const app=await post({action:'application',personId:made.data.id,requirementId:'demo-r1'});assert.equal(app.status,200);const aid=app.data.id;
 const blocked=async result=>{const r=await decide(aid,result);assert.equal(r.status,400,result);assert.match(r.data.error,/round (with a round )?result/i);assert.equal(appRow(aid).client_result,'Pending')};
 const allowed=async result=>{assert.equal((await decide(aid,result)).status,200,result);assert.equal(appRow(aid).client_result,result)};
 const round=async day=>{const r=await post({action:'interview',applicationId:aid,kind:'Client',round:`Decision round ${day}`,start:`2026-10-${day}T14:00:00.000Z`,end:`2026-10-${day}T15:00:00.000Z`,timezone:'America/New_York',interviewerName:'Client panel',meetingUrl:''});assert.equal(r.status,200);return r.data.id};
 const attend=async(id,attendance)=>assert.equal((await post({action:'attendance',id,attendance})).status,200);
 const outcome=async(id,result)=>assert.equal((await post({action:'roundResult',id,result})).status,200);
 const noInterview=async()=>{for(const d of ['Selected','On hold'])await blocked(d);for(const d of ['Rejected','Withdrawn']){await allowed(d);await allowed('Pending')}};
 const everyBlocked=async()=>{for(const d of ['Selected','Rejected','On hold','Withdrawn'])await blocked(d)};
 await noInterview();
 // Only cancelled or no-show rounds counts as no interview; a scheduled or rescheduled round blocks every decision.
 const dropped=await round(21),missed=await round(22);await everyBlocked();
 await attend(dropped,'Cancelled');await everyBlocked();await attend(missed,'Candidate no-show');await noInterview();
 await attend(dropped,'Rescheduled');await everyBlocked();await attend(dropped,'Cancelled');
 const first=await round(23);await blocked('Selected');await attend(first,'Completed');
 await allowed('Pending');for(const d of ['Selected','Rejected','On hold','Withdrawn'])await blocked(d);
 for(const [r,d] of [['Pass','Selected'],['Pass','Rejected'],['Fail','Rejected'],['Hold','On hold'],['Fail','Withdrawn']]){await outcome(first,r);await allowed(d);await allowed('Pending')}
 await outcome(first,'Pass');const second=await round(24);await blocked('Selected');await attend(second,'Cancelled');await allowed('Selected');
 // With an official decision recorded, the round result cannot go back to Pending, directly or by leaving Completed.
 const roundRow=()=>sqlite.prepare('SELECT attendance,round_result,version FROM interviews WHERE id=?').get(first),before=roundRow();
 for(const body of [{action:'roundResult',id:first,result:'Pending'},...['Cancelled','Rescheduled','Candidate no-show','Scheduled'].map(attendance=>({action:'attendance',id:first,attendance}))]){const r=await post(body);assert.equal(r.status,400);assert.equal(r.data.error,'Round Result cannot be changed to Pending after an official client decision has been recorded.');assert.deepEqual(roundRow(),before);assert.equal(appRow(aid).client_result,'Selected')}
 await outcome(first,'Hold');await outcome(first,'Pass');
 // Once the decision is back to Pending the round result can be reverted again.
 await allowed('Pending');await outcome(first,'Pending');
 // Existing records holding a decision against a Pending round stay readable and unchanged.
 sqlite.prepare("UPDATE applications SET client_result='Selected' WHERE id=?").run(aid);await outcome(first,'Pending');
 const snapshot=await(await GET()).json();assert.equal(snapshot.applications.find(a=>a.id===aid).client_result,'Selected');
 assert.equal((await decide(aid,'Rejected')).status,400);assert.equal(appRow(aid).client_result,'Selected');await allowed('Pending');
 // Deleting interviews must not leave a decision that could not have been recorded without them.
 const remove=id=>post({action:'interviewDelete',id}),stored=id=>Boolean(sqlite.prepare('SELECT id FROM interviews WHERE id=?').get(id));
 const refused=async(id,decision)=>{const r=await remove(id);assert.equal(r.status,400,decision);assert.match(r.data.error,/recorded client decision depends on it/);assert.ok(stored(id));assert.equal(appRow(aid).client_result,decision)};
 await outcome(first,'Pass');
 for(const decision of ['Selected','On hold']){await allowed(decision);await refused(first,decision);await allowed('Pending')}
 // Still valid afterwards, so deleted as before: a cancelled round, one of two completed rounds, and any round behind a rejection.
 const third=await round(25);await attend(third,'Completed');await outcome(third,'Pass');await allowed('Selected');
 for(const id of [second,third]){assert.equal((await remove(id)).status,200);assert.ok(!stored(id))}
 await refused(first,'Selected');await allowed('Pending');await allowed('Rejected');assert.equal((await remove(first)).status,200);assert.equal(appRow(aid).client_result,'Rejected');
 assert.equal((await post({action:'personDelete',id:made.data.id})).status,200);
 console.log('PASS official client decision needs a finalized round result on every round; round result and decision stay independent');
}
{
 const {overviewSummary,attentionChecker,NEW_WORKFLOW_GO_LIVE_AT}=await import(pathToFileURL(resolve(out,'overview.mjs')).href);
 const owner={userId:'owner',email:'owner@example.com',fullName:'Workspace Owner'},admin={userId:'admin-auth',email:'admin@example.com',fullName:'Observer'};
 globalThis.__testIdentity=owner;
 const empty=overviewSummary({people:[],requirements:[],applications:[],interviews:[],tasks:[],activity:[]});assert.deepEqual(empty.attention,[]);
 let reasons;const listed=async id=>{const data=await(await GET()).json(),s=overviewSummary(data);reasons=s.reasons;assert.equal(s.attention.length,s.needsFeedback.length+s.attendanceMissing.length);return s.needsFeedback.find(i=>i.id===id)};
 const count=async()=>overviewSummary(await(await GET()).json()).needsFeedback.length;
 const person=await post({action:'person',name:'Attention Candidate',email:'attention@example.com',kind:'External',title:'Engineer',skills:'Java',location:'Remote',availability:'Available',project:''});assert.equal(person.status,200);
 const req=await post({action:'requirement',requirementType:'External',title:'Attention role',client:'Test Client',location:'Remote',skills:'Java',jd:'Test',priority:'Normal',openings:1});assert.equal(req.status,200);
 const app=await post({action:'application',personId:person.data.id,requirementId:req.data.id});assert.equal(app.status,200);
 // Dated a day after go-live, so the full completeness rule applies whatever today's date or the release time is.
 const afterGoLive=hours=>new Date(Date.parse(NEW_WORKFLOW_GO_LIVE_AT)+hours*3600000).toISOString();
 const made=await post({action:'interview',applicationId:app.data.id,kind:'Client',round:'Attention round',start:afterGoLive(24),end:afterGoLive(25),timezone:'America/New_York',interviewerName:'Client panel',meetingUrl:''});const nid=made.data.id;
 const attend=async attendance=>assert.equal((await post({action:'attendance',id:nid,attendance})).status,200);
 const base=await count();
 for(const status of ['Cancelled','Candidate no-show','Rescheduled','Scheduled']){await attend(status);assert.equal(await listed(nid),undefined);assert.equal(await count(),base)}
 await attend('Completed');
 const item=await listed(nid);assert.ok(item);assert.deepEqual(reasons(item),['Questions & answers','Assessment','Round result']);assert.equal(await count(),base+1);
 assert.equal(item.application_id,app.data.id);
 globalThis.__testIdentity=admin;assert.ok(await listed(nid));const adminCount=await count();globalThis.__testIdentity=owner;assert.equal(adminCount,await count());
 globalThis.__testIdentity={userId:'employee-auth',email:'employee@example.com'};assert.equal((await GET()).status,403);globalThis.__testIdentity=owner;
 assert.equal((await post({action:'feedback',id:nid,feedback:{topics:'APIs',questions:[{question:'Explain indexing',answer:'Covered'}],strengths:'',improvements:'',performance:'Good',result:'Pending',notes:''}})).status,200);
 assert.deepEqual(reasons(await listed(nid)),['Assessment','Round result']);
 assert.equal((await post({action:'assessment',id:nid,assessment:{readiness:'Ready with preparation',strengths:'Clear',gaps:'Depth',recommendation:'Practise',technical:4,communication:3,problemSolving:null}})).status,200);
 assert.deepEqual(reasons(await listed(nid)),['Round result']);
 assert.equal((await post({action:'roundResult',id:nid,result:'Pass'})).status,200);
 assert.equal(await listed(nid),undefined);assert.equal(await count(),base);
 assert.equal((await post({action:'personDelete',id:person.data.id})).status,200);assert.equal((await post({action:'requirementDelete',id:req.data.id})).status,200);
 {
  const goLive=Date.parse(NEW_WORKFLOW_GO_LIVE_AT),before=new Date(goLive-86400000).toISOString(),after=new Date(goLive+3600000).toISOString(),all=['Questions & answers','Assessment','Round result'];
  const snapshot=(extra={},activity=[],kind='External')=>{const i={id:'h1',application_id:'a1',kind:'Client',attendance:'Completed',start:before,end:before,created_at:before,round_result:'Pending',employee_feedback:null,assessment:null,...extra};return attentionChecker({people:[{id:'p1',kind}],applications:[{id:'a1',person_id:'p1'}],activity})(i)};
  const marked=created_at=>[{action:'Marked interview completed',entity_id:'h1',created_at}];
  // Before go-live: only the earlier rule applies.
  assert.deepEqual(snapshot(),[]);assert.deepEqual(snapshot({},marked(before)),[]);
  assert.deepEqual(snapshot({},[],'Internal'),['Questions & answers']);assert.deepEqual(snapshot({kind:'Internal demo'}),['Assessment']);
  assert.deepEqual(snapshot({employee_feedback:'{}'},[],'Internal'),[]);
  // Any one of end, entry or completion on/after go-live switches to the full rule, including exactly at go-live.
  for(const extra of [{end:after},{created_at:after},{end:new Date(goLive).toISOString()}])assert.deepEqual(snapshot(extra),all);
  assert.deepEqual(snapshot({},marked(after)),all);
  assert.deepEqual(snapshot({},[{action:'Marked interview completed',entity_id:'other',created_at:after}]),[]);
  for(const attendance of ['Cancelled','Candidate no-show'])assert.deepEqual(snapshot({attendance,end:after}),[]);
  console.log('PASS interviews from before go-live keep the earlier Needs Attention rule');
 }
 console.log('PASS Needs Attention lists completed interviews until Q&A, assessment and round result are recorded, with matching counts for Super Admin and Administrator');
}
{
 const owner={userId:'owner',email:'owner@example.com',fullName:'Workspace Owner'};globalThis.__testIdentity=owner;globalThis.__testEnv.FEEDBACK_TOKEN_SECRET='workflow-test-feedback-secret-0123456789';
 const {dispatchFeedbackRequests}=await import(pathToFileURL(resolve(out,'feedback-delivery.mjs')).href),dispatchRoute=await import(pathToFileURL(resolve(out,'dispatch-route.mjs')).href),publicRoute=await import(pathToFileURL(resolve(out,'feedback-route.mjs')).href);
 const HOUR=3600000,ago=hours=>new Date(Date.now()-hours*HOUR).toISOString(),mail=()=>globalThis.__feedbackMail??=[];
 const req=await post({action:'requirement',requirementType:'External',title:'Follow-up role',client:'Test Client',location:'Remote',skills:'Java',jd:'Test',priority:'Normal',openings:1});assert.equal(req.status,200);
 const people=[];
 const candidate=async(key,kind)=>{const p=await post({action:'person',name:`Follow ${key}`,email:`follow-${key}@example.com`,kind,title:'Engineer',skills:'Java',location:'Remote',availability:'Available',project:''});assert.equal(p.status,200);people.push(p.data.id);const a=await post({action:'application',personId:p.data.id,requirementId:req.data.id});assert.equal(a.status,200);return a.data.id};
 const interview=async(appId,endedHoursAgo,status='Completed')=>{const r=await post({action:'interview',applicationId:appId,kind:'Client',round:'Follow-up round',start:ago(endedHoursAgo+1),end:ago(endedHoursAgo),timezone:'America/New_York',interviewerName:'Client panel',meetingUrl:''});assert.equal(r.status,200);if(status!=='Scheduled')assert.equal((await post({action:'attendance',id:r.data.id,attendance:status})).status,200);return r.data.id};
 const run=interviewId=>dispatchFeedbackRequests({interviewId});
 const requests=iid=>sqlite.prepare('SELECT * FROM feedback_requests WHERE interview_id=?').all(iid);
 const internal=await candidate('internal','Internal');
 // Not due before 48 hours; exactly one request and email once due, however often it runs.
 const due=await interview(internal,47);let summary=await run(due);assert.equal(summary.sent,0);assert.equal(requests(due).length,0);assert.equal(mail().length,0);
 sqlite.prepare('UPDATE interviews SET end=? WHERE id=?').run(ago(49),due);
 summary=await run(due);assert.equal(summary.sent,1);assert.equal(requests(due).length,1);assert.equal(requests(due)[0].status,'Sent');assert.equal(mail().length,1);assert.equal(mail()[0].email,'follow-internal@example.com');assert.equal(mail()[0].reminder,false);
 assert.equal((await run(due)).sent,0);assert.equal(requests(due).length,1);assert.equal(mail().length,1);
 const secure=decodeURIComponent(mail()[0].feedbackUrl.split('/feedback/')[1]);
 const open=await publicRoute.GET(new Request(`https://talent.test/api/feedback?token=${encodeURIComponent(secure)}`));assert.equal(open.status,200);
 // One reminder, 48 hours after the first email, reusing the same request and link.
 const age=hours=>sqlite.prepare('UPDATE feedback_requests SET last_sent_at=? WHERE interview_id=?').run(Date.now()-hours*HOUR,due);
 age(47);assert.equal((await run(due)).reminded,0);age(49);assert.equal((await run(due)).reminded,1);assert.equal(mail()[1].reminder,true);assert.equal(mail()[1].feedbackUrl,mail()[0].feedbackUrl);{const times=sqlite.prepare('SELECT start,end FROM interviews WHERE id=?').get(requests(due)[0].interview_id);assert.notEqual(times.start,times.end);assert.deepEqual([mail()[0].interviewDate,mail()[1].interviewDate],[times.start,times.start])}age(49);assert.equal((await run(due)).reminded,0);assert.equal(mail().length,2);assert.equal(requests(due).length,1);
 // A finished request does not use up the run limit and starve a newer interview.
 await dispatchFeedbackRequests({limit:50});const newer=await interview(internal,50);summary=await dispatchFeedbackRequests({limit:1});assert.equal(summary.sent,1);assert.equal(requests(newer).length,1);
 // Submitted feedback is never emailed again.
 const answered=await publicRoute.POST(new Request('https://talent.test/api/feedback',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://talent.test'},body:JSON.stringify({token:secure,topics:'APIs',questions:[{question:'Explain indexing',answer:'Covered'}],strengths:'Clear',improvements:'Depth',performance:'Good',result:'Next round',notes:''})}));assert.equal(answered.status,200);
 let sent=mail().length;age(100);assert.equal((await run(due)).checked,0);assert.equal((await dispatchFeedbackRequests({interviewId:due,force:true})).checked,0);assert.equal(mail().length,sent);
 // Only Completed Internal interviews qualify.
 for(const status of ['Cancelled','Candidate no-show','Scheduled','Rescheduled']){const iid=await interview(internal,60,status);assert.equal((await run(iid)).checked,0,status);assert.equal(requests(iid).length,0)}
 const external=await interview(await candidate('external','External'),60);assert.equal((await run(external)).checked,0);assert.equal(requests(external).length,0);assert.equal(mail().length,sent);
 // A failed send is retried on the same request; an expired request is left alone.
 const flaky=await interview(internal,70);globalThis.__failFeedbackEmail=true;assert.equal((await run(flaky)).failed,1);assert.equal(requests(flaky)[0].status,'Failed');globalThis.__failFeedbackEmail=false;assert.equal((await run(flaky)).sent,1);assert.equal(requests(flaky).length,1);assert.equal(requests(flaky)[0].status,'Sent');
 sqlite.prepare('UPDATE feedback_requests SET expires_at=?,last_sent_at=? WHERE interview_id=?').run(Date.now()-1,Date.now()-100*HOUR,flaky);sent=mail().length;assert.equal((await run(flaky)).reminded,0);assert.equal(mail().length,sent);
 // The scheduler entry point needs the job key or a signed-in HR/Admin.
 const trigger=authorization=>dispatchRoute.POST(new Request('https://talent.test/api/feedback-dispatch',{method:'POST',headers:authorization?{authorization}:{},body:'{}'}));
 globalThis.__testEnv.FEEDBACK_JOB_KEY='workflow-job-key';globalThis.__testIdentity=null;assert.equal((await trigger()).status,401);assert.equal((await trigger('Bearer wrong')).status,401);assert.equal((await trigger('Bearer workflow-job-key')).status,200);
 delete globalThis.__testEnv.FEEDBACK_JOB_KEY;globalThis.__testIdentity=owner;
 for(const id of people)assert.equal((await post({action:'personDelete',id})).status,200);assert.equal((await post({action:'requirementDelete',id:req.data.id})).status,200);
 console.log('PASS feedback follow-up emails once after 48 hours to Completed Internal interviews only, with a working secure link, one reminder, retry and no duplicates');
}
{
 const owner={userId:'owner',email:'owner@example.com',fullName:'Workspace Owner'};globalThis.__testIdentity=owner;
 const row=id=>sqlite.prepare('SELECT requirement_type,client,title FROM requirements WHERE id=?').get(id);
 const fields={title:'Typed role',location:'Remote',skills:'Java',jd:'Typed description',priority:'Normal',openings:1};
 const create=extra=>post({action:'requirement',...fields,...extra}),change=(id,extra)=>post({action:'requirementEdit',id,status:'Open',...fields,...extra});
 // A row written before the column existed reads as External.
 sqlite.prepare("INSERT INTO requirements(id,title,client,location,skills,jd,priority,status,openings,owner_id,created_at) VALUES('legacy-req','Legacy role','Old Client','Remote','Java','Legacy','Normal','Open',1,'owner','2026-01-01')").run();
 assert.equal((await(await GET()).json()).requirements.find(r=>r.id==='legacy-req').requirement_type,'External');assert.equal(row('legacy-req').client,'Old Client');
 for(const bad of [{client:'X'},{requirementType:'',client:'X'},{requirementType:'Contract',client:'X'}]){const r=await create(bad);assert.equal(r.status,400);assert.match(r.data.error,/requirement type/i);assert.equal((await change('legacy-req',bad)).status,400)}
 for(const bad of [{requirementType:'External'},{requirementType:'External',client:'  '}]){const r=await create(bad);assert.equal(r.status,400);assert.match(r.data.error,/client or hiring organization/i)}
 assert.equal(row('legacy-req').title,'Legacy role');
 const internal=await create({requirementType:'Internal'}),external=await create({requirementType:'External',client:'Acme'});assert.equal(internal.status,200);assert.equal(external.status,200);
 assert.deepEqual([row(internal.data.id).requirement_type,row(internal.data.id).client],['Internal','NForce One']);assert.deepEqual([row(external.data.id).requirement_type,row(external.data.id).client],['External','Acme']);
 const listed=(await(await GET()).json()).requirements;assert.equal(listed.find(r=>r.id===internal.data.id).requirement_type,'Internal');assert.equal(listed.find(r=>r.id===external.data.id).requirement_type,'External');
 assert.equal((await change(internal.data.id,{requirementType:'External'})).status,400);assert.equal(row(internal.data.id).requirement_type,'Internal');
 assert.equal((await change(internal.data.id,{requirementType:'External',client:'Acme'})).status,200);assert.equal(row(internal.data.id).requirement_type,'External');
 assert.equal((await change(internal.data.id,{requirementType:'Internal',client:'Platform team'})).status,200);assert.deepEqual([row(internal.data.id).requirement_type,row(internal.data.id).client],['Internal','Platform team']);
 // Every candidate type can be linked to and interviewed for either requirement type.
 const people=[];
 for(const kind of ['Internal','External']){const p=await post({action:'person',name:`Typed ${kind}`,email:`typed-${kind.toLowerCase()}@example.com`,kind,title:'Engineer',skills:'Java',location:'Remote',availability:'Available',project:''});assert.equal(p.status,200);people.push(p.data.id);
  for(const requirementId of [internal.data.id,external.data.id]){const a=await post({action:'application',personId:p.data.id,requirementId});assert.equal(a.status,200);assert.equal((await post({action:'interview',applicationId:a.data.id,kind:'Client',clientName:'Acme',round:'Typed round',start:'2026-10-26T14:00:00.000Z',end:'2026-10-26T15:00:00.000Z',timezone:'America/New_York',interviewerName:'Panel',meetingUrl:''})).status,200)}
  assert.equal(sqlite.prepare('SELECT kind FROM people WHERE id=?').get(p.data.id).kind,kind)}
 for(const id of people)assert.equal((await post({action:'personDelete',id})).status,200);
 // Location is optional on create and edit for both types; blank is stored as an empty string.
 const location=id=>sqlite.prepare('SELECT location FROM requirements WHERE id=?').get(id).location;
 for(const requirementType of ['Internal','External']){const client=requirementType==='External'?'Acme':'';
  for(const [input,stored] of [[{location:''},''],[{location:'   '},''],[{location:undefined},''],[{location:'Hyderabad'},'Hyderabad']]){const r=await create({requirementType,client,...input});assert.equal(r.status,200);assert.equal(location(r.data.id),stored);
   assert.equal((await change(r.data.id,{requirementType,client,location:'Pune'})).status,200);assert.equal(location(r.data.id),'Pune');assert.equal((await change(r.data.id,{requirementType,client,location:''})).status,200);assert.equal(location(r.data.id),'');
   assert.equal((await(await GET()).json()).requirements.find(x=>x.id===r.data.id).location,'');assert.equal((await post({action:'requirementDelete',id:r.data.id})).status,200)}}
 assert.equal(location('legacy-req'),'Remote');
 for(const id of ['legacy-req',internal.data.id,external.data.id])assert.equal((await post({action:'requirementDelete',id})).status,200);
 console.log('PASS requirement type is required, stored and editable; existing rows read External; candidate type stays independent');
}
{
 const owner={userId:'owner',email:'owner@example.com',fullName:'Workspace Owner'};globalThis.__testIdentity=owner;
 const {interviewTypeLabel,interviewOrganization}=await import(pathToFileURL(resolve(out,'interview-type.mjs')).href);
 const row=id=>sqlite.prepare('SELECT * FROM interviews WHERE id=?').get(id);
 const ok=async body=>{const r=await post(body);assert.equal(r.status,200,JSON.stringify(r.data));return r.data.id};
 const person=(name,kind)=>ok({action:'person',name,email:`${name.toLowerCase().replaceAll(' ','-')}@example.com`,kind,title:'Engineer',skills:'Java',location:'Remote',availability:'Available',project:''});
 const requirement=(title,requirementType,client)=>ok({action:'requirement',title,requirementType,client,location:'',skills:'Java',jd:'x',priority:'Normal',openings:2});
 const link=(personId,requirementId)=>ok({action:'application',personId,requirementId});
 const times=day=>({start:`2026-10-${day}T14:00:00.000Z`,end:`2026-10-${day}T15:00:00.000Z`,timezone:'America/New_York',interviewerName:'Panel',meetingUrl:''});
 const internalRole=await requirement('Platform role','Internal',''),clientRole=await requirement('Client role','External','Acme');
 const outsider=await person('Outside Candidate','External'),employee=await person('Our Employee','Internal');
 const inApp=await link(outsider,internalRole),outApp=await link(employee,clientRole);
 // Interview type and client name are stored on the interview.
 const internal=await ok({action:'interview',applicationId:inApp,kind:'NForce One',clientName:'Ignored',round:'L1',...times('05')});
 assert.deepEqual([row(internal).kind,row(internal).client_name],['NForce One','']);
 const external=await ok({action:'interview',applicationId:outApp,kind:'Client',round:'L1',...times('06')});assert.equal(row(external).client_name,'Acme');
 assert.equal((await post({action:'interview',applicationId:inApp,kind:'Client',round:'No client',...times('07')})).status,400);
 const added=await ok({action:'interview',applicationId:inApp,kind:'Client',clientName:'Brand New Client',round:'Added client',...times('08')});assert.equal(row(added).client_name,'Brand New Client');
 await ok({action:'interviewEdit',id:added,kind:'Client',round:'Added client',...times('08')});assert.equal(row(added).client_name,'Brand New Client');
 await ok({action:'interviewEdit',id:added,kind:'NForce One',round:'Added client',...times('08')});assert.equal(row(added).client_name,'');
 await ok({action:'interviewDelete',id:added});
 assert.equal((await post({action:'interview',applicationId:inApp,kind:'Phone',round:'Bad type',...times('09')})).status,400);
 assert.equal(interviewTypeLabel('NForce One'),'Internal · NForce One');assert.equal(interviewTypeLabel('Client'),'External · Client');
 assert.equal(interviewOrganization({kind:'Client',client_name:''},{client:'Old Client'}),'Old Client');assert.equal(interviewOrganization({kind:'NForce One'},{client:'Acme'}),'NForce One');
 // Every round, not only the latest, has to be completed with a result before a final decision.
 const decide=(applicationId,result)=>post({action:'result',applicationId,result,source:'Contact',version:sqlite.prepare('SELECT version FROM applications WHERE id=?').get(applicationId).version});
 const second=await ok({action:'interview',applicationId:outApp,kind:'Client',round:'L2',...times('12')});
 for(const id of [external,second])await ok({action:'attendance',id,attendance:'Completed'});
 await ok({action:'roundResult',id:second,result:'Pass'});
 let r=await decide(outApp,'Selected');assert.equal(r.status,400);assert.match(r.data.error,/Every interview round/);
 await ok({action:'roundResult',id:external,result:'Pass'});
 const dropped=await ok({action:'interview',applicationId:outApp,kind:'Client',round:'Dropped',...times('14')});await ok({action:'attendance',id:dropped,attendance:'Cancelled'});
 assert.equal((await decide(outApp,'Selected')).status,200);
 // A final decision blocks new and reopened rounds, so it can never sit beside a Pending round.
 r=await post({action:'interview',applicationId:outApp,kind:'Client',round:'Too late',...times('15')});assert.equal(r.status,400);assert.match(r.data.error,/final client decision/i);
 for(const attendance of ['Scheduled','Completed']){r=await post({action:'attendance',id:dropped,attendance});assert.equal(r.status,400);assert.equal(row(dropped).attendance,'Cancelled')}
 // Manual email: any candidate, one request, real recipient and link, protected by the same rules.
 const {dispatchFeedbackRequests}=await import(pathToFileURL(resolve(out,'feedback-delivery.mjs')).href),publicRoute=await import(pathToFileURL(resolve(out,'feedback-route.mjs')).href);
 const send=interviewId=>dispatchFeedbackRequests({interviewId,force:true}),mail=()=>globalThis.__feedbackMail??=[];
 assert.equal((await send(internal)).checked,0);
 await ok({action:'attendance',id:internal,attendance:'Completed'});
 assert.equal((await dispatchFeedbackRequests({interviewId:internal})).checked,0,'automation stays internal-employee only');
 let before=mail().length;assert.equal((await send(internal)).sent,1);assert.equal(mail().length,before+1);
 const sent=mail().at(-1);assert.equal(sent.interviewDate,times('05').start);assert.equal(sent.email,'outside-candidate@example.com');assert.equal(sent.client,'NForce One');
 const token=decodeURIComponent(sent.feedbackUrl.split('/feedback/')[1]);
 const openForm=async()=>{const res=await publicRoute.GET(new Request(`https://talent.test/api/feedback?token=${encodeURIComponent(token)}`));return {status:res.status,data:await res.json()}};
 let form=await openForm();assert.equal(form.status,200);assert.equal(form.data.personName,'Outside Candidate');assert.equal(form.data.client,'NForce One');assert.equal(form.data.title,'Platform role');
 assert.equal(sqlite.prepare('SELECT interview_id FROM feedback_requests WHERE id=?').get(token.split('.')[0]).interview_id,internal);
 sqlite.prepare('UPDATE feedback_requests SET expires_at=? WHERE interview_id=?').run(Date.now()-1,internal);assert.equal((await openForm()).status,400);
 assert.equal((await send(internal)).reminded,1);assert.equal(mail().at(-1).feedbackUrl,sent.feedbackUrl);assert.equal(mail().at(-1).interviewDate,times('05').start);assert.equal((await openForm()).status,200);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM feedback_requests WHERE interview_id=?').get(internal).n,1);
 // The real Brevo sender addresses the candidate and embeds the link; the network call is stubbed.
 const brevo=await import(pathToFileURL(resolve(out,'brevo-real.mjs')).href),realFetch=globalThis.fetch,saved={...globalThis.__testEnv};let posted;
 Object.assign(globalThis.__testEnv,{BREVO_API_KEY:'test-key',FEEDBACK_FROM_ADDRESS:'sender@example.com',FEEDBACK_DELIVERY_ENABLED:'true',PUBLIC_FEEDBACK_URL:'https://talent.test/'});
 globalThis.fetch=async(url,init)=>{posted={url,body:JSON.parse(init.body)};return Response.json({messageId:'m1'})};
 try{const feedbackUrl=brevo.publicFeedbackUrl(token);await brevo.sendFeedbackEmail({...sent,feedbackUrl});assert.deepEqual(posted.body.to,[{email:'outside-candidate@example.com',name:'Outside Candidate'}]);assert.ok(posted.body.htmlContent.includes(`href="https://talent.test/feedback/${token}"`));
  // The initial email and the reminder show the interview time in India, with no zone label. 13:00Z is 6:30 PM; 20:00Z is already the next day.
  for(const reminder of [false,true])for(const [interviewDate,shown] of [['2026-12-29T13:00:00.000Z','29 Dec 2026, 6:30 PM'],['2026-09-30T20:00:00.000Z','1 Oct 2026, 1:30 AM']]){
   await brevo.sendFeedbackEmail({...sent,feedbackUrl,reminder,interviewDate});const html=posted.body.htmlContent;
   assert.ok(html.includes(`>Date:</strong> ${shown}</p>`),shown);assert.ok(!/\bIST\b|\bET\b|India Standard Time/.test(html));
   if(process.env.SHOW_EMAIL_DATE)console.log(reminder?'reminder':'initial ',interviewDate,'->',html.match(/Date:<\/strong> ([^<]*)/)[1],'|',posted.body.subject);
  }}
 finally{globalThis.fetch=realFetch;for(const key of Object.keys(globalThis.__testEnv))if(!(key in saved))delete globalThis.__testEnv[key];Object.assign(globalThis.__testEnv,saved)}
 for(const id of [outsider,employee])await ok({action:'personDelete',id});
 for(const id of [internalRole,clientRole])await ok({action:'requirementDelete',id});
 console.log('PASS interview type and client persist, every round precedes a final decision, and the manual feedback email reaches the candidate with a working link');
}
{
 const {reportSummary}=await import(pathToFileURL(resolve(out,'reports.mjs')).href);
 const at=day=>`2026-10-${day}T10:00:00.000Z`,qa='{}',newEntry='2030-01-01T10:00:00.000Z';
 const interview=(id,application_id,attendance,extra={})=>({id,application_id,attendance,start:at('10'),end:at('10'),created_at:newEntry,round_result:'Pending',employee_feedback:null,...extra});
 const data={people:[],submissions:[{id:'s1',created_at:at('10')}],requirements:[{id:'r1',status:'Open',openings:2,created_at:at('01')},{id:'r2',status:'Closed',openings:5,created_at:at('01')}],
  applications:['Selected','Rejected','On hold','Pending'].map((client_result,n)=>({id:`a${n}`,person_id:n<2?'p1':`p${n}`,requirement_id:'r1',client_result,created_at:at('10')})),
  interviews:[interview('i1','a0','Completed',{employee_feedback:qa,assessment:qa,round_result:'Pass'}),interview('i2','a1','Completed',{employee_feedback:qa}),interview('i3','a2','Completed',{assessment:qa}),interview('i4','a3','Cancelled'),interview('i5','a3','Candidate no-show'),interview('i6','a3','Scheduled',{start:'2026-01-01T10:00:00.000Z'})]};
 const all=reportSummary(data);
 assert.deepEqual([all.completed.length,all.complete.length,all.incomplete.length,all.completeRate],[3,1,2,33]);
 assert.deepEqual([all.decided.length,all.selected.length,all.selectionRate],[3,1,33]);assert.deepEqual(all.decisionCounts.map(x=>x[1]),[1,1,1,0]);
 assert.deepEqual([all.openRequirements.length,all.openPositions,all.pipelinePeople.length,all.held.length],[1,2,3,4]);
 assert.deepEqual([all.health[0].pipeline,all.health[0].available,all.health[0].coverage,all.health[0].interviewCount],[4,3,100,4]);
 const history=reportSummary({...data,interviews:data.interviews.map(i=>({...i,created_at:at('10')}))});
 assert.deepEqual([history.completed.length,history.complete.length,history.incomplete.length,history.completeRate],[3,3,0,100]);
 const recent=reportSummary(data,new Date(at('05')).getTime());assert.equal(recent.interviews.length,5);assert.equal(recent.openRequirements.length,1);
 const none=reportSummary({people:[],requirements:[],applications:[],interviews:[],submissions:[]});assert.deepEqual([none.completeRate,none.selectionRate],[0,0]);
 console.log('PASS report counts and percentages come from the underlying records');
}
globalThis.__testIdentity={userId:'owner',email:'owner@example.com'};
assert.equal((await post({action:'memberUpdate',id:'owner',role:'employee',active:true})).status,400);
assert.equal((await post({action:'member',name:'Duplicate',email:'employee@example.com',role:'recruiter'})).status,400);
assert.equal((await post({action:'memberUpdate',id:employeeId,role:'admin',active:true})).status,400);
assert.equal((await post({action:'memberUpdate',id:'owner',role:'hr',active:false})).status,400);
globalThis.__testIdentity={userId:'admin-auth',email:'admin@example.com'};assert.equal((await post({action:'memberUpdate',id:'owner',role:'admin',active:true})).status,403);
console.log('PASS HR-only account management, two-role policy, legacy blocking and self-lockout protection');
{
 const owner={userId:'owner',email:'owner@example.com',fullName:'Workspace Owner'},hrAdmin={userId:'hradmin-auth',email:'hradmin@example.com',fullName:'HR Admin User'};
 const {ROLE_LABELS,assignableRoles,canAdministerAccounts,canManageAccount,canDeleteAccount}=await import(pathToFileURL(resolve(out,'access-policy.mjs')).href);
 const as=who=>{globalThis.__testIdentity=who},row=id=>sqlite.prepare('SELECT * FROM members WHERE id=?').get(id);
 const create=async(name,email,role)=>post({action:'member',name,email,role});
 const directory=async()=>(await(await GET()).json()).members;
 assert.deepEqual([ROLE_LABELS.hr,ROLE_LABELS.admin],['Super Admin','HR Admin']);
 assert.deepEqual([assignableRoles({role:'hr'}),assignableRoles({role:'admin'}),assignableRoles({role:'employee'})],[['admin','hr'],['admin'],[]]);
 assert.deepEqual(['hr','admin','employee'].map(role=>canAdministerAccounts({role})),[true,true,false]);
 assert.equal(canManageAccount({id:'a',role:'admin'},{id:'b',role:'hr'}),false);assert.equal(canManageAccount({id:'a',role:'admin'},{id:'a',role:'admin'}),false);assert.equal(canDeleteAccount({id:'a',role:'admin'},{id:'b',role:'admin'}),false);
 as(owner);let r=await create('HR Admin User',hrAdmin.email,'admin');assert.equal(r.status,200);const hrAdminId=r.data.id;
 // Super Admin: creates, changes and deletes both roles.
 r=await create('Second Super','second-super@example.com','hr');assert.equal(r.status,200);const secondSuper=r.data.id;
 r=await create('Peer Admin','peer@example.com','admin');assert.equal(r.status,200);const peer=r.data.id;
 assert.equal((await post({action:'memberUpdate',id:peer,role:'hr',active:true})).status,200);assert.equal((await post({action:'memberUpdate',id:peer,role:'admin',active:true})).status,200);
 let seen=await directory();assert.ok(seen.some(x=>x.id==='owner'&&x.password_status));
 console.log('PASS Super Admin manages Super Admin and HR Admin accounts');
 // HR Admin: day-to-day administration of HR Admin accounts.
 as(hrAdmin);seen=await directory();assert.ok(seen.find(x=>x.id==='owner').email);assert.ok(seen.every(x=>x.auth_id===undefined&&!('password_hash' in x)));
 r=await create('New Colleague','colleague@example.com','admin');assert.equal(r.status,200);const colleague=r.data.id;
 assert.equal((await post({action:'memberUpdate',id:colleague,role:'admin',active:false})).status,200);assert.equal(row(colleague).active,0);
 assert.equal((await post({action:'memberUpdate',id:colleague,role:'admin',active:true})).status,200);
 console.log('PASS HR Admin views the directory and creates, disables and re-enables HR Admin accounts');
 // Every privileged request sent straight to the API is refused and changes nothing.
 const snapshot=()=>JSON.stringify(sqlite.prepare('SELECT id,email,role,active FROM members ORDER BY id').all()),before=snapshot();
 const refused=[
  {action:'member',name:'Sneaky Super',email:'sneaky@example.com',role:'hr'},
  {action:'memberUpdate',id:colleague,role:'hr',active:true},
  {action:'memberUpdate',id:hrAdminId,role:'hr',active:true},
  {action:'memberUpdate',id:hrAdminId,role:'admin',active:false},
  {action:'memberUpdate',id:'owner',role:'admin',active:true},
  {action:'memberUpdate',id:'owner',role:'hr',active:false},
  {action:'memberUpdate',id:secondSuper,role:'admin',active:true},
  {action:'memberDelete',id:'owner'},{action:'memberDelete',id:secondSuper},{action:'memberDelete',id:colleague},
 ];
 for(const body of refused){const res=await post(body);assert.equal(res.status,403,JSON.stringify(body));assert.equal(snapshot(),before,JSON.stringify(body))}
 // Extra or invented fields cannot smuggle a higher role in.
 assert.equal((await post({action:'member',name:'Odd Role',email:'odd@example.com',role:'super_admin'})).status,400);
 assert.equal((await post({action:'memberUpdate',id:colleague,role:'admin',active:true,isSuperAdmin:true,actorRole:'hr'})).status,200);assert.equal(row(colleague).role,'admin');assert.equal(row(hrAdminId).role,'admin');
 console.log('PASS HR Admin cannot create, assign, change, disable or delete a Super Admin, elevate itself, or delete accounts');
 as(owner);for(const id of [hrAdminId,colleague,peer,secondSuper])assert.equal((await post({action:'memberDelete',id})).status,200);
}
globalThis.__testIdentity={userId:'owner',email:'owner@example.com'};p=await post({action:'member',name:'Disposable Admin',email:'delete-me@example.com',role:'admin'});const disposableMemberId=p.data.id;assert.equal(sqlite.prepare('SELECT temporary FROM portal_credentials WHERE member_id=?').get(disposableMemberId).temporary,1);assert.equal((await post({action:'memberDelete',id:'owner'})).status,400);assert.equal((await post({action:'memberDelete',id:disposableMemberId})).status,200);assert.equal(sqlite.prepare('SELECT id FROM members WHERE id=?').get(disposableMemberId),undefined);assert.equal(sqlite.prepare('SELECT member_id FROM portal_credentials WHERE member_id=?').get(disposableMemberId),undefined);console.log('PASS HR can permanently delete a non-self portal account and its authentication records');
globalThis.__testIdentity={userId:'admin-auth',email:'admin@example.com'};assert.equal((await post({action:'requirementDelete',id:adminRequirementId})).status,200);assert.equal(sqlite.prepare('SELECT id FROM requirements WHERE id=?').get(adminRequirementId),undefined);assert.equal(sqlite.prepare('SELECT id FROM jd_versions WHERE requirement_id=?').get(adminRequirementId),undefined);assert.equal(sqlite.prepare("SELECT id FROM tasks WHERE related_type='Requirement' AND related_id=?").get(adminRequirementId),undefined);console.log('PASS requirement deletion removes its pipeline, JD versions and connected internal tasks');
assert.equal((await post({action:'interviewDelete',id:interviewId})).status,200);assert.equal(sqlite.prepare('SELECT id FROM interviews WHERE id=?').get(interviewId),undefined);assert.equal((await post({action:'personDelete',id:personId})).status,200);assert.equal(sqlite.prepare('SELECT id FROM people WHERE id=?').get(personId),undefined);assert.equal(sqlite.prepare('SELECT person_id FROM members WHERE id=?').get(employeeId).person_id,null);console.log('PASS interview and talent deletion remove connected records safely');
globalThis.__testIdentity={userId:'unknown',email:'unknown@example.com'};assert.equal((await GET()).status,403);globalThis.__testIdentity=null;assert.equal((await GET()).status,401);console.log('PASS unknown and anonymous identities are denied');
sqlite.close();console.log('All workflow checks passed against SQLite using the actual API handlers.');
