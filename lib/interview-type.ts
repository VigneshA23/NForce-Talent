// Interview type is separate from requirement type and candidate type.
// 'NForce One' = internal interview (hiring for NForce One). 'Client' = external interview (for a client).
// 'Internal demo' = earlier practice sessions, still readable and editable.
export const INTERVIEW_TYPES=['NForce One','Client','Internal demo'] as const;
export const interviewTypeLabel=(kind?:string)=>kind==='NForce One'?'Internal · NForce One':kind==='Client'?'External · Client':'Internal demo';
export const interviewOrganization=(i?:{kind?:string;client_name?:string},r?:{client?:string})=>i?.kind==='NForce One'?'NForce One':(i?.kind==='Client'&&i.client_name)||r?.client||'';
export const interviewOrganizationSql="CASE WHEN i.kind='NForce One' THEN 'NForce One' WHEN i.kind='Client' AND i.client_name<>'' THEN i.client_name ELSE r.client END";
