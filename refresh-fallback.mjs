// Regenerate the plain HTML version after editing the trusted profile.
import {readFileSync, writeFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const page = new URL('index.html', import.meta.url)
const source = readFileSync(new URL('content.js', import.meta.url),'utf8')
const {statement, actions, sections, sectionHTML} = runInNewContext(source + '\n({statement:profile.statement, actions:resumeHTML(), sections:pageSections(),sectionHTML})')
const nav = sections.map(([id,title])=>`<a href="#${id}">${title}</a>`).join('')
const body = sections.map(sectionHTML).join('\n')
const updated = readFileSync(page,'utf8')
  .replace(/(<p id="statement">).*?(<\/p>)/s, (_,start,end)=>start+statement+end)
  .replace(/(<div class="actions">).*?(<\/div>)/s, (_,start,end)=>start+actions+end)
  .replace(/(<nav id="nav"[^>]*>).*?(<\/nav>)/s, (_,start,end)=>start+nav+end)
  .replace(/<!-- Static sections -->.*?<\/main>/s, () => `<!-- Static sections -->\n${body}\n</main>`)
writeFileSync(page, updated)
