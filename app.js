'use strict'
const el=s=>document.querySelector(s),date=el('#date'),msg=el('#msg')
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date())
el('article').insertAdjacentHTML('afterbegin',landscape())
let raw,rows,key,preview=[],generation=0
function load(day){
 

 date.value=day||today()
 key='seu.preview.1.'+date.value
 msg.textContent=''
 try{
  raw=localStorage.getItem(key)
  rows=JSON.parse(raw??'[]')
  if(!Array.isArray(rows)||!rows.every(x=>typeof x?.title==='string'&&typeof x.id==='string'&&typeof x.done==='boolean'))throw Error()
 }catch{rows=null;msg.textContent='无法读取本机数据，已暂停写入。'}
 el('#day').textContent=(date.value===today()?'今天 · ':'')+new Date(date.value+'T12:00:00Z').toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai',month:'long',day:'numeric',weekday:'long'})
 el('#count').textContent=rows?rows.filter(x=>x.done).length+' / '+rows.length:'—'
 const list=el('main');list.replaceChildren()
 if(!rows)return
 if(!rows.length)list.textContent='这一天还没有安排'
 for(const x of rows.slice().sort((a,b)=>(a.time||'z').localeCompare(b.time||'z'))){
  const item=document.createElement('label'),box=document.createElement('input'),name=document.createElement('span')
  box.type='checkbox';box.checked=x.done
  box.onchange=()=>save(rows.map(y=>y===x?{...y,done:box.checked}:y))
  name.textContent=x.title
  if(x.time){const time=document.createElement('small');time.textContent=x.time;name.prepend(time)}
  item.append(box,name);list.append(item)
 }
}
function save(next){
 try{
  if(!rows||localStorage.getItem(key)!==raw)throw Error()
  localStorage.setItem(key,JSON.stringify(next));load(date.value);return true
 }catch{load(date.value);msg.textContent='写入失败或另一窗口已修改，请核对后重试。';return false}
}
date.onchange=()=>load(date.value)
el('#today').onclick=()=>load(today())
for(const [id,n] of [['#prev',-1],['#next',1]])el(id).onclick=()=>{date.stepUp(n);load(date.value)}
el('form').onsubmit=e=>{
 e.preventDefault()
 const title=el('#title').value.trim()
 if(title&&rows&&save([...rows,{id:'local:'+crypto.randomUUID(),title,done:false}]))el('#title').value=''
}
load(today())
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>el('#state').textContent='本机草稿 · 可离线').catch(()=>el('#state').textContent='离线缓存未就绪')

el('#probe').onclick=async()=>{
 const b=el('#probe'),result=el('#result')
 b.disabled=true
 result.textContent='检测中…'
 const results=await Promise.all(['https://seu-daily.xianjian.workers.dev/', 'https://vntvofurmugffhqvcjyz.supabase.co/auth/v1/health'].map(async(url,i)=>{
  const controller=new AbortController(),start=performance.now(),timer=setTimeout(()=>controller.abort(),8500)
  let status
  try{
   await fetch(url,{mode:'no-cors',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:controller.signal})
   status='收到响应 '+((performance.now()-start)/1000).toFixed(1)+' 秒'
  }catch(e){status=e.name==='AbortError'?'超时':'连接失败'}
  finally{clearTimeout(timer)}
  return ['正式站','登录服务'][i]+' '+status
 }))
 result.textContent=results.join(' · ')
 b.disabled=false
}
