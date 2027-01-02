import { createHash } from 'node:crypto'
import { writeFile, mkdir, copyFile, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = fileURLToPath(new URL('.',import.meta.url))
const files = {
  "ai-common.js":"src/ai-common.js",
  "ai-tools.js":"src/ai-tools.js",
  "ai-teacher.js":"src/ai-teacher.js",
  "ai.css":"src/ai.css",
  "index.html": "index.html",
  "lab1.html": "lab1.html",
  "lab2.html": "lab2.html",
  "lab3.html": "lab3.html",
  "lab4.html": "lab4.html",
  "lab5.html": "lab5.html",
  "lab1.pdf": "lectures/lab1.pdf",
  "app.js": "src/app.js",
  "content.js": "src/content.js",
  "student-access.js": "src/student-access.js",
  "catalog.js": "src/catalog.js",
  "course.js": "src/course.js",
  "descent.js": "src/descent.js",
  "descentPlot.js": "src/descentPlot.js",
  "draft.js": "src/draft.js",
  "entry.js": "src/entry.js",
  "gratingData.js": "src/gratingData.js",
  "integration.js": "src/integration.js",
  "lab2.js": "src/lab2.js",
  "lab2Files.js": "src/lab2Files.js",
  "lab3.js": "src/lab3.js",
  "lab4.css": "src/lab4.css",
  "lab4.js": "src/lab4.js",
  "lab5.js": "src/lab5.js",
  "live.js": "src/live.js",
  "optics.css": "src/optics.css",
  "platform.css": "src/platform.css",
  "platform.js": "src/platform.js",
  "ref.js": "src/ref.js",
  "report.js": "src/report.js",
  "storage.js": "src/storage.js",
  "styles.css": "src/styles.css",
  "utils.js": "src/utils.js",
  "visits.js": "src/visits.js",
  "visuals.js": "src/visuals.js",
  "teacher-app.js": "teacher/app.js",
  "teacher-index.html": "teacher/index.html",
  "teacher-metrics.js": "teacher/metrics.js",
  "teacher-styles.css": "teacher/styles.css",
  "rcwa5-24-0.json": "src/rcwa5-24-0.json",
  "rcwa5-24-1.json": "src/rcwa5-24-1.json",
  "rcwa5-24-2.json": "src/rcwa5-24-2.json",
  "rcwa5-48-0.json": "src/rcwa5-48-0.json",
  "rcwa5-48-1.json": "src/rcwa5-48-1.json",
  "rcwa5-48-2.json": "src/rcwa5-48-2.json",
  "rcwa5-96-0.json": "src/rcwa5-96-0.json",
  "rcwa5-96-1.json": "src/rcwa5-96-1.json",
  "rcwa5-96-2.json": "src/rcwa5-96-2.json",
  "rcwa5-base.json": "src/rcwa5-base.json",
  "rcwa5-opt24.json": "src/rcwa5-opt24.json",
  "rcwa5-opt48.json": "src/rcwa5-opt48.json",
  "rcwa5-opt96.json": "src/rcwa5-opt96.json"
}
const dist = join(here,'../dist')
for(const [name,path] of Object.entries(files)){
  const target=join(dist,path)
  await mkdir(dirname(target),{recursive:true})
  await copyFile(join(here,name),target)
}
for(const path of ['config.json','assets/favicon.svg','assets/.nojekyll']){
  await mkdir(dirname(join(dist,path)),{recursive:true})
  await copyFile(join(here,'..',path),join(dist,path))
}
await copyFile(join(dist,'assets/favicon.svg'),join(dist,'favicon.svg'))
await copyFile(join(dist,'assets/.nojekyll'),join(dist,'.nojekyll'))
// Keep existing course-specific mappings and refresh the shared login modules together.
const versioned=async path=>path+'?v='+createHash('sha256').update(await readFile(join(dist,path))).digest('hex').slice(0,12)
const shared={}
for(const name of ['platform','integration','student-access']){
  const path='./src/'+name+'.js'
  shared[path]=await versioned(path)
}
const app=await readFile(join(dist,'src/app.js'),'utf8')
for(const [path] of app.matchAll(/\.\/integration\.js\?[^'"]+/g))shared['./src/'+path.slice(2)]=shared['./src/integration.js']
const css=await versioned('./src/platform.css')
for(const page of ['index','lab1','lab2','lab3','lab4','lab5']){
  const path=join(dist,page+'.html')
  let html=await readFile(path,'utf8')
  const map=/<script type="importmap">([\s\S]*?)<\/script>/
  const existing=html.match(map)
  const imports={...(existing?JSON.parse(existing[1]).imports:{}),...shared}
  if(page==='lab4')imports['./src/lab4.js']=await versioned('./src/lab4.js')
  const tag='<script type="importmap">'+JSON.stringify({imports})+'</script>'
  html=existing?html.replace(map,()=>tag):html.replace('<script type="module"',tag+'<script type="module"')
  if(!html.includes(tag))throw Error('Missing import map: '+page)
  await writeFile(path,html.replace('./src/platform.css"',css+'"'))
}
for(const path of Object.values(files)){
  if(!path.endsWith('.js')&&!path.endsWith('.html'))continue
  const file=join(dist,path)
  const s=await readFile(file,'utf8')
  for(const m of s.matchAll(/(?:from |import\(|src=|href=)['"](\.\.?\/[^'"?#]+\.(?:js|css|pdf|svg|html))/g)){
    await readFile(join(dirname(path.endsWith('.js')&&!m[1].endsWith('.js')&&!path.startsWith('teacher/')?join(dist,'index.html'):file),m[1]))
  }
}
console.log('Built five experiments and teacher workspace.')
