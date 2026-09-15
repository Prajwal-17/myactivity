import assert from 'node:assert/strict';
import {login,base} from './auth.mjs';
const cookie=await login(),id=crypto.randomUUID(),sub=crypto.randomUUID();
const json={'Content-Type':'application/json',Cookie:cookie};
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64');
const url=base+'/api/tasks/'+id;
try{
 for(const endpoint of ['/sign-in/email','/sign-up/email']) { const response=await fetch(base+'/api/auth'+endpoint,{method:'POST',headers:json,body:'{}'}); assert.equal(response.status,404); await response.text(); }
 const created=await fetch(base+'/api/tasks',{method:'POST',headers:json,body:JSON.stringify({id,week:'2035-01-01',title:'Image test'})}); assert.equal(created.status,201,await created.text());
 assert.equal((await fetch(url+'/images')).status,401);
 assert.equal((await fetch(url+'/images',{method:'POST',headers:{'Content-Type':'image/png'},body:png})).status,401);
 assert.equal((await fetch(url+'/images',{method:'POST',headers:{'Content-Type':'image/png',Cookie:cookie},body:Buffer.from('not an image')})).status,415);
 assert.equal((await fetch(url+'/images',{method:'POST',headers:{'Content-Type':'image/png',Cookie:cookie},body:Buffer.alloc(5*1024*1024+1)})).status,413);
 const imageId=crypto.randomUUID();
 const uploaded=await fetch(url+'/images?name=sample.png&id='+imageId,{method:'POST',headers:{'Content-Type':'image/png',Cookie:cookie},body:png});assert.equal(uploaded.status,201);const {image}=await uploaded.json();
 const replay=await fetch(url+'/images?name=sample.png&id='+imageId,{method:'POST',headers:{'Content-Type':'image/png',Cookie:cookie},body:png});assert.equal(replay.status,200);assert.equal((await replay.json()).image.id,image.id);
 assert.equal((await(await fetch(url+'/images',{headers:{Cookie:cookie}})).json()).images.length,1);
 assert.equal((await fetch(url+'/images/'+image.id)).status,401);
 const downloaded=await fetch(url+'/images/'+image.id,{headers:{Cookie:cookie}});assert.equal(downloaded.status,200);assert.equal(downloaded.headers.get('content-type'),'image/png');assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()),png);
 assert.equal((await fetch(base+'/api/tasks/'+sub+'/images/'+image.id,{headers:{Cookie:cookie}})).status,404);
 assert.equal((await fetch(url+'/images/'+image.id,{method:'DELETE',headers:{Cookie:cookie}})).status,200);
 assert.equal((await fetch(url+'/images/'+image.id,{headers:{Cookie:cookie}})).status,404);
 const second=await fetch(url+'/images',{method:'POST',headers:{'Content-Type':'image/png',Cookie:cookie},body:png});assert.equal(second.status,201);
 assert.equal((await fetch(url+'?revision=0',{method:'DELETE',headers:{Cookie:cookie}})).status,200);
 assert.deepEqual((await(await fetch(url+'/images',{headers:{Cookie:cookie}})).json()).images,[]);
 console.log('PASS: image roundtrip, private reads/writes, task scoping, type/size validation, deletion, task cleanup, and disabled password endpoints.');
}finally{await fetch(url+'?revision=0',{method:'DELETE',headers:{Cookie:cookie}});}
