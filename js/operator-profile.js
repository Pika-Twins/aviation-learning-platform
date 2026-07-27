import {readJsonSafely,writeJsonSafely} from './resilient-storage.js';

const text=value=>String(value??'').trim();
export const OPERATOR_PROFILE_KEY='alp-operator-profile-v1';
export const DEFAULT_OPERATOR_PROFILE=Object.freeze({name:'browser-user',role:'operator',team:'ALP'});

export function normalizeOperatorProfile(input={}){
  return {
    name:text(input.name)||DEFAULT_OPERATOR_PROFILE.name,
    role:text(input.role)||DEFAULT_OPERATOR_PROFILE.role,
    team:text(input.team)||DEFAULT_OPERATOR_PROFILE.team
  };
}

export function readOperatorProfile(storage=localStorage){
  const result=readJsonSafely(storage,OPERATOR_PROFILE_KEY,DEFAULT_OPERATOR_PROFILE,{validate:value=>Boolean(value&&typeof value==='object'&&!Array.isArray(value))});
  return normalizeOperatorProfile(result.value);
}

export function writeOperatorProfile(profile,storage=localStorage){
  const normalized=normalizeOperatorProfile(profile);
  const result=writeJsonSafely(storage,OPERATOR_PROFILE_KEY,normalized);
  if(!result.ok)throw result.error;
  return normalized;
}

export function operatorLabel(profile={}){
  const value=normalizeOperatorProfile(profile);
  return value.team?`${value.name} · ${value.role} · ${value.team}`:`${value.name} · ${value.role}`;
}
