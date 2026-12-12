import fs from 'node:fs'
import {validate} from '../validate.js'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
const dir=process.argv[2]
if(!dir)throw Error('node tools/import.mjs DIRECTORY')
const root='scans', index=root+'/index.json'
fs.mkdirSync(root,{recursive:true})
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'))
function write(f,obj){
 fs.writeFileSync(f+'.tmp',JSON.stringify(obj))
 fs.renameSync(f+'.tmp',f)
}
const rows=new Map((fs.existsSync(index)?read(index):[]).map(r=>[String(r.id),r]))
let errors=0,added=0,images=0
for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.json')).sort()){
 try{
  const p=read(join(dir,file))
  validate(p)
  for(const q of p.words)if(q.image){
   const b=Buffer.from(q.image.split(',')[1],'base64')
   if(b.length<12||!['89504e47','ffd8ff','47494638','52494646'].some(x=>b.toString('hex',0,4).startsWith(x)))throw Error('Фото')
  }
  const {id,title,author,date,type,difficulty,width,height}=p
  const hash=createHash('sha256').update(JSON.stringify(p)).digest('hex')
  const target=join(root,id+'.json'),prev=rows.get(String(id))
  if(prev&&prev.hash!==hash)throw Error('Конфликт ID '+id)
  if(fs.existsSync(target)&&createHash('sha256').update(fs.readFileSync(target)).digest('hex')===hash&&prev)continue
  write(target,p)
  rows.set(String(id),{id,title,author,date,type,difficulty,size:width+'×'+height,hash})
  images+=p.words.filter(q=>q.image).length
  if(++added%100===0)write(index,[...rows.values()])
 }catch(e){
  errors++
  fs.appendFileSync('import-errors.jsonl',JSON.stringify({file,error:e.message,time:new Date()})+'\n')
 }
}
write(index,[...rows.values()])
console.log({added,images,errors,total:rows.size})
if(errors)process.exitCode=1
