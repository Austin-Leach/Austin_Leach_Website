// Regenerate the plain HTML version after editing the trusted profile.
import {readFileSync, writeFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const page = new URL('index.html', import.meta.url)
const source = readFileSync(new URL('content.js', import.meta.url),'utf8')
const data = runInNewContext(source + '\n({...profile, aboutSection: aboutHTML(), experience: experienceHTML()})')
const sections = [
  ['about','About',data.aboutSection],
  ['experience','Experience',data.experience],
  ['projects','Projects',data.projects.filter(([,title])=>title).map(([,title,text])=>`<h3>${title}</h3><p>${text}</p>`).join('\n')],
  ['skills','Skills',data.skills.map(([group,...skills])=>`<p><b>${group}</b> · ${skills.join(', ')}</p>`).join('\n')],
  ['interests','Interests',`<p>${data.interests.join(' · ')}</p>`],
  ['resume','Résumé',`<div class="actions"><a href="${data.resume}">View PDF</a><a href="${data.resume}" download>Download</a></div>`],
  ['contact','Contact',data.contacts.map(([name,text,url])=>`<div class="contact"><h3>${name}</h3><a href="${url}">${text}</a></div>`).join('\n')]
]
const nav = sections.map(([id,title])=>`<a href="#${id}">${title}</a>`).join('')
const body = sections.map(([id,title,html])=>`<section id="${id}" class="block"><h2>${title}</h2><div class="body">${html}</div></section>`).join('\n')
const updated = readFileSync(page,'utf8')
  .replace(/(<p id="statement">).*?(<\/p>)/s, `$1${data.statement}$2`)
  .replace(/(<nav id="nav"[^>]*>).*?(<\/nav>)/s, `$1${nav}$2`)
  .replace(/<!-- Static sections -->.*?<\/main>/s, `<!-- Static sections -->\n${body}\n</main>`)
writeFileSync(page, updated)
