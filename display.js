const $ = selector => document.querySelector(selector)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
$('#statement').textContent=profile.statement
$('#home .actions').innerHTML=resumeHTML()
const sections = pageSections()
// Replace the static version only after all templates have been prepared.
document.querySelectorAll('main > .block').forEach(section=>section.remove())
$('#nav').textContent=''
for(const section of sections){
  const [id,title]=section
  $('#nav').insertAdjacentHTML('beforeend',`<a href="#${id}">${title}</a>`)
  $('main').insertAdjacentHTML('beforeend',sectionHTML(section))
}
function toggleMenu(open){
  document.body.classList.toggle('open',open)
  $('#menu').setAttribute('aria-expanded',String(open))
  $('#menu').textContent=open?'Close':'Menu'
  $('main').inert=open
  if(open) $('#nav a').focus()
}
$('#menu').onclick=()=>toggleMenu(!document.body.classList.contains('open'))
$('header').addEventListener('click',e=>{if(e.target.closest('a'))toggleMenu(false)})
addEventListener('keydown',e=>{
  if(!document.body.classList.contains('open'))return
  if(e.key==='Escape'){toggleMenu(false);$('#menu').focus()}
  if(e.key==='Tab'){
    const first=$('.brand'), last=$('#nav a:last-child')
    if(e.shiftKey && document.activeElement===first){e.preventDefault();last.focus()}
    else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus()}
  }
})
const mobile=matchMedia('(max-width: 980px)')
const resetMenu=()=>toggleMenu(false)
if(mobile.addEventListener)mobile.addEventListener('change',resetMenu)
else mobile.addListener(resetMenu)
document.body.classList.add('enhanced')
const blocks=[...document.querySelectorAll('.block')]
const links=[...document.querySelectorAll('nav a')]
function activeSection(){
  let index=blocks.length-1
  if(scrollY+innerHeight<document.documentElement.scrollHeight-2){
    while(index>=0 && blocks[index].getBoundingClientRect().top>innerHeight*.32)index--
  }
  links.forEach((a,i)=>i===index?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'))
}
addEventListener('scroll',activeSection,{passive:true})
addEventListener('resize',activeSection)
activeSection()
if('IntersectionObserver' in window && 'animate' in Element.prototype){
  const observer=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
    if(!isIntersecting)return
    if(!reduced.matches)target.animate([{transform:'translateY(14px)',opacity:.55},{transform:'none',opacity:1}],{duration:650,easing:'ease-out'})
    observer.unobserve(target)
  }))
  blocks.forEach(b=>observer.observe(b))
}
