// Only the isolated account-security server may redirect synthetic mail locally.
if(process.env.MONJI_TEST_DATABASE!=='1'||!process.env.DATABASE_URL?.includes('/monji_tests')||!process.env.MONJI_TEST_EMAIL_ENDPOINT?.startsWith('http://127.0.0.1:'))throw Error('Isolated email fixture required');
const original=globalThis.fetch;
globalThis.fetch=(input,options)=>{
  const url=typeof input==='string'?input:input instanceof URL?input.href:input.url;
  return original(url==='https://api.resend.com/emails'?process.env.MONJI_TEST_EMAIL_ENDPOINT:input,options);
};
