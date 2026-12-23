const $ = selector => document.querySelector(selector)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const add = '<small>to add</small>'
const lines = [
  ['M18 81H302M70 36V115M240 36V115M24 81Q37 123 296 81Q65 4 24 81Z','M24 81Q67 40 296 81'],
  ['M36 30L160 130L284 30M68 30L160 104L252 30M76 48H244M110 70H210M137 91H183','M36 30L160 130L284 30'],
  ['M24 90H296M74 90L116 48H198L240 90M122 90L152 120H226','M74 90L116 48H198L240 90'],
  ['M30 18V128H300M30 60H300M30 128H54V60H300','M30 128H54C69 128 70 18 110 25S146 92 189 68S229 61 295 60'],
  ['M16 68H96M224 68H304M96 44H224V92H96ZM58 56a12 12 0 1 0 .1 0M264 68V122H58V80','M264 68V122H58V80'],
  ['M112 32H208V128H112ZM132 52H188V108H132Z'+Array.from({length:7},(_,i)=>'M94 '+(44+i*12)+'h18m96 0h18M'+(124+i*12)+' 14v18m0 96v18').join(''),'M132 108V52H188V108Z'],
  ['M48 52L160 14L272 52L160 90ZM48 80L160 118L272 80M48 108L160 146L272 108M48 52V108M272 52V108M160 90V146','M48 80L160 118L272 80']
]
function drawing(i) {
  return `<svg class="drawing" viewBox="0 0 320 160" aria-hidden="true"><path d="${lines[i][0]}"/>${i===2?[[36,90],[74,90],[116,48],[198,48],[240,90],[282,90],[152,120],[210,120]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5"/>`).join(''):''}<path class="trace" pathLength="1" d="${lines[i][1]}"/></svg>`
}
$('#statement').textContent=profile.statement
function yearsInAerospace(today = new Date()){
  const [year, month] = profile.careerStart.split('-').map(Number)
  return today.getFullYear() - year - (today.getMonth() + 1 < month ? 1 : 0)
}
const degreeSummary = profile.education.map(([date,degree,school,note]) =>
  `<div><span class="date">${date}</span><div><strong>${degree}</strong><span class="school">${school}</span>${note ? `<span class="study">${note}</span>` : ''}</div></div>`
).join('')
const sections = [
  ['about','About',`<div class="bio"><h3>${profile.about}</h3>${profile.bio.map(p=>`<p>${p}</p>`).join('')}</div><figure><img loading="lazy" src="${profile.photo}" alt="Portrait of Austin Leach"><figcaption id="education" class="degrees" aria-label="Education">${degreeSummary}</figcaption></figure>`],
  ['experience','Experience',`<p class="tenure">${yearsInAerospace()} years in the aerospace industry</p>` + profile.jobs.map(([date,company,title,body])=>`<details><summary><span class="date">${date}</span><strong>${company}</strong><span>${title}</span></summary><p>${body}</p></details>`).join('')],
  ['projects','Projects',`<div class="gallery">${profile.projects.map(([type,title],i)=>`<button data-project="${i}" aria-haspopup="dialog">${drawing(i)}<span>${title||type+' '+add} <i>↗</i></span></button>`).join('')}</div>`],
  ['skills','Skills',profile.skills.map(([group,...skills])=>`<div class="bus"><h3>${group}</h3><ul>${skills.map(skill=>`<li>${skill}</li>`).join('')}</ul></div>`).join('')],
  ['interests','Interests',profile.interests.map((item,i)=>`<button class="string" style="--weight:${3.5-i*.5}px">${item}<svg aria-hidden="true" viewBox="0 0 100 30" preserveAspectRatio="none"><path vector-effect="non-scaling-stroke" d="M0 15H100"/></svg></button>`).join('')],
  ['resume','Résumé',`<h3>Austin Leach</h3>Aerospace engineer<div class="actions"><a class="solid" href="${profile.resume}" target="_blank" rel="noopener">View PDF ↗</a><a download href="${profile.resume}">Download ↓</a></div>`],
  ['contact','Contact',profile.contacts.map(([label,text,url])=>`<div class="contact"><h3>${label}</h3><a href="${url}">${text} ↗</a></div>`).join('')]
]
// Replace the static version only after all templates have been prepared.
document.querySelectorAll('main > .block').forEach(section=>section.remove())
$('#nav').replaceChildren()
for(const [id,title,html] of sections){
  $('#nav').insertAdjacentHTML('beforeend',`<a href="#${id}">${title}</a>`)
  $('main').insertAdjacentHTML('beforeend',`<section id="${id}" class="block"><h2>${title}</h2><div class="body">${html}</div></section>`)
}
const dialog=$('dialog')
document.querySelectorAll('[data-project]').forEach(button=>button.onclick=()=>{
  const i=Number(button.dataset.project)
  const [type,title,text]=profile.projects[i]
  $('#detail').innerHTML=drawing(i)+`<h3 id="projectTitle">${title||type}</h3><p>${text||add}</p>`
  dialog.showModal()
})
$('#close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog && !dialog.matches(':hover'))dialog.close()}
function toggleMenu(open){
  document.body.classList.toggle('open',open)
  $('#menu').setAttribute('aria-expanded',String(open))
  $('#menu').textContent=open?'Close':'Menu'
  $('main').inert=open
}
$('#menu').onclick=()=>toggleMenu(!document.body.classList.contains('open'))
$('header').addEventListener('click',e=>{if(e.target.closest('a'))toggleMenu(false)})
addEventListener('keydown',e=>{
  if(e.key==='Escape' && document.body.classList.contains('open')){toggleMenu(false);$('#menu').focus()}
})
matchMedia('(max-width: 980px)').onchange=()=>toggleMenu(false)
document.body.classList.add('enhanced')
const blocks=[...document.querySelectorAll('.block')]
const links=[...document.querySelectorAll('nav a')]
function activeSection(){
  const index=scrollY+innerHeight>=document.documentElement.scrollHeight-2?blocks.length-1:
    blocks.findLastIndex(b=>b.getBoundingClientRect().top<=innerHeight*.32)
  links.forEach((a,i)=>i===index?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'))
}
addEventListener('scroll',activeSection,{passive:true})
activeSection()
const observer=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
  if(!isIntersecting)return
  if(!reduced.matches)target.animate([{transform:'translateY(14px)',opacity:.55},{transform:'none',opacity:1}],{duration:650,easing:'ease-out'})
  observer.unobserve(target)
}))
blocks.forEach(b=>observer.observe(b))
document.querySelectorAll('.string').forEach((button,i)=>{
  let frame
  function pluck(){
    if(reduced.matches)return
    cancelAnimationFrame(frame)
    const start=performance.now(), path=button.querySelector('path')
    function tick(now){
      const t=(now-start)/1000
      const amp=t<1.1?24*Math.sin(t*(46+i*7))*Math.exp(-4*t):0
      path.setAttribute('d',`M0 15Q50 ${15+amp} 100 15`)
      if(t<1.1)frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
  }
  button.onpointerenter=e=>{if(e.pointerType==='mouse')pluck()}
  button.onclick=pluck
})