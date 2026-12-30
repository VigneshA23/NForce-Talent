// Who may administer which portal account. The API enforces these rules; the screens use the same ones to hide actions.
// Stored roles: 'hr' is shown as Super Admin, 'admin' as HR Admin.
type Account={id?:string;role?:string};
export const ROLE_LABELS:Record<string,string>={hr:'Super Admin',admin:'HR Admin'};
export const isSuperAdmin=(actor?:Account|null)=>actor?.role==='hr';
export const canAdministerAccounts=(actor?:Account|null)=>actor?.role==='hr'||actor?.role==='admin';
export const assignableRoles=(actor?:Account|null):string[]=>actor?.role==='hr'?['admin','hr']:actor?.role==='admin'?['admin']:[];
// Change access, or send temporary access. An HR Admin may act only on other HR Admin accounts.
export const canManageAccount=(actor?:Account|null,target?:Account|null)=>isSuperAdmin(actor)||actor?.role==='admin'&&target?.role==='admin'&&target.id!==actor.id;
export const canDeleteAccount=(actor?:Account|null,target?:Account|null)=>isSuperAdmin(actor)&&target?.id!==actor?.id;
