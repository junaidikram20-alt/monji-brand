type Environment=Record<string,string|undefined>;
export function authConfiguration(env:Environment=process.env) {
  const required=['DATABASE_URL','BETTER_AUTH_SECRET','BETTER_AUTH_URL'] as const;
  const missing=required.filter(key=>!env[key]?.trim()),invalid:string[]=[];
  if(env.DATABASE_URL){try{const url=new URL(env.DATABASE_URL);if(!['postgres:','postgresql:'].includes(url.protocol)||!url.hostname||url.pathname.length<2)invalid.push('DATABASE_URL');}catch{invalid.push('DATABASE_URL');}}
  if(env.BETTER_AUTH_SECRET&&env.BETTER_AUTH_SECRET.length<32)invalid.push('BETTER_AUTH_SECRET');
  function origin(value:string){const url=new URL(value);if(url.pathname!=='/'||url.search||url.hash||url.username||url.password||(url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname))))throw new Error('INVALID_CONFIGURATION');return url.origin;}
  if(env.BETTER_AUTH_URL){try{const base=origin(env.BETTER_AUTH_URL);if(env.ADMIN_SITE_ORIGIN&&base!==origin(env.ADMIN_SITE_ORIGIN))invalid.push('BETTER_AUTH_URL');}catch{invalid.push('BETTER_AUTH_URL');}}
  if(Boolean(env.PUBLIC_SITE_ORIGIN)!==Boolean(env.ADMIN_SITE_ORIGIN))invalid.push('PUBLIC_SITE_ORIGIN / ADMIN_SITE_ORIGIN');
  if(env.PUBLIC_SITE_ORIGIN&&env.ADMIN_SITE_ORIGIN){try{if(origin(env.PUBLIC_SITE_ORIGIN)===origin(env.ADMIN_SITE_ORIGIN))throw new Error();}catch{invalid.push('PUBLIC_SITE_ORIGIN / ADMIN_SITE_ORIGIN');}}
  if(env.ADMIN_REQUIRE_MFA&&!['true','false'].includes(env.ADMIN_REQUIRE_MFA))invalid.push('ADMIN_REQUIRE_MFA');
  if(env.ADMIN_ACCESS_ENABLED&&!['true','false'].includes(env.ADMIN_ACCESS_ENABLED))invalid.push('ADMIN_ACCESS_ENABLED');
  if(env.ADMIN_ACCESS_ENABLED==='true'&&(!env.ADMIN_ACCESS_ISSUER||!env.ADMIN_ACCESS_AUDIENCE||!env.ADMIN_ACCESS_OWNER_EMAIL))invalid.push('ADMIN_ACCESS_CONFIGURATION');
  return {ok:missing.length===0&&invalid.length===0,missing,invalid};
}
