// Local integration fixture: seed a signed session without calling Google or exposing a login bypass.
import {readFile,writeFile,mkdir,unlink} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHmac,randomUUID} from 'node:crypto';
export const base=process.env.WEEKNOTE_TEST_URL||'http://localhost:3000';
export async function login(){
 if(!['localhost','127.0.0.1'].includes(new URL(base).hostname))throw new Error('Fixtures only run against localhost.');
 const vars=await readFile(new URL('../.dev.vars',import.meta.url),'utf8');
 const secret=vars.match(/^BETTER_AUTH_SECRET=(.+)$/m)?.[1]?.trim().replace(/^['"]|['"]$/g,'');
 const email=vars.match(/^OWNER_EMAIL=(.+)$/m)?.[1]?.trim();
 if(email!=='owner@weeknote.test'||!secret)throw new Error('Use the documented local test owner and secret.');
 const token=randomUUID(),now=Date.now(),id=randomUUID();
 await mkdir(new URL('../.wrangler/tests/',import.meta.url),{recursive:true});
 const file=new URL('../.wrangler/tests/session-'+id+'.sql',import.meta.url);
 await writeFile(file,`INSERT OR IGNORE INTO user(id,name,email,email_verified,created_at,updated_at) VALUES('test-owner','Owner','owner@weeknote.test',1,${now},${now});\nUPDATE user SET email_verified=1 WHERE email='owner@weeknote.test';\nINSERT INTO session(id,token,user_id,expires_at,created_at,updated_at) VALUES('${id}','${token}',(SELECT id FROM user WHERE email='owner@weeknote.test'),${now+3600000},${now},${now});`);
 execFileSync('pnpm',['exec','wrangler','d1','execute','DB','--local','--config','wrangler.jsonc','--file',file.pathname],{cwd:new URL('..',import.meta.url),stdio:'pipe'});
 await unlink(file);
 return 'better-auth.session_token='+encodeURIComponent(token+'.'+createHmac('sha256',secret).update(token).digest('base64'));
}
