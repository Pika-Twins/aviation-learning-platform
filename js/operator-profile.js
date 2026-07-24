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
  try{return normalizeOperatorProfile(JSON.parse(storage.getItem(OPERATOR_PROFILE_KEY)||'{}'));}
  catch{return {...DEFAULT_OPERATOR_PROFILE};}
}

export function writeOperatorProfile(profile,storage=localStorage){
  const normalized=normalizeOperatorProfile(profile);
  storage.setItem(OPERATOR_PROFILE_KEY,JSON.stringify(normalized));
  return normalized;
}

export function operatorLabel(profile={}){
  const value=normalizeOperatorProfile(profile);
  return value.team?`${value.name} · ${value.role} · ${value.team}`:`${value.name} · ${value.role}`;
}
