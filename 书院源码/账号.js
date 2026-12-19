const studyAccount=(()=>{
 const enabled=document.documentElement.dataset.accounts==='on'
 let me=null,records={},pending=Promise.resolve(),failure='',saving=0
 const keys=['zhiyu-ai-v1','xsx_exam_system_v1']
 async function post(action,body={}){
  const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),keepalive:action==='save'})
  if(!res.ok)throw Error(({401:'用户名或密码不正确',409:'该用户名已被使用',429:'操作频繁，请稍后再试'})[res.status]||'请检查输入或服务状态')
  return res.json()
 }
 const state=()=>{
  const text=document.querySelector('#syncState')
  if(text)text.textContent=failure|| (saving?'保存中…':'已连接本机数据库')
 }
 function read(key){
  if(!me||!keys.includes(key))return localStorage.getItem(key)
  return JSON.stringify(records[key]?.data||null)
 }
 function save(course,raw){
  if(!me)return localStorage.setItem(course,raw)
  const entry=records[course]??={rev:0}
  if(JSON.stringify(entry.data)===raw)return
  entry.data=JSON.parse(raw)
  saving++;state()
  pending=pending.then(async()=>{
   if(failure)return
   const response=await post('save',{uid:me.id,course,rev:entry.rev,data:JSON.parse(raw)})
   entry.rev=response.rev
  }).catch(()=>{failure='保存失败，请检查服务、登录状态或其他标签页。刷新会丢失未保存内容。'}).finally(()=>{saving--;state()})
 }
 async function start(){
  if(enabled){
   try{const response=await fetch('/api/me',{cache:'no-store'});if(!response.ok)throw Error();const info=await response.json();me=info.user;records=info.records}
   catch{document.body.textContent='暂时无法读取账号记录，请检查本机服务后刷新。';return false}
  }
  window.addEventListener('hashchange',async()=>{await pending;if(!failure||confirm(failure+' 仍要离开吗？'))location.reload()})
  window.addEventListener('beforeunload',event=>{if(saving||failure){event.preventDefault();event.returnValue=''}})
  return true
 }
 function panel(){
  const link=document.querySelector('#accountLink')
  link.textContent=me?me.name:'登录'
  link.href='#login'
  if(me)document.querySelector('footer span').textContent='记录保存在本机数据库 · '+me.name
  if(location.hash!=='#login')return false
  document.title='学习账号 · 知屿书院'
  document.querySelector('main').innerHTML=`<section class="account"><div class="ink"></div><div class="loginbox">
  <div class="kicker">知屿书院</div><h1>${me?'我的账号':'登录书院'}</h1>
  <p id="accountHint"></p>
  <form id="auth" hidden><label>用户名<input name="username" autocomplete="username" required minlength="2" maxlength="24" placeholder="2–24 位中英文、数字、下划线或短横线"></label>
  <label>密码<input name="password" type="password" required minlength="12" maxlength="128" placeholder="至少 12 个字符" autocomplete="current-password"></label>
  <button class="enter" type="submit">登录</button><button type="button" class="continue" id="switch">注册新账号</button></form>
  <div id="accountActions"></div><p role="status" id="accountError"></p>
  <a href="#home">← 返回书院</a></div></section>`
  const hint=document.querySelector('#accountHint'),actions=document.querySelector('#accountActions'),error=document.querySelector('#accountError')
  if(!enabled){
   hint.textContent='当前静态版支持访客练习，记录保存在此浏览器。账号登录需要启动本机账号服务。'
   if(location.protocol==='file:')actions.innerHTML='<a class="enter" href="http://127.0.0.1:8787/#login">打开本机登录页</a>'
   return true
  }
  if(me){
   hint.textContent=me.name+' · 学习记录保存在这台电脑的数据库中。'
   actions.innerHTML='<button class="enter" id="logout">退出登录</button>'
   document.querySelector('#logout').onclick=async()=>{try{await post('logout');location.hash='home'}catch{error.textContent='退出失败，请检查服务'}}
   return true
  }
  const form=document.querySelector('#auth'),toggle=document.querySelector('#switch'),submit=form.querySelector('button')
  let register=false
  hint.textContent='登录后可在这台电脑恢复学习记录。访客记录独立保存。'
  form.hidden=false
  toggle.onclick=()=>{
   register=!register;error.textContent=''
   submit.textContent=register?'注册并登录':'登录'
   document.querySelector('h1').textContent=register?'注册账号':'登录书院'
   toggle.textContent=register?'已有账号，去登录':'注册新账号'
   form.password.autocomplete=register?'new-password':'current-password'
  }
  form.onsubmit=async e=>{
   e.preventDefault();error.textContent='';submit.disabled=toggle.disabled=true
   try{await post(register?'register':'login',{name:form.username.value.trim(),password:form.password.value});location.hash='home'}
   catch(err){error.textContent=err.message;submit.disabled=toggle.disabled=false}
  }
  return true
 }
 function status(){
  if(!me)return
  const tag=document.createElement('div')
  tag.id='syncState';tag.style.cssText='font-size:13px;text-align:center;padding:4px;background:var(--card,var(--bg-card));color:inherit'
  tag.setAttribute('role','status')
  document.querySelector('header').after(tag);state()
 }
 return {start,panel,read,save,status}
})()
