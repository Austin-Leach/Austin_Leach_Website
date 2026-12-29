// Regenerate the plain HTML version after editing the trusted profile.
import {readFileSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {runInNewContext} from 'node:vm'
const page = new URL('index.html', import.meta.url)
const source = readFileSync(new URL('content.js', import.meta.url),'utf8')
const {statement, actions, sections, sectionHTML} = runInNewContext(source + '\n({statement:profile.statement, actions:resumeHTML(), sections:pageSections(),sectionHTML})')
const nav = sections.map(([id,title])=>`<a href="#${id}">${title}</a>`).join('')
const body = sections.map(sectionHTML).join('\n')
// Keep asset URLs stable across Windows and Unix checkouts.
function versionAsset(_, attribute, file){
  const text = readFileSync(new URL(file, import.meta.url),'utf8').replace(/\r\n/g,'\n')
  const version = createHash('sha256').update(text).digest('hex').slice(0,12)
  return `${attribute}="${file}?v=${version}"`
}
// SVG capture needs embedded fonts.
const css = readFileSync(new URL('display.css',import.meta.url),'utf8')
  .replace(/url\((assets\/(?:inter|space-grotesk)\.woff2)\)/g,(_,file)=>
    'url(data:font/woff2;base64,'+readFileSync(new URL(file,import.meta.url)).toString('base64')+')')
const updated = readFileSync(page,'utf8')
  .replace(/<style id="site-css">.*?<\/style>/s,()=>'<style id="site-css">\n'+css+'</style>')
  .replace(/(href|src)="((?:assets\/motion\/)?[\w.-]+\.(?:css|js))(?:\?v=[\w.-]+)?"/g, versionAsset)
  .replace(/(<p id="statement">).*?(<\/p>)/s, (_,start,end)=>start+statement+end)
  .replace(/(<div class="actions">).*?(<\/div>)/s, (_,start,end)=>start+actions+end)
  .replace(/(<nav id="nav"[^>]*>).*?(<\/nav>)/s, (_,start,end)=>start+nav+end)
  .replace(/<!-- Static sections -->.*?<\/main>/s, () => `<!-- Static sections -->\n${body}\n</main>`)
writeFileSync(page, updated)
