// An official client decision (application level) needs every round completed with a finalized result.
// Cancelled and no-show interviews are not rounds. With no rounds at all, a candidate can still be rejected
// or withdrawn, but not selected or put on hold. Round result and client decision are otherwise independent.
export const CLIENT_DECISION_BLOCKED='Every interview round must be completed with a round result (Pass, Fail or Hold) before recording an official client decision.';
export const NO_INTERVIEW_BLOCKED='Selected and On hold need a completed interview with a round result (Pass, Fail or Hold). Without an interview, only Rejected or Withdrawn can be recorded.';
// Once an official decision exists, the round result behind it cannot go back to Pending.
export const ROUND_RESET_BLOCKED='Round Result cannot be changed to Pending after an official client decision has been recorded.';
// Deleting a round must not leave a recorded decision that could not be recorded without it.
export const DECISION_DELETE_BLOCKED='This interview cannot be deleted because the recorded client decision depends on it. Set the decision back to Pending first.';
// A final decision closes the process: no new or reopened rounds until it is set back to Pending.
export const FINAL_DECISION_CLOSED='A final client decision is recorded for this application. Set the decision back to Pending before adding or reopening a round.';
export const hasFinalDecision=(result?:string)=>['Selected','Rejected','Withdrawn'].includes(result||'');
export const hasOfficialDecision=(result?:string)=>['Selected','Rejected','On hold','Withdrawn'].includes(result||'');
type Round={attendance?:string;round_result?:string};
// Returns why `decision` cannot be recorded, or '' when it can.
export function clientDecisionBlock(interviews:Round[],decision:string){
 if(!hasOfficialDecision(decision))return '';
 const rounds=interviews.filter(i=>i.attendance!=='Cancelled'&&i.attendance!=='Candidate no-show');
 if(!rounds.length)return decision==='Rejected'||decision==='Withdrawn'?'':NO_INTERVIEW_BLOCKED;
 return rounds.every(i=>i.attendance==='Completed'&&['Pass','Fail','Hold'].includes(i.round_result||''))?'':CLIENT_DECISION_BLOCKED;
}
