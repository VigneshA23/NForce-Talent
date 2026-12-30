import {z} from 'zod';
import {REQUIREMENT_TYPES} from './requirement-type';

export const requirementFields={
 requirementType:z.enum(REQUIREMENT_TYPES,{errorMap:()=>({message:'Choose a requirement type: Internal or External / Client.'})}),
 client:z.string().trim().max(250).default(''),
};
// External requirements need a client. An internal role may leave it blank and is then filed under NForce One.
export function requirementClient(v:{requirementType:(typeof REQUIREMENT_TYPES)[number];client:string}){
 if(v.client)return v.client;
 if(v.requirementType==='Internal')return 'NForce One';
 throw new Error('Enter the client or hiring organization for an External / Client requirement.');
}
