;(()=>{
 const cfg=window.dayCloud
 if(!cfg?.url)return
 const ui=id=>document.getElementById(id)
 const note=s=>ui('notice').textContent=s
 let user=null,token='',epoch=0,proposal=null
 function reset(){
  epoch++;proposal=null;ui('diff').replaceChildren();ui('commit').hidden=true
  if(user)note('请对比当前日期，确认后才会同步。')
 }
 window.resetComparison=reset
 function session(){
  reset()
  ui('badge').textContent=user?'已登录':'未登录'
  ui('auth').hidden=!!user;ui('actions').hidden=!user
  if(!user)note('仅限已有账号。登录后按日期核对。离线修改会留在本机。')
 }
 const store='seu.pages.tab'
 const pendingKey='seu.pages.pending'
 const saved='seu.pages.remember',cool='seu.pages.cool'
 let channel,expiry,until=0,persistent=false,busy=false
 function cooldown(){
  const sec=Math.ceil((Number(localStorage.getItem(cool)||0)-Date.now())/1000)
  ui('sendCode').disabled=busy||sec>0
  ui('sendCode').textContent=sec>0?'稍后重发 · '+Math.ceil(sec/60)+' 分钟':'发送登录链接'
 }
 function waitMail(seconds){
  localStorage.setItem(cool,String(Date.now()+seconds*1000));cooldown()
 }
 function clearTab(){
  clearTimeout(expiry);sessionStorage.removeItem(store);user=null;token='';until=0;persistent=false;session()
 }
 function enter(data){
  if(!data?.uid||!data.access||data.uid!==localStorage.getItem('seu.pages.owner'))return
  const keep=!!data.refresh
  if(!keep&&!(data.until>Date.now()))return
  const first=!user
  user=data.uid;token=data.access;until=data.until;persistent=keep
  if(keep)sessionStorage.removeItem(store)
  else sessionStorage.setItem(store,JSON.stringify(data))
  clearTimeout(expiry)
  if(!keep)expiry=setTimeout(clearTab,until-Date.now())
  if(first){session();note(keep?'已记住登录，可对比当天计划。':'当前标签页已登录。')}
  ui('badge').textContent=until<=Date.now()?'待续期':keep?'已登录 · 已记住':'已登录'
 }
 async function renew(force=false){
  if(!persistent)return
  const update=async()=>{
   const data=JSON.parse(localStorage.getItem(saved))
   if(!data||data.uid!==user){clearTab();throw Error('401')}
   if(data.until>Date.now()+60000&&(!force||data.access!==token)){enter(data);return}
   const stamp=localStorage.getItem('seu.pages.logout')
   try{
    const r=await api('/auth/v1/token?grant_type=refresh_token',{refresh_token:data.refresh})
    if(stamp!==localStorage.getItem('seu.pages.logout')||!persistent||localStorage.getItem(saved)!==JSON.stringify(data))throw Error('changed')
    if(r?.user?.id!==data.uid||!r.access_token||!r.refresh_token)throw Error('invalid')
    const next={uid:data.uid,access:r.access_token,refresh:r.refresh_token,until:Date.now()+Number(r.expires_in||3600)*1000}
    localStorage.setItem(saved,JSON.stringify(next));enter(next)
   }catch(e){
    if(['refresh_token_not_found','refresh_token_already_used','session_not_found','session_expired','user_not_found'].includes(e.reason)&&localStorage.getItem(saved)===JSON.stringify(data)){
     localStorage.removeItem(saved);clearTab();throw Error('401')
    }
    throw e
   }
  }
  if(navigator.locks)return navigator.locks.request(saved,update)
  return update()
 }
 function wake(){
  if(persistent&&!busy&&until<Date.now()+60000&&document.visibilityState!=='hidden')
   renew().catch(()=>{if(user){ui('badge').textContent='待续期';note('暂时无法续期，联网后点对比重试，无需重发邮件。')}else note('登录已失效，请重新登录。')})
 }
 document.addEventListener('visibilitychange',wake)
 window.addEventListener('pageshow',wake)
 window.addEventListener('online',wake)
 setInterval(wake,60000)
 setInterval(cooldown,1000)
 function listen(v){
  channel?.close()
  if(!window.BroadcastChannel)return
  channel=new BroadcastChannel('seu.daily.'+v)
  channel.onmessage=e=>{if(!user)enter(e.data);channel.close()}
 }
 session()
 try{
  cooldown();enter(JSON.parse(localStorage.getItem(saved)||sessionStorage.getItem(store)))
  const waiting=JSON.parse(localStorage.getItem(pendingKey))
  if(!user&&waiting?.expires>Date.now())listen(waiting.verifier)
 }catch{}
 async function api(path,body){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000)
  try{
   const headers={apikey:cfg.public,'Content-Type':'application/json'}
   if(token&&!path.startsWith('/auth/v1/token'))headers.Authorization='Bearer '+token
   const r=await fetch(cfg.url+path,{headers,method:body?'POST':'GET',body:body&&JSON.stringify(body),cache:'no-store',credentials:'omit',redirect:'error',signal:ctrl.signal})
   if(!r.ok){
    const info=await r.json().catch(()=>({}))
    const error=Error(String(r.status))
    const reason=info?.error_code||info?.code
    error.retry=Number(r.headers.get('Retry-After'))
    error.reason=/^[a-z_]{3,55}$/.test(reason||'')?reason:''
    throw error
   }
   if(path.startsWith('/auth/v1/recover?')||path.startsWith('/auth/v1/otp?'))return null
   return r.status===201||r.status===204?null:r.json()
  }finally{clearTimeout(timer)}
 }
 function bind(id,handler){
  ui(id).onclick=async()=>{
   if(busy)return
   busy=true
   const ticket=epoch
   for(const b of ui('cloud').querySelectorAll('button'))b.disabled=true
   try{
    if(['compare','commit'].includes(id)){
     await renew()
     if(epoch!==ticket||!user)return
    }
    await handler(ticket)
   }
   catch(e){
    if(ticket!==epoch)return
    reset()
    if(id==='sendCode'||id==='checkAuth'){
     const reason=e.reason||''
     const status=/^[0-9]{3}$/.test(e.message)?e.message:''
     if(id==='sendCode'&&(status==='429'||reason==='over_email_send_rate_limit'))waitMail(e.retry>0?e.retry:reason==='over_email_send_rate_limit'?3600:60)
     const tips={
      email_address_not_authorized:'邮件服务限制了该收件地址，需检查项目发信配置。',
      email_address_invalid:'请核对邮箱拼写。',
      otp_disabled:'项目未开启邮件登录。',
      signup_disabled:'请使用已创建工作台账号的邮箱。',
      over_email_send_rate_limit:'发信额度暂时用尽，请稍后再试。',
      validation_failed:'登录请求未通过校验，请核对邮箱。'
     }
     const hint=tips[reason]||(status==='429'?'请求过于频繁，请稍后再试。':status?'登录服务拒绝了请求。':e.name==='AbortError'?'连接超时，先检查收件箱。':e.name==='TypeError'?'未收到登录服务响应，请检测连接。':'浏览器无法完成操作，请检查网站存储权限。')
     note(hint+'（'+[status,reason].filter(Boolean).join(' / ').concat(status?'':e.name)+'）')
     return
    }
    if(e.message==='401'&&persistent){
     try{await renew(true);note('已续期，请重新对比。')}catch{note(user?'续期未完成，稍后再试。':'请重新登录。')}
     return
    }
    if(e.message==='401'){clearTab()}
    note(e.message==='409'?'另一台设备已更新，请重新对比。':e.message==='owner'?'本机已关联另一个账号，请使用原账号。':e.message==='401'?'登录失效，请重新登录。':e.message==='429'?'请求过于频繁，请稍后再试。':id==='sendCode'?'发送失败，请检查网络或邮件服务。':id==='login'?'请核对邮箱、验证码和网络。':'未能确认同步结果。请检查网络并重新对比，本机修改仍保留。')
   }finally{for(const b of ui('cloud').querySelectorAll('button'))b.disabled=false;busy=false;cooldown()}
  }
 }
 bind('checkAuth',async()=>{
  note('正在检测，不会发邮件…')
  const settings=await api('/auth/v1/settings')
  note(settings?.external?.email===true?'登录服务可达，邮箱登录已启用。收信仍需单独验证。':'服务可达，未确认邮箱登录已启用。')
 })
 bind('recover',async()=>{
  const email=ui('email').value.trim()
  if(!email||!ui('email').checkValidity())return note('请先输入注册邮箱。')
  if(Number(localStorage.getItem(cool))>Date.now())return note('请稍后再试，或查看刚收到的邮件。')
  try{
   await api('/auth/v1/recover?redirect_to='+encodeURIComponent(new URL('./',location.href).href),{email})
   waitMail(60);ui('resetHelp').open=true;note('请查收重置邮件，点重置按钮或在下方验证。')
  }catch(e){note(e.message==='429'?'发信受限，请稍后再试。':'发送未确认，请先查收邮件并检查网络。')}
 })
 const pwd=ui('password')
 pwd.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)ui('passwordLogin').click()}
 window.addEventListener('pagehide',()=>{pwd.value=''})
 bind('passwordLogin',async ticket=>{
  const email=ui('email').value.trim().toLowerCase(),keep=ui('remember').checked
  if(!email||!ui('email').checkValidity()||!pwd.value){note('请输入已注册邮箱和东南日课密码。');return}
  note('正在登录…')
  try{
   const data=await api('/auth/v1/token?grant_type=password',{email,password:pwd.value})
   if(ticket!==epoch||user)return
   if(data?.user?.email?.toLowerCase()!==email)throw Error('changed')
   complete(data,{keep,passwordLogin:true})
   sessionStorage.removeItem(returnKey);sessionStorage.removeItem(lastKey);code=null;retry.hidden=true
  }catch(e){
   if(ticket!==epoch)return
   note(e.message==='owner'?'本机已关联另一个账号。':e.message==='429'?'尝试过多，请稍后再试。':e.reason==='email_not_confirmed'?'邮箱尚未确认。':e.reason==='invalid_credentials'||e.message==='400'?'邮箱或密码不正确，或尚未设置密码。':e.name==='TypeError'||e.name==='AbortError'?'连接失败，请检测网络。':'登录未完成，请检查浏览器存储和账号状态。')
  }finally{pwd.value=''}
 })
 bind('sendCode',async ticket=>{
  const email=ui('email').value.trim()
  if(!email||!ui('email').checkValidity()){note('请填写有效邮箱。');return}
  const verifier=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))
  const challenge=btoa(String.fromCharCode(...new Uint8Array(digest))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
  const redirect=new URL('./',location.href).href
  localStorage.setItem('seu.pages.check','1');localStorage.removeItem('seu.pages.check')
  note('正在请求登录邮件…')
  await api('/auth/v1/otp?redirect_to='+encodeURIComponent(redirect),{email,create_user:false,code_challenge:challenge,code_challenge_method:'s256'})
  localStorage.setItem('seu.pages.pending',JSON.stringify({verifier,email:email.toLowerCase(),keep:ui('remember').checked,expires:Date.now()+3600000}))
  sessionStorage.removeItem(returnKey);code=null;retry.hidden=true;waitMail(60);listen(verifier)
  ui('directBox').hidden=false;erase();sessionStorage.removeItem(lastKey)
  note('请查看已注册邮箱。长按复制邮件链接，回到下方粘贴，点「在本页验证」。')
 })
 async function receive(code){
  const pending=JSON.parse(localStorage.getItem('seu.pages.pending')||'null')
  if(!pending||pending.expires<Date.now())throw Error('browser')
  const data=await api('/auth/v1/token?grant_type=pkce',{auth_code:code,code_verifier:pending.verifier})
  complete(data,pending)
 }
 function complete(data,pending){
  if(!pending.passwordLogin&&JSON.parse(localStorage.getItem(pendingKey)||'null')?.verifier!==pending.verifier)throw Error('changed')
  if(!data?.user?.id||!data.access_token)throw Error()
  const owner=localStorage.getItem('seu.pages.owner')
  if(owner&&owner!==data.user.id)throw Error('owner')
  localStorage.removeItem(pendingKey)
  ui('mailLink').value=''
  ui('directBox').hidden=true
  localStorage.setItem('seu.pages.owner',data.user.id)
  const state={uid:data.user.id,access:data.access_token,until:Date.now()+Math.min(3600,Number(data.expires_in)||3600)*1000}
  if(pending.keep&&data.refresh_token){
   state.refresh=data.refresh_token
   localStorage.setItem(saved,JSON.stringify(state))
  }
  localStorage.removeItem(cool)
  enter(state)
  if(pending.passwordLogin){channel?.close();return}
  listen(pending.verifier)
  if(!state.refresh)channel?.postMessage(state);channel?.close()
  ui('cloud').scrollIntoView({block:'center'})
 }
 const returnKey='seu.pages.return'
 const redirectParams=new URLSearchParams(location.search)
 const hashParams=new URLSearchParams(location.hash.slice(1))
 let code=redirectParams.get('code')||hashParams.get('code')
 const savedReturn=JSON.parse(sessionStorage.getItem(returnKey)||'null')
 const pendingReturn=JSON.parse(localStorage.getItem(pendingKey)||'null')
 const resumable=savedReturn&&pendingReturn&&savedReturn.until>Date.now()&&savedReturn.request===pendingReturn.expires
 if(!resumable)sessionStorage.removeItem(returnKey)
 const retry=ui('retryReturn')
 async function finishLogin(){
  if(busy||!code)return
  busy=true;cooldown();retry.hidden=true
  note('正在确认登录…')
  try{await receive(code);code=null;sessionStorage.removeItem(returnKey)}
  catch(e){
   if(!['TypeError','AbortError'].includes(e.name)&&!/^5/.test(e.message))sessionStorage.removeItem(returnKey)
   if(e.message==='browser')note('没有找到本次登录请求。请在发起登录的同一浏览器中打开邮件，主屏幕应用和 Safari 可能分开存储。')
   else if(e.message==='owner')note('本机已关联另一个账号。')
   else if(e.name==='TypeError'||e.name==='AbortError'||/^5/.test(e.message)){
    retry.hidden=false;note('验证连接中断。请先重试本次验证，无需重发邮件。')
   }else note('登录未完成，请检查是否为最新邮件。错误标识 '+(e.reason||(/^\d+$/.test(e.message)?e.message:'验证失败')))
  }finally{busy=false;cooldown()}
 }
 retry.onclick=finishLogin
 let recovery=''
 function clearRecovery(){
  recovery='';ui('newPass').value='';ui('again').value='';ui('changePass').hidden=true
 }
 async function recoveryRequest(password){
  const r=await fetch(cfg.url+'/auth/v1/user',{method:password?'PUT':'GET',headers:{apikey:cfg.public,Authorization:'Bearer '+recovery,'Content-Type':'application/json'},body:password?JSON.stringify({password}):undefined,redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)})
  if(!r.ok)throw Error(String(r.status))
  return r.json()
 }
 bind('savePass',async()=>{
  if(!recovery)return
  const p=ui('newPass').value
  if(p.length<10||p!==ui('again').value)return note('密码至少 10 位，两次输入需一致。')
  try{
   await recoveryRequest(p);clearRecovery();ui('auth').hidden=!!user
   note('密码已设置。请用新密码登录。')
  }catch(e){note(['400','422'].includes(e.message)?'请换一个更强且与旧密码不同的密码。':'设置未确认，请检查连接或重新申请重置邮件。')}
 })
 async function beginReset(access,expected){
  recovery=access
  ui('cloud').open=true;ui('cloud').scrollIntoView();note('正在核对重置请求…')
  try{
   const account=await recoveryRequest()
   if(recovery!==access)return
   const owner=localStorage.getItem('seu.pages.owner')
   if(!account.email||!account.id||owner&&owner!==account.id||expected&&account.email.toLowerCase()!==expected)throw Error('account')
   ui('resetAccount').textContent='设置密码 · '+account.email
   ui('email').value=account.email;ui('auth').hidden=true;ui('changePass').hidden=false
   note('请核对邮箱，只为你自己的账号设置密码。')
   ui('changePass').scrollIntoView({block:'center'})
  }catch(e){clearRecovery();note(e.message==='account'?'账号不匹配，未修改密码。':'未能验证重置链接，请检查有效期和网络。')}
 }
 const link=ui('resetLink')
 window.addEventListener('pagehide',()=>{clearRecovery();link.value=''})
 bind('verifyReset',async()=>{
  const hint=ui('resetHint'),expected=ui('email').value.trim().toLowerCase()
  if(!expected||!ui('email').checkValidity()){hint.textContent='请先在上方填入注册邮箱。';return}
  const hash=extract(link.value,'recovery')
  if(!hash){hint.textContent='没有找到重置凭证。只有首页地址无法设置密码，未发送任何信息。';return}
  hint.textContent='正在验证…'
  try{
   const data=await api('/auth/v1/verify',{type:'recovery',token_hash:hash})
   if(!data?.access_token)throw Error()
   link.value='';hint.textContent=''
   await beginReset(data.access_token,expected)
  }catch(e){hint.textContent=e.reason==='otp_expired'?'重置链接已失效或已使用。':'验证未完成，请检查网络及邮件类型。'}
 })
 function handleReset(params){
  if(params.get('type')!=='recovery'||!params.get('access_token'))return false
  history.replaceState(null,'',location.pathname)
  beginReset(params.get('access_token'))
  return true
 }
 window.addEventListener('hashchange',()=>handleReset(new URLSearchParams(location.hash.slice(1))))
 if(handleReset(hashParams)){
 }else if(code||['error','error_code','access_token'].some(k=>redirectParams.has(k)||hashParams.has(k))){
  ui('cloud').scrollIntoView({block:'center'})
  if(code&&pendingReturn)sessionStorage.setItem(returnKey,JSON.stringify({code,request:pendingReturn.expires,until:Date.now()+240000}))
  history.replaceState(null,'',location.pathname)
  if(code)finishLogin()
  else note(hashParams.has('access_token')?'链接格式与当前登录方式不匹配。':'邮件链接已过期或已使用，请检查最新邮件。')
 }else if(!user&&resumable){
  code=savedReturn.code;retry.hidden=false
  note('上次验证被中断，可直接重试，无需重发邮件。')
 }else if(!user&&pendingReturn?.expires>Date.now()){
  ui('remember').checked=!!pendingReturn.keep
  note('可以直接使用东南日课密码登录。')
 }
 if(!user&&pendingReturn?.expires>Date.now()){
  ui('directBox').hidden=false
  if(!code&&!resumable&&!location.hash&&!redirectParams.has('error')&&!redirectParams.has('code'))
   note('已有登录请求，请在下方验证。')
 }
 const lastKey='seu.pages.lastCheck'
 const field=ui('mailLink'),result=ui('directStatus')
 function erase(){
  field.value='';result.textContent='等待粘贴';ui('direct').textContent='在本页验证'
 }
 function report(text){
  result.textContent=text
  note('请查看验证按钮下方的结果。')
  try{sessionStorage.setItem(lastKey,JSON.stringify({request:JSON.parse(localStorage.getItem(pendingKey)||'null')?.expires,text}))}catch{}
 }
 try{
  const last=JSON.parse(sessionStorage.getItem(lastKey))
  if(!user&&last&&pendingReturn&&last.request===pendingReturn.expires&&!code&&!resumable){
   report(last.text==='正在验证…'?'上次验证被中断，未确认登录。':last.text)
  }
 }catch{}
 function extract(raw,kind){
  try{
   let u=new URL(raw.trim().replaceAll('&amp;','&'))
   if(u.protocol!=='https:'||u.username||u.password)return
   if(['mail.qq.com','wx.mail.qq.com','mail.qq.com.cn','w.mail.qq.com','weixin110.qq.com'].includes(u.hostname)){
    const inner=['url','target','redirect_url'].map(k=>u.searchParams.get(k)).filter(Boolean)
    if(inner.length!==1)return
    u=new URL(inner[0])
   }
   if(u.origin!==cfg.url||u.pathname!=='/auth/v1/verify'||u.username||u.password)return
   const hash=u.searchParams.get('token')
   if(u.searchParams.getAll('token').length===1&&/^[-a-zA-Z0-9_]{32,256}$/.test(hash||'')&&
     (kind?[kind]:['magiclink','email']).includes(u.searchParams.get('type')))return hash
  }catch{}
 }
 function inspect(){
  result.textContent=!field.value?'等待粘贴':extract(field.value)?'已识别本项目链接，点击验证。':'未识别原始登录链接，请检查是否复制了工作台网址或邮箱中转页。'
 }
 field.oninput=inspect
 ui('eraseLink').onclick=erase
 window.addEventListener('pagehide',erase)
 bind('direct',async()=>{
  let pending
  try{pending=JSON.parse(localStorage.getItem(pendingKey)||'null')}catch{report('浏览器存储不可用。');return}
  if(!pending||pending.expires<Date.now()){erase();report('请求已过期，请重新申请。');return}
  const expected=pending.email||ui('email').value.trim().toLowerCase()
  if(!expected){report('请先填写申请登录的邮箱。');return}
  const hash=extract(field.value)
  if(!hash){report('链接格式不符，未发送。请复制邮件中原始登录按钮的链接。');return}
  report('正在验证…')
  field.readOnly=true
  try{
   const data=await api('/auth/v1/verify',{type:'email',token_hash:hash})
   if(data?.user?.email?.toLowerCase()!==expected){erase();report('邮箱与请求不符。');return}
   complete(data,pending);sessionStorage.removeItem(returnKey);sessionStorage.removeItem(lastKey);code=null;retry.hidden=true
  }catch(e){
   if(['TypeError','AbortError'].includes(e.name)||/^5/.test(e.message)){
    ui('direct').textContent='重试验证';report('连接中断，可直接重试验证，无需重发。')
   }else{
    erase()
    report(e.reason==='otp_expired'?'链接已失效或已被使用。':e.message==='owner'?'设备已绑定其他账号。':'验证未完成 · '+(e.reason||(/^\d+$/.test(e.message)?e.message:'请检查浏览器存储')))
   }
  }finally{field.readOnly=false}
 })
 bind('logout',async()=>{
  sessionStorage.removeItem(returnKey);code=null;retry.hidden=true
  localStorage.removeItem(saved)
  localStorage.setItem('seu.pages.logout',crypto.randomUUID())
  localStorage.removeItem(pendingKey);channel?.close()
  const revoke=api('/auth/v1/logout?scope=local',{}).catch(()=>null)
  clearTab();ui('email').value=''
  await revoke
 })
 const path='/rest/v1/day_versions'
 function normalize(list){
  if(!Array.isArray(list)||list.length>500)throw Error()
  const map=new Map()
  for(const x of list){
   if(!x||typeof x.id!=='string'||!x.id||map.has(x.id)||typeof x.done!=='boolean'||typeof x.title!=='string'||!x.title.trim()||typeof (x.time??'')!=='string')throw Error()
   map.set(x.id,{id:x.id,title:x.title,time:x.time??'',done:x.done})
  }
  return map
 }
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 const describe=x=>(x.done?'已完成':'待完成')+' '+x.time+' '+x.title
 bind('compare',async ticket=>{
  const day=date.value
  if(!rows||localStorage.getItem(key)!==raw){load(day);return}
  note('正在读取云端…')
  const remote=await api(path+'?select=rev,tasks&day=eq.'+encodeURIComponent(day)+'&order=rev.desc&limit=1')
  if(ticket!==epoch)return
  if(!Array.isArray(remote))throw Error()
  const {rev,tasks}=remote[0]||{rev:0,tasks:[]}
  const local=normalize(rows),server=normalize(tasks),merged=new Map(server)
  const panel=ui('diff');panel.replaceChildren()
  let conflicts=0
  for(const id of new Set([...server.keys(),...local.keys()])){
   const a=local.get(id),b=server.get(id)
   if(equal(a,b))continue
   const line=document.createElement('p');panel.append(line)
   if(!a||!b){
    line.textContent=(a?'↑ 上传  ':'↓ 下载  ')+describe(a||b)
    merged.set(id,a||b);continue
   }
   line.textContent='两端内容不同，请选择要保留的版本'
   const group='choice'+conflicts++
   for(const x of [a,b]){
    const label=document.createElement('label'),r=document.createElement('input')
    r.type='radio';r.name=group
    r.onchange=()=>{merged.set(id,x);ui('commit').disabled=false}
    label.append(r,(x===a?'本机 ':'云端 ')+describe(x));line.append(label)
   }
  }
  proposal={day,rev,merged,server,conflicts}
  ui('commit').hidden=!panel.childElementCount
  note(day+' · 云端版本 '+rev+(panel.childElementCount?' · 请核对以下变动':' · 两端一致'))
 })
 bind('commit',async ticket=>{
  const p=proposal
  if(!p||p.day!==date.value||localStorage.getItem(key)!==raw){load(date.value);return}
  if(ui('diff').querySelectorAll(':checked').length!==p.conflicts){note('请为每一项差异选择一个版本。');return}
  const tasks=[...p.merged.values()]
  normalize(tasks)
  if(!equal(tasks,[...p.server.values()]))await api(path,{day:p.day,rev:p.rev+1,tasks})
  if(ticket!==epoch)return
  if(save(tasks))note(p.day+' · 已合并 '+tasks.length+' 项。')
 })
 window.addEventListener('storage',e=>{if(e.key===saved&&e.newValue){enter(JSON.parse(e.newValue));return}if(e.key==='seu.pages.logout'||!e.key||(e.key===saved&&!e.newValue)){channel?.close();clearTab()}if(e.key===key||!e.key)load(date.value)})
 window.addEventListener('online',()=>{if(user){reset();note('网络已恢复，请对比当天计划。')}})
})()

