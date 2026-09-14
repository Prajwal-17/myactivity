export const base = process.env.WEEKNOTE_TEST_URL || 'http://localhost:3000';
export async function login() {
 const credentials = {email:'owner@weeknote.test',password:'Local-QA-weeknote-2026!'};
 const send = path => fetch(base + '/api/auth/' + path, {method:'POST',headers:{'Content-Type':'application/json',Origin:base},body:JSON.stringify({...credentials,name:'Owner'})});
 let r = await send('sign-in/email');
 if (!r.ok) r = await send('sign-up/email');
 if (!r.ok) throw new Error('Local test auth failed: '+r.status+' '+await r.text());
 return r.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
}
