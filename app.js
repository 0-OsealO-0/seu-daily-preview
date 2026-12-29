'use strict'
const el=s=>document.querySelector(s),date=el('#date'),msg=el('#msg')
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date())
el('article').insertAdjacentHTML('afterbegin',landscape())
let raw,rows,key,preview=[],generation=0
function clearPreview(){
 generation++;preview=[];el('#apply').hidden=true;el('#preview').textContent='';el('#file').value=''
}
function load(day){
 window.resetComparison?.()
 clearPreview()
 date.value=day||today()
 key='seu.pages.1.'+date.value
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
const clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
el('#file').onchange=async e=>{
 const f=e.target.files[0];clearPreview();const ticket=generation
 if(!f||!rows)return
 try{
  if(f.size>10000000)throw Error()
  const p=JSON.parse(await f.text())
  if(ticket!==generation)return
  if(p.format!=='college-personal-backup-1'||p.version!==1||!p.plans||typeof p.plans!=='object'||Array.isArray(p.plans))throw Error()
  const seen=new Set(rows.map(x=>x.id))
  preview=(p.plans[date.value]??[]).flatMap(a=>{
   if(!Array.isArray(a)||![2,3].includes(a.length))throw Error()
   const [id,title,s]=a
   if(typeof id!=='string'||!id||typeof title!=='string'||!title.trim())throw Error()
   if(a.length===3&&!(Array.isArray(s)&&s.length===2&&s.every(Number.isInteger)&&s[0]>=0&&s[0]<s[1]&&s[1]<=1440))throw Error()
   if(seen.has('pc:'+id))return []
   seen.add('pc:'+id)
   return [{id:'pc:'+id,title,time:s?s.map(clock).join('–'):'',done:false}]
  })
  el('#preview').textContent=preview.map(x=>x.time+' '+x.title).join('\n')||'当日没有可追加的任务'
  el('#apply').hidden=!preview.length
 }catch{if(ticket===generation)el('#preview').textContent='备份格式不符或超过 10 MB，未导入。'}
}
el('#apply').onclick=()=>{if(preview.length&&rows)save(rows.concat(preview))}
load(today())
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>el('#state').textContent='本机草稿 · 可离线').catch(()=>el('#state').textContent='离线缓存未就绪')
