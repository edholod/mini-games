export function validate(p) {
 const check=(v,msg)=>{if(!v) throw Error(msg)}
 const {width:w,height:h,words}=p
 check([w,h].every(n=>Number.isInteger(n)&&n>0&&n<=150),'Размер поля')
 check(/^[0-9]{1,14}$/.test(String(p.id)) && ['title','date','type','difficulty','author','source'].every(k=>typeof p[k]==='string'&&p[k].trim()),'Метаданные')
 check(/^\d{4}-\d\d-\d\d$/.test(p.date)&&Number.isFinite(Date.parse(p.date)),'Дата')
 const letters=new Map(), reserved=new Set()
 const valid=i=>Number.isInteger(i)&&i>=0&&i<w*h
 check(Array.isArray(words)&&words.length,'Нет слов')
 for(const q of words){
  check(valid(q.at)&&typeof q.arrow==='string'&&q.arrow.trim()&&typeof q.text==='string'&&(q.text||q.image),'Вопрос')
  if(q.image)check(/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$/.test(q.image),'Нужно встроенное фото')
  reserved.add(q.at)
  check(Array.isArray(q.cells)&&typeof q.answer==='string'&&/^[А-ЯЁ]+$/i.test(q.answer)&&q.answer.length===q.cells.length&&new Set(q.cells).size===q.cells.length,'Длина ответа')
  q.cells.forEach((i,j)=>{
   const a=q.answer[j].toUpperCase()
   check(valid(i)&&(!letters.has(i)||letters.get(i)===a),'Пересечение '+i)
   letters.set(i,a)
  })
 }
 for(const i of p.blocked||[]){check(valid(i)&&!reserved.has(i),'Блок');reserved.add(i)}
 for(const i of reserved)check(!letters.has(i),'Наложение '+i)
 return letters
}
