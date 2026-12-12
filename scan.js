import {validate} from './validate.js'
const root=document.querySelector('#scan'),home=document.querySelector('#home')
const wallet='mini-games-wallet-v1',prefix='scan:v1:'
const testWallet=new URLSearchParams(location.search).get('test')==='1'
let stop=()=>{},generation=0,rows=[],page=0,filters={},loaded=false
function el(parent,tag,text='',cls=''){
 const e=document.createElement(tag)
 e.className=cls;e.textContent=text;parent.append(e);return e
}
const box=(parent,cls)=>el(parent,'div','',cls)
function button(parent,label,fn,cls){
 const b=el(parent,'button',label,cls);b.onclick=fn;return b
}
function reset(){
 generation++;stop();stop=()=>{};root.replaceChildren()
}
function heading(title,back){
 const bar=box(root,'line')
 button(bar,'‹ Назад',back).id='scanBack'
 el(bar,'strong',title)
 const n=el(bar,'span',testWallet?'∞':(JSON.parse(localStorage.getItem(wallet)||'{}').balance||0))
 n.dataset.walletBalance=''
 n.title='Монеты'
 return bar
}
function closeGame(){
 reset();root.classList.add('hidden');home.classList.remove('hidden')
}
const read=id=>JSON.parse(localStorage.getItem(prefix+id)||'null')
const clock=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
document.querySelector('#openScan').onclick=()=>{
 home.classList.add('hidden');root.classList.remove('hidden');catalog()
}
async function catalog(){
 reset()
 const token=generation
 heading('Сканворды',closeGame)
 const file=el(root,'input');file.type='file';file.accept='.json';file.hidden=true
 file.onchange=async()=>{
  try{
   const p=JSON.parse(await file.files[0].text())
   if(token===generation)play(p,'file-'+p.id)
  }catch(e){alert('Файл не открыт. '+e.message)}
  file.value=''
 }
 if(!loaded){
  try{
   const res=await fetch('scans/index.json')
   if(!res.ok)throw Error()
   rows=await res.json();loaded=true
  }catch{
   if(token!==generation)return
   button(root,'Каталог не загрузился. Повторить',catalog)
  }
 }
 if(token!==generation)return
 const stats=new Map()
 for(let n=0;n<localStorage.length;n++){
  const k=localStorage.key(n)
  if(k.startsWith(prefix))stats.set(k.slice(prefix.length),read(k.slice(prefix.length)))
 }
 const all=[...stats.values()]
 el(root,'small','Решено '+all.filter(p=>p.done).length+' · Своих слов '+all.reduce((a,p)=>a+p.own,0)+' · Время '+clock(all.reduce((a,p)=>a+p.time,0)))
 if(!rows.length){
  const msg=box(root,'empty')
  el(msg,'b','Коллекция пока пуста')
  el(msg,'div','Можно открыть свой сканворд в формате JSON. Чтобы продолжить, выбери тот же файл ещё раз.')
  button(msg,'Открыть файл',()=>file.click())
  return
 }
 const search=el(root,'input');search.placeholder='Номер или название';search.value=filters.search||''
 search.oninput=()=>{filters.search=search.value;page=0;render()}
 const fields=box(root,'filters')
 function select(k,defaultLabel,opts){
  const s=el(fields,'select');s.setAttribute('aria-label',defaultLabel)
  s.add(new Option(defaultLabel,''))
  for(const opt of opts)s.add(new Option(opt,opt))
  s.value=filters[k]||''
  s.onchange=()=>{filters[k]=s.value;page=0;render()}
 }
 const keys=['difficulty','type','size']
 keys.forEach((k,i)=>select(k,['Сложность','Тип','Размер'][i],[...new Set(rows.map(r=>r[k]))].sort()))
 select('status','Все',['Начатые','Решённые','Новые'])
 const bar=box(root,'line')
 button(bar,'Файл',()=>file.click())
 const sort=button(bar,'',()=>{filters.asc=!filters.asc;page=0;render()})
 let list
 const random=button(bar,'Случайный',()=>openRow(list[Math.floor(Math.random()*list.length)]))
 const results=box(root,'results'),nav=box(root,'line')
 async function openRow(r){
  try{
   const res=await fetch('scans/'+r.id+'.json')
   if(!res.ok)throw Error()
   const p=await res.json()
   if(token===generation)play(p,String(r.id))
  }catch(e){alert('Поле не загружено. '+e.message)}
 }
 function render(){
  sort.textContent=filters.asc?'Сначала старые':'Сначала новые'
  list=rows.filter(r=>{
   const s=stats.get(String(r.id))
   return (!filters.status||filters.status===(!s?'Новые':s.done?'Решённые':'Начатые'))&&keys.every(k=>!filters[k]||filters[k]===r[k])&&(r.id+' '+r.title).toLowerCase().includes(search.value.trim().toLowerCase().replace(/^№\s*/,''))
  }).sort((a,b)=>a.date.localeCompare(b.date)*(filters.asc?1:-1))
  const last=Math.max(0,Math.ceil(list.length/15)-1);page=Math.min(page,last)
  results.replaceChildren();nav.replaceChildren();random.disabled=!list.length
  if(!list.length)el(results,'p','Ничего не найдено')
  for(const r of list.slice(page*15,page*15+15)){
   const s=stats.get(String(r.id))
   button(results,'№'+r.id+'  '+r.title+' · '+(s?.done?'Решён':(s?.percent||0)+'%')+'\n'+[r.size,r.difficulty,r.type,r.date].join(' · '),()=>openRow(r))
  }
  results.scrollTop=0
  button(nav,'‹',()=>{page--;render()}).disabled=!page
  el(nav,'span',(page+1)+' / '+(last+1)+' · '+list.length)
  button(nav,'›',()=>{page++;render()}).disabled=page===last
 }
 render()
}
function play(p,id){
 const solution=validate(p),ids=[...solution.keys()],{words,width,height}=p
 const initial=read(id)
 const signature=JSON.stringify(words.map(q=>[q.cells,q.answer,q.at]))
 if(initial&&initial.signature!==signature)throw Error('Этот номер уже занят другим полем')
 let state=initial||{signature,values:{},fixed:{},history:[],time:0,own:0,percent:0,done:false}
 reset()
 const top=heading('№'+p.id,catalog)
 const time=el(top,'small',clock(state.time))
 const dialog=el(root,'dialog')
 function show(text,img){
  dialog.replaceChildren()
  el(dialog,'div',text)
  if(img)el(dialog,'img').src=img
  button(dialog,'Закрыть',()=>dialog.close())
  dialog.showModal()
 }
 const tools=box(root,'line')
 button(tools,'Об игре',()=>show([p.title,p.author,p.date,p.rules].filter(Boolean).join(' · ')))
 button(tools,'−',()=>zoom(scale-8))
 button(tools,'+',()=>zoom(scale+8))
 button(tools,'Подсказка',menu)
 const prompt=box(root,'prompt'),port=box(root,'port'),grid=box(port,'grid')
 grid.style.gridTemplateColumns='repeat('+width+',var(--u))'
 const cells=Array.from({length:width*height},()=>box(grid,''))
 for(const i of p.blocked||[])cells[i].style.background='#506485'
 let word=words[0],pos=word.cells.find(i=>!state.values[i])??word.cells[0],scale=48,bad=[],notice=''
 const letters=new Map(),clues=new Map()
 for(const q of words){
  const b=button(cells[q.at],q.text,()=>{
   word=q;pos=q.cells.find(i=>!state.values[i])??q.cells[0];notice='';paint(true)
   if(q.image)show(q.text,q.image)
  },'question')
  if(q.image)el(b,'img').src=q.image
  b.title=q.text;clues.set(q,b)
 }
 // Draw arrows in the first answer cell, starting at its clue-facing edge.
 const ns='http://www.w3.org/2000/svg'
 for(const q of words){
  const first=q.cells[0],x=first%width,y=Math.floor(first/width)
  const ax=q.at%width,ay=Math.floor(q.at/width)
  const next=q.cells[1]??first
  let dx=Math.sign(next%width-x),dy=Math.sign(Math.floor(next/width)-y)
  if(!dx&&!dy){dx=Math.sign(x-ax);dy=Math.sign(y-ay)}
  const ix=Math.sign(x-ax),iy=Math.sign(y-ay)
  const svg=document.createElementNS(ns,'svg')
  svg.setAttribute('viewBox','0 0 100 100')
  svg.setAttribute('aria-hidden','true')
  svg.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2;color:#23486c'
  cells[first].style.position='relative'
  const straight=ix===dx&&iy===dy
  const sx=ix?50-ix*49:dy?25:50
  const sy=iy?50-iy*49:dx?25:50
  const cx=straight?sx+dx*8:ix?50:25
  const cy=straight?sy+dy*8:iy?50:25
  const ex=cx+dx*19,ey=cy+dy*19
  const path=document.createElementNS(ns,'path')
  path.setAttribute('d',`M ${sx} ${sy} L ${cx} ${cy} L ${ex} ${ey} M ${ex-dx*8-dy*5} ${ey-dy*8+dx*5} L ${ex} ${ey} L ${ex-dx*8+dy*5} ${ey-dy*8-dx*5}`)
  path.setAttribute('fill','none')
  path.setAttribute('stroke','currentColor')
  path.setAttribute('stroke-width','3')
  path.setAttribute('stroke-linejoin','round')
  svg.append(path);cells[first].append(svg)
 }
 function choose(i){
  const options=words.filter(q=>q.cells.includes(i))
  if(i===pos||!options.includes(word))word=options[(options.indexOf(word)+1)%options.length]
  pos=i;notice='';paint()
 }
 for(const i of ids)letters.set(i,button(cells[i],'',()=>choose(i)))
 function zoom(n,x=port.clientWidth/2,y=port.clientHeight/2){
  const old=scale;scale=Math.max(22,Math.min(135,n))
  grid.style.setProperty('--u',scale+'px')
  port.scrollLeft=(port.scrollLeft+x)*scale/old-x
  port.scrollTop=(port.scrollTop+y)*scale/old-y
 }
 const distance=e=>Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY)
 let ratio
 port.ontouchstart=e=>{if(e.touches.length===2)ratio=scale/distance(e)}
 port.addEventListener('touchmove',e=>{
  if(e.touches.length!==2||!ratio)return
  e.preventDefault()
  const r=port.getBoundingClientRect(),[a,b]=e.touches
  zoom(distance(e)*ratio,(a.clientX+b.clientX)/2-r.left,(a.clientY+b.clientY)/2-r.top)
 },{passive:false})
 const controls=box(root,'line')
 button(controls,'Направление',()=>choose(pos))
 const check=button(controls,'Проверить',()=>{
  if(state.done)return
  if(!ids.every(i=>state.values[i]))return show('Сначала заполни все клетки')
  if(!ids.every(correct))return show('В поле есть ошибки. Попробуй ещё раз!')
  state.done=true;save();paint()
  show('Разгадано! Время '+clock(state.time)+'. Самостоятельно слов — '+state.own)
 })
 for(const row of ['ЙЦУКЕНГШЩЗХЪ','ФЫВАПРОЛДЖЭЁ','ЯЧСМИТЬБЮ⌫']){
  const line=box(root,'line keys')
  for(const key of row)button(line,key,()=>input(key))
 }
 function paint(scroll=false){
  for(const [i,b] of letters){
   b.textContent=state.values[i]||''
   b.className=[word.cells.includes(i)?'word':'',i===pos?'current':'',bad.includes(i)?'wrong':'',state.fixed[i]?'given':''].join(' ')
  }
  for(const [q,b] of clues)b.classList.toggle('current',word===q)
  prompt.textContent=notice||word.text+' ('+word.cells.length+')'
  check.textContent=state.done?'Решён':'Проверить · '+state.percent+'%'
  check.disabled=state.done
  if(scroll)letters.get(pos).scrollIntoView({block:'nearest',inline:'nearest'})
 }
 function correct(i){return state.values[i]===solution.get(i)}
 function save(){
  state.percent=Math.floor(100*ids.filter(i=>state.values[i]).length/ids.length)
  state.own=words.filter(q=>q.cells.every(i=>correct(i)&&!state.fixed[i])).length
  state.updated=Date.now()
  localStorage.setItem(prefix+id,JSON.stringify(state))
 }
 function input(k){
  if(state.done||dialog.open)return
  const path=word.cells,j=path.indexOf(pos)
  if(k==='⌫'){
   if(!state.values[pos]||state.fixed[pos])pos=path.slice(0,j).reverse().find(i=>!state.fixed[i])??pos
   if(!state.fixed[pos])delete state.values[pos]
  }else{
   if(!state.fixed[pos])state.values[pos]=k
   pos=path.slice(j+1).find(i=>!state.fixed[i]&&!state.values[i])??path.slice(0,j).find(i=>!state.fixed[i]&&!state.values[i])??pos
  }
  notice='';bad=[];save();paint(true)
 }
 function keydown(e){
  if(dialog.open||e.altKey||e.ctrlKey||e.metaKey)return
  if(/^[а-яё]$/i.test(e.key))input(e.key.toUpperCase())
  else if(['Delete','Backspace'].includes(e.key))input('⌫')
  else if(e.key===' ')choose(pos)
  else return
  e.preventDefault();e.stopImmediatePropagation()
 }
 function menu(){
  if(state.done)return
  dialog.replaceChildren()
  el(dialog,'strong','Стоимость в монетах')
  for(const [cost,label] of [[1,'Открыть букву'],[2,'Проверить слово'],[5,'Открыть слово'],[10,'Показать ошибки']]){
   button(dialog,label+' · '+cost,()=>{
    dialog.close()
    if(confirm(label+' за '+cost+' мон.?'))purchase(cost)
   })
  }
  button(dialog,'Отмена',()=>dialog.close());dialog.showModal()
 }
 function purchase(cost){
  if(state.done)return
  const path=cost===1?[pos]:cost===10?ids:word.cells
  const reveal=cost===1||cost===5
  if(reveal&&path.every(i=>state.fixed[i]))return show('Уже открыто')
  if(!reveal&&(cost===2?!path.every(i=>state.values[i]):!path.some(i=>state.values[i])))return show('Сначала впиши буквы')
  const fingerprint=cost+':'+path.join(',')+':'+path.map(i=>state.values[i]||'_').join('')
  const paid=!reveal&&state.history.includes(fingerprint)
  const w=JSON.parse(localStorage.getItem(wallet)||'{}')
  if(!testWallet&&!paid&&(!Number.isSafeInteger(w.balance)||w.balance<cost))return show('Недостаточно монет')
  const previous=JSON.stringify(state)
  try{
   bad=[];notice=''
   if(reveal){
    for(const i of path)if(!state.fixed[i]){state.fixed[i]=true;state.values[i]=solution.get(i)}
   }else if(cost===2)notice=path.every(correct)?'Слово верное':'В слове есть ошибка'
   else{
    bad=ids.filter(i=>state.values[i]&&!correct(i))
    notice='Ошибок среди заполненных клеток — '+bad.length
   }
   if(!paid)state.history.push(fingerprint)
   save();paint()
   if(!paid&&!testWallet){
    w.balance-=cost
    localStorage.setItem(wallet,JSON.stringify(w))
    document.querySelectorAll('[data-wallet-balance]').forEach(n=>n.textContent=w.balance)
   }
  }catch{
   state=JSON.parse(previous);bad=[];notice='';paint()
   try{save()}catch{}
   show('Не удалось сохранить подсказку')
  }
 }
 document.addEventListener('keydown',keydown,true)
 const timer=setInterval(()=>{
  if(!document.hidden&&!state.done){time.textContent=clock(++state.time);if(state.time%10===0)save()}
 },1000)
 window.addEventListener('pagehide',save)
 stop=()=>{
  clearInterval(timer);document.removeEventListener('keydown',keydown,true)
  window.removeEventListener('pagehide',save);save()
 }
 zoom(Math.min(60,port.clientWidth/width),0,0);save();paint(true)
}
