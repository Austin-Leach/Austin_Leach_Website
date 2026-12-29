// Build a standalone static copy without copying local design studies.
import './refresh-fallback.mjs'
import {copyFileSync, mkdirSync, readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {dirname, join} from 'node:path'

const root = fileURLToPath(new URL('.',import.meta.url))
const files = new Set(['index.html','content.js','display.js','display.css','orbit.js','assets/motion/forward.webm','assets/motion/wind.webm','assets/decay.mp4','assets/land.json','assets/austin-leach-share.png'])
for(const file of ['index.html','display.css']){
  const source = readFileSync(join(root,file),'utf8')
  for(const [,asset] of source.matchAll(/(?:src="|href="|url\()(assets\/[\w./-]+)/g)){
    files.add(asset)
    if(asset.endsWith('.woff2'))files.add(asset.replace('.woff2','-LICENSE.txt'))
  }
}
for(const file of files){
  const target = join(root,'dist',file)
  mkdirSync(dirname(target),{recursive:true})
  copyFileSync(join(root,file),target)
}
console.log(`Copied ${files.size} site files to dist/`)
