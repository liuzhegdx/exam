import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,scrypt,timingSafeEqual,createHash} from 'node:crypto'
import {promisify} from 'node:util'
import {mkdirSync,readFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
const dir=process.env.ZHIYU_DIR||join(homedir(),'.zhiyu-study')
process.umask(0o077)
mkdirSync(dir,{recursive:true})
const db=new DatabaseSync(join(dir,'study.sqlite'))
db.exec(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT UNIQUE,salt TEXT,pw BLOB);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER,expires INTEGER);
CREATE TABLE IF NOT EXISTS progress(uid INTEGER,course TEXT,rev INTEGER,payload TEXT,PRIMARY KEY(uid,course));`)
const hash=(p,s)=>promisify(scrypt)(p,s,64,{N:131072,r:8,p:1,maxmem:192*1024*1024})
const port=Number(process.env.PORT||8787),origin='http://127.0.0.1:'+port
let attempts=[]
createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('X-Content-Type-Options','nosniff')
 function send(status,data={}){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
 try{
 if(req.headers.host!==new URL(origin).host)return send(403)
 const path=new URL(req.url,origin).pathname
 if((path==='/'||path==='/index.html')&&req.method==='GET'){
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8').replace('data-accounts="off"','data-accounts="on"')
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(html)
 }
 const digest=t=>createHash('sha256').update(t).digest('hex')
 const token=digest(req.headers.cookie?.match(/(?:^|; *)zy_session=([a-f0-9]{64})/)?.[1]||'')
 const user=db.prepare('SELECT id,name FROM users JOIN sessions ON users.id=sessions.uid WHERE token=? AND expires>?').get(token,Date.now())
 if(path==='/api/me'&&req.method==='GET'){
  const records={}
  if(user)for(const row of db.prepare('SELECT * FROM progress WHERE uid=?').all(user.id))records[row.course]={rev:row.rev,data:JSON.parse(row.payload)}
  return send(200,{user,records})
 }
 if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return send(403)
 let size=0,parts=[]
 for await(const part of req){size+=part.length;if(size>1000000)return send(413);parts.push(part)}
 const {name,password,course,rev,data,uid}=JSON.parse(Buffer.concat(parts).toString())
 function cookie(id,age){res.setHeader('Set-Cookie','zy_session='+id+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+age)}
 if(path==='/api/logout'){db.prepare('DELETE FROM sessions WHERE token=?').run(token);cookie('',0);return send(200)}
 if(path==='/api/login'||path==='/api/register'){
  attempts=attempts.filter(t=>Date.now()-t<60000)
  if(attempts.length>=10)return send(429)
  attempts.push(Date.now())
  if(typeof name!=='string'||!/^([\p{L}\p{N}_-]){2,24}$/u.test(name)||typeof password!=='string'||password.length<12||password.length>128)return send(400)
  const account=db.prepare('SELECT * FROM users WHERE name=?').get(name)
  const salt=account?.salt||randomBytes(16).toString('hex')
  const pw=await hash(password,salt)
  let id
  if(path==='/api/register'){
   const result=db.prepare('INSERT OR IGNORE INTO users(name,salt,pw) VALUES(?,?,?)').run(name,salt,pw)
   if(!result.changes)return send(409)
   id=result.lastInsertRowid
  }else{
   if(!account||!timingSafeEqual(account.pw,pw))return send(401)
   id=account.id
  }
  const key=randomBytes(32).toString('hex')
  db.prepare('DELETE FROM sessions WHERE token=? OR expires<=?').run(token,Date.now())
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(key),id,Date.now()+604800000)
  cookie(key,604800);return send(200)
 }
 if(!user||uid!==user.id)return send(401)
 if(path!=='/api/save'||!['zhiyu-ai-v1','xsx_exam_system_v1'].includes(course)||!data?.records)return send(400)
 const old=db.prepare('SELECT rev FROM progress WHERE uid=? AND course=?').get(uid,course)
 if((old?.rev||0)!==rev)return send(409)
 db.prepare('INSERT OR REPLACE INTO progress VALUES(?,?,?,?)').run(uid,course,rev+1,JSON.stringify(data))
 return send(200,{rev:rev+1})
 }catch{send(400)}
}).listen(port,'127.0.0.1',()=>console.log(origin))
