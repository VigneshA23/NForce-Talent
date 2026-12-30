// Requirement type is independent of the candidate's Internal/External type and of the interview kind.
export const REQUIREMENT_TYPES=['Internal','External'] as const;
export const requirementTypeLabel=(r?:{requirement_type?:string})=>r?.requirement_type==='Internal'?'Internal':'External / Client';
