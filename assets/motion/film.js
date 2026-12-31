// Professional <-> Personal.
//   to Personal:     hero -> dust and fireflies -> thorn name          (Hero_to_Thorn_Name_Transition)
//   to Professional: decay.mp4 itself -> settled dune -> hero          (Austin_Leach_Decay, Dust_to_Hero_Transition)
// The two rebuilt parts keep the clips' own clocks: `t` below is seconds in the source clip.
// Where the live version cannot run, recordings of it play instead (see "which version plays").
;(()=>{
const $=s=>document.querySelector(s), root=document.documentElement, body=document.body
const modes=$('.modes'), [workBtn,lifeBtn]=modes.querySelectorAll('button')
const header=$('header'), nav=$('#nav'), stage=$('.stage'), brand=$('.brand')
const personal=$('#personal'), wordmark=$('.wordmark'), orbit=$('.orbit canvas')
const film=$('#film'), decay=$('#decay'), video=$('#clip'), veil=$('#veil')
const botCanvas=document.createElement('canvas');botCanvas.id='botanical';botCanvas.hidden=true;botCanvas.setAttribute('aria-hidden','true');botCanvas.style.cssText='position:fixed;top:0;left:0;z-index:3;pointer-events:none;width:100vw;height:100vh';film.after(botCanvas)
const botCtx=botCanvas.getContext('2d')
const themeColor=$('meta[name=theme-color]')
const quiet=matchMedia('(prefers-reduced-motion: reduce)')
const FWD={from:.4,to:7}, WIND={from:.8,to:6.05,rate:1.85}, SPAN={fwd:FWD,wind:WIND}
const DECAY={from:.5,to:8.4,blend:.56,rate:2.35}          // seconds in decay.mp4
const LOGO={scale:1.16447,x:59.94,y:-41.70}      // where the artwork sits in the 1920x1080 clip
const F=FILM_DATA, T=THORN_DATA, S=SHADERS
let life=false, run=null, kit=null, raf=0, last=0, making=null, stale=true

ORBIT.paint(orbit); orbit.hidden=false; $('.globe-backup').hidden=true

/* ---------- geometry ---------- */
const compact=()=>innerWidth<=980||innerWidth/innerHeight<=1.1 // same limits as film.css
function frame(){
  const W=innerWidth,H=innerHeight,bar=header.offsetHeight
  const s=Math.min((H-bar)/1080,W/1920)
  return {W,H,bar,s,x:(W-1920*s)/2,y:H-1080*s}
}
function spot(){ // where the 1920x1080 artwork sits so that its logo lands on the resting one
  if(!compact())return frame()
  const w=Math.min(innerWidth*.98,innerHeight*1.5),s=w/(1546*LOGO.scale)
  return {s,x:(innerWidth-w)/2-LOGO.x*s,y:(innerHeight-w*768/1546)/2-LOGO.y*s}
}
// The recordings are the full 1440x900 window, where frame() gives s .73889, x 10.667, y 102.
const TAPE={w:1440,h:900,s:798/1080,x:(1440-1920*798/1080)/2,y:102}
// Edge leaves a reserved scrollbar out of `vw`, so removing the scrollbar would resize everything sized in vw
// and nudge the whole page. Keep the resting page's vw for as long as the scrollbar is away (film.css).
let restVw=innerWidth/100
function measurePage(){
  const on=root.classList.contains('filming');root.classList.remove('filming')
  const probe=document.createElement('i');probe.style.cssText='position:absolute;width:100vw;height:0;visibility:hidden';body.append(probe)
  restVw=probe.getBoundingClientRect().width/100;probe.remove()
  const gutter=innerWidth-body.getBoundingClientRect().width;root.classList.toggle('filming',on)
  root.style.setProperty('--gutter',gutter+'px');root.style.setProperty('--rest-vw',restVw+'px')
  return gutter
}
let gutter=0,deckFrame
function placeMark(){
  gutter=measurePage()
  root.style.setProperty('--film-width',innerWidth+'px')
  const f=spot()
  // Use the clip's coordinate system at both handoffs. Transform native
  // dimensions together to avoid independently rounded CSS box edges.
  const placement=(x,y,s)=>`translate3d(${x}px,${y}px,0) scale(${s})`
  // The film master is slightly taller than the PNG. Register around
  // the flower row, which is already aligned in both sources.
  wordmark.style.transform=placement(f.x+LOGO.x*f.s,f.y+LOGO.y*f.s,LOGO.scale*f.s)
    +' translateY(-0.21px) scaleY(1.001)'
  decay.style.transform=placement(f.x,f.y,f.s)
  const v=f.s/TAPE.s,x=f.x-TAPE.x*v,y=f.y-TAPE.y*v,w=TAPE.w*v,h=TAPE.h*v
  // Match the professional viewport at the ends, then align with the logo while only dust is visible.
  deckFrame={x,y,w,h}
  const edges={'--tx':x+'px','--ty':y+'px','--tw':w+'px','--th':h+'px', // soften only edges that show inside the window
    '--fl':x>1?'3%':'0%','--fr':x+w<innerWidth-1?'3%':'0%','--ft':y>1?'8%':'0%','--fb':y+h<innerHeight-1?'8%':'0%'}
  for(const k in edges)root.style.setProperty(k,edges[k])
}

/* ---------- small helpers ---------- */
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const ss=(a,b,v)=>{const u=clamp((v-a)/(b-a));return u*u*(3-2*u)}
const h2=(x,y)=>{let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296}
function vn(x,y){
  const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v)
  const a=h2(i,j),b=h2(i+1,j),c=h2(i,j+1),d=h2(i+1,j+1)
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v
}
const cloud=(x,y)=>.6*vn(x,y)+.28*vn(x*2.3+7,y*2.3)+.12*vn(x*5.1,y*5.1+3)
function sheet(w,h,readback=true){const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',readback?{willReadFrequently:true}:{})}
async function image(src){const i=new Image();i.src=src;await i.decode();return i}

/* ---------- photograph the live page ---------- */
// The page's own markup and CSS are rendered through an SVG so the first film frame is the live hero.
async function capture(f,css){
  const copy=document.createElement('body')
  copy.className='enhanced has-modes'
  copy.append(header.cloneNode(true),$('#main').cloneNode(false))
  const home=$('#home').cloneNode(true);copy.lastChild.append(home)
  home.querySelectorAll('canvas,img,#personal').forEach(n=>n.remove())
  copy.querySelectorAll('[style]').forEach(n=>n.removeAttribute('style'))
  copy.querySelectorAll('[aria-current]').forEach(n=>n.removeAttribute('aria-current'))
  const style=document.createElement('style')
  style.textContent=$('#site-css').textContent.replace(/:root\{/g,'svg,:root{')+`
    svg,:root{--pad:${5*restVw}px}body{margin:0;width:${innerWidth-gutter}px;background:none!important}*{transition:none!important}
    header,header *{visibility:hidden!important}`+css
  copy.prepend(style)
  const w=innerWidth,xml=new XMLSerializer().serializeToString(copy)
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${f.H}"><foreignObject width="100%" height="100%">${xml}</foreignObject></svg>`
  const img=await image('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg))
  const c=sheet(f.w,f.h,false)
  c.drawImage(img,0,0,w*f.dpr,f.H*f.dpr)
  return c
}

/* ---------- WebGL ---------- */
// Avoid downloading the desktop video on phones.
if(!(innerWidth<=760&&innerHeight>innerWidth)&&!/iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent)){
  video.preload='auto'
  video.src='assets/decay.mp4'
}
const gl=!video.hasAttribute('src')?null:film.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,powerPreference:'high-performance'})
const programs={}, textures={}
let unitQuad
function program(name,vs,fs){
  const p=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(name+': '+gl.getShaderInfoLog(s))
    gl.attachShader(p,s)
  }
  gl.bindAttribLocation(p,0,'q');gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(name+': '+gl.getProgramInfoLog(p))
  const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)
  for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name)}
  programs[name]={p,u}
}
function texture(name,source,{w,h,d,data,nearest,kind,raw}={}){
  if(textures[name])gl.deleteTexture(textures[name])
  const x=textures[name]=gl.createTexture(),target=kind==='volume'?gl.TEXTURE_3D:gl.TEXTURE_2D
  gl.bindTexture(target,x)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!data&&!raw);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,raw?gl.NONE:gl.BROWSER_DEFAULT_WEBGL)
  if(kind==='track')gl.texImage2D(target,0,gl.RG16UI,w,h,0,gl.RG_INTEGER,gl.UNSIGNED_SHORT,data)
  else if(kind==='pair')gl.texImage2D(target,0,gl.RG32F,w,h,0,gl.RG,gl.FLOAT,data)
  else if(kind==='volume')gl.texImage3D(target,0,gl.R8,w,h,d,0,gl.RED,gl.UNSIGNED_BYTE,data)
  else if(data)gl.texImage2D(target,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data)
  else gl.texImage2D(target,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,source)
  const m=nearest||kind==='track'||kind==='pair'?gl.NEAREST:gl.LINEAR
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,m],[gl.TEXTURE_MAG_FILTER,m],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_R,gl.CLAMP_TO_EDGE]])gl.texParameteri(target,k,v)
}
function geometry(name,prog,list,count){
  const old=kit.geo[name];if(old){gl.deleteVertexArray(old.vao);old.buffers.forEach(b=>gl.deleteBuffer(b))}
  const vao=gl.createVertexArray(),buffers=[];gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,unitQuad);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
  const shared=new Map()
  for(const [attr,size,data,stride=0,offset=0] of list){
    const at=gl.getAttribLocation(programs[prog].p,attr);if(at<0)continue
    let b=shared.get(data);const type=data instanceof Uint8Array?gl.UNSIGNED_BYTE:gl.FLOAT
    if(!b){b=gl.createBuffer();shared.set(data,b);buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)}
    gl.bindBuffer(gl.ARRAY_BUFFER,b)
    gl.enableVertexAttribArray(at)
    if(data instanceof Uint32Array)gl.vertexAttribIPointer(at,size,gl.UNSIGNED_INT,stride,offset)
    else gl.vertexAttribPointer(at,size,type,type===gl.UNSIGNED_BYTE,stride,offset)
    gl.vertexAttribDivisor(at,1)
  }
  gl.bindVertexArray(null)
  kit.geo[name]={vao,buffers,count}
}
function use(name,values,maps={}){
  const {p,u}=programs[name];gl.useProgram(p)
  for(const [k,v] of Object.entries({...kit.uniforms,...values})){
    if(!u[k])continue
    if(Array.isArray(v))gl['uniform'+v.length+'f'](u[k],...v)
    else gl.uniform1f(u[k],v)
  }
  let slot=0
  for(const [k,v] of Object.entries(maps)){
    if(!u[k])continue
    gl.activeTexture(gl.TEXTURE0+slot);gl.bindTexture(v==='landing'?gl.TEXTURE_3D:gl.TEXTURE_2D,textures[v]||null);gl.uniform1i(u[k],slot++)
  }
}
function drawSet(name){
  const g=name?kit.geo[name]:{vao:kit.plain,count:0}
  gl.bindVertexArray(g.vao)
  if(g.count)gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,g.count)
  else gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
}
function startGL(){
  if(!gl)throw new Error('WebGL 2 is not available')
  unitQuad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,unitQuad)
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW)
  for(const [name,vs,fs] of [['scene','quad','scene'],['sand','quad','sand'],['fall','fall','grainFrag'],['travel','travel','grainFrag'],['count','count','countFrag'],
    ['blur','quad','blur'],['veil','quad','veil'],['fire','fire','fireFrag'],['thorn','thornVert','thornFrag'],['petal','petalVert','petalFrag'],['bud','budVert','budFrag'],['jet','jetVert','jetFrag']])program(name,S[vs],S[fs])
}

/* ---------- build everything for this window size ---------- */
// The simulation runs in a worker; file:// pages may only start one from a blob.
function runSimulation(input){
  return new Promise((done,fail)=>{
    try{
      const code=`const window=self;window.simulate=${window.simulate};onmessage=e=>{const o=simulate(e.data),b=[];
        const walk=v=>{if(ArrayBuffer.isView(v))b.push(v.buffer);else if(v&&typeof v==='object')Object.values(v).forEach(walk)};walk(o);postMessage(o,b)}`
      const w=new Worker(URL.createObjectURL(new Blob([code],{type:'text/javascript'})))
      w.onmessage=e=>{done(e.data);w.terminate()}
      w.onerror=e=>{w.terminate();console.warn('Worker unavailable, simulating on the page.',e.message);try{done(window.simulate(input))}catch(err){fail(err)}}
      w.postMessage(input)
    }catch(e){try{done(window.simulate(input))}catch(e2){fail(e2)}}
  })
}
let assets,job=0
async function prepare(){
  const mine=++job
  await document.fonts.ready
  assets??=await Promise.all([wordmark.querySelector('img').src,F.dune,T.growth,T.petalAtlas].map(image)).then(async a=>{await BOTANICAL_FX.warm();return a})
  const [logo,duneImg,growthImg,petalImg]=assets
  if(!programs.scene)startGL()
  const f=frame()
  f.dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(5.2e6/(f.W*f.H)))
  f.w=Math.round(f.W*f.dpr);f.h=Math.round(f.H*f.dpr)
  // Measure the professional layout even if the personal view is showing.
  const was=body.className,wide=root.classList.contains('filming')
  root.classList.remove('filming')
  body.classList.remove('personal','switching')
  const y=scrollY,box=e=>{const b=e.getBoundingClientRect(),d=e.closest('header')?0:y;return{l:b.left,t:b.top+d,r:b.right,b:b.bottom+d,w:b.width,h:b.height}}
  const o=box(orbit),nameBox=box($('.stage h1')),line2=box($('.stage h1').lastElementChild).t,say=box($('#statement')),act=box($('.actions'))
  body.className=was;root.classList.toggle('filming',wide)
  const k=Math.min(o.w/1320,o.h/1400),ox=o.l+(o.w-1320*k)/2,oy=o.t+(o.h-1400*k)/2
  const at=(x,y)=>[ox+(x+10)*2*k,oy+y*2*k]
  const [gx,gy]=at(ORBIT.cx,ORBIT.cy),gr=ORBIT.R*2*k,sat=at(ORBIT.sx,ORBIT.sy)
  // In the clips the globe's radius is 486 screenshot px = 443.3 clip px. That fixes the scale of everything else.
  const K=1080/1184,scale=gr/(486*K),SW=Math.ceil(f.W/scale),SH=Math.ceil(f.H/scale)

  const ink=await capture(f,'body,header,.stage{background:none!important}header{border-color:transparent!important}.guides{visibility:hidden}')
  // Match the pixel-snapped edges of the displayed canvas.
  const snapEdge=x=>Math.round(x)
  const x0=snapEdge(ox),y0=snapEdge(oy),x1=snapEdge(ox+1320*k),y1=snapEdge(oy+1400*k)
  const put=(c,name)=>c.drawImage(ORBIT.layers[name],x0*f.w/f.W,y0*f.h/f.H,
    (x1-x0)*f.w/f.W,(y1-y0)*f.h/f.H)
  const plate=name=>{const c=sheet(f.w,f.h);put(c,name);return c}
  const land=plate('land'),satellite=plate('satellite'),ships=plate('ships'),jets=plate('jets')

  /* Cut the hero into the clip's 2x2 grains. Orbit elements read HERO's exact birth/land clocks. */
  const cell=2*scale*f.dpr,cw=Math.ceil(f.w/cell)+1,ch=Math.ceil(f.h/cell)+1
  const kind=new Uint8Array(cw*ch),lum=new Float32Array(cw*ch),num=new Uint8Array(cw*ch),tint=new Uint8Array(cw*ch*3)
  const LAND=1,COPY=2,SAT=3,SHIP=4,JET=5,BOX=6
  const colX=new Int32Array(f.w);for(let x=0;x<f.w;x++)colX[x]=(x+.5)/cell|0
  for(const [c,id] of [[land,LAND],[ink,COPY],[ships,SHIP],[satellite,SAT],[jets,JET]]){
    const d=c.getImageData(0,0,f.w,f.h).data
    for(let py=0,p=0;py<f.h;py++){
      const row=((py+.5)/cell|0)*cw
      for(let px=0;px<f.w;px++,p+=4){
        const i=row+colX[px];if(id===LAND)num[i]++
        const a=d[p+3];if(!a)continue
        const r=d[p]*a/255,g=d[p+1]*a/255,b=d[p+2]*a/255
        kind[i]=id===COPY&&py<f.bar*f.dpr?BOX:id;lum[i]+=Math.max(r,g,b)
        if(r>tint[i*3])tint[i*3]=r;if(g>tint[i*3+1])tint[i*3+1]=g;if(b>tint[i*3+2])tint[i*3+2]=b
      }
    }
  }
  const ow=Math.max(1,x1-x0),oh=Math.max(1,y1-y0)
  const arrivals=new Uint8Array(cw*ch*4).fill(255)
  const src=[],srcInk=[],hero=[],heroInk=[],heroKind=[]
  for(let cy=0,i=0;cy<ch;cy++)for(let cx=0;cx<cw;cx++,i++){
    const id=kind[i];if(!id)continue
    const X=cx*2+1,Y=cy*2+1,x=X*scale,yy=Y*scale        // clip px, css px
    const u=h2(cx+37,cy+71),u2=h2(cx+911,cy+37)
    const nz=.47*(vn(X/50,Y/50)-.5)+.22*(vn(X/14+40,Y/14)-.5)+.16*u
    const xn=clamp((x-nameBox.l)/nameBox.w),yn=(yy-nameBox.t)/nameBox.h
    let out,back,flight=0
    const heroId=id===LAND?HERO.LAND:id===SHIP?HERO.SHIP:id===SAT?HERO.SAT:id===JET?HERO.JET:0
    if(heroId){
      const ht=HERO.timeAt((x-x0)*HERO.W/ow,(yy-y0)*HERO.H/oh,heroId)
      out=ht.out;back=ht.back
      if(id===JET)flight=2
      else if(id===SAT)flight=3
    }else if(id===COPY){                                  // the statement and buttons continue the name's own ramp
      const sx=60+990*xn
      out=.95+.55*(1-yn)+.12*Math.sin(sx/170)+nz
      back=3.35+.95*sx/1184+(yy>line2?.32:0)+(yy>nameBox.b?.16:0)+(yy>act.t-2?.12:0)-.16+.44*u2
      const tick=Math.round(clamp(back/8)*65534)
      arrivals[i*4+2]=tick>>8;arrivals[i*4+3]=tick&255
      flight=1
    }else{                                                // BOX (header brand)
      const v=450
      out=1.3+.35*(900-v)/500+nz;back=4+.45*u2;flight=3
    }
    out=Math.max(out,.85)
    if(lum[i]/num[i]<=72)continue                         // prep.py: a grain needs a mean brightness over 72
    const rgb=[tint[i*3],tint[i*3+1],tint[i*3+2],255]
    if(id!==JET){src.push(X,Y,out);srcInk.push(...rgb)}
    hero.push(X,Y,back);heroInk.push(...rgb);heroKind.push(flight)
  }

  /* Thorn targets: every solid pixel of the artwork, with its geodesic growth time. */
  const mk={x:f.x+LOGO.x*f.s,y:f.y+LOGO.y*f.s,k:LOGO.scale*f.s}
  const g=sheet(1546,768);g.drawImage(growthImg,0,0)
  const gd=g.getImageData(0,0,1546,768).data,dst=[]
  // gr.c draws every grain in the pile into the artwork, so there are as many targets as grains.
  const spots=[];for(let p=0;p<1546*768;p++)if(gd[p*4+2]>=153)spots.push(p)
  for(let n=0,all=src.length>>1;n<all;n++){
    const s=spots[(n*.61803398875%1)*spots.length|0],i=s%1546,j=s/1546|0,p=s*4
    dst.push((mk.x+(i+h2(n,1))*mk.k)/scale,(mk.y+(j+h2(n,2))*mk.k)/scale,(gd[p]*256+gd[p+1])/65535*8)
  }

  /* The settled dune from decay.mp4, in clip px. */
  const dune=sheet(1920,200);dune.drawImage(duneImg,0,0)
  const dd=dune.getImageData(0,0,1920,200),px=dd.data,palette=[]
  for(let x=0;x<1920;x++){
    const h=F.profile[x>>2]
    for(let j=0;j<200;j++){
      const p=(j*1920+x)*4,up=200-j,away=Math.max(Math.abs(px[p]-34),Math.abs(px[p+1]-63),Math.abs(px[p+2]-50))
      px[p+3]=up<=h-1?255:clamp((away-6)/20)*255
      if(up<=h-1&&up>h-29&&h2(x,j)<.35)palette.push(px[p],px[p+1],px[p+2])
    }
  }
  dune.putImageData(dd,0,0)
  // Height above the floor smoothed into 40px intervals from decay.mp4 at 8.95s.
  const crest=[0,0,0,0,0,0,0,4,20,16,3,3,18,42,60,78,96,101,91,82,63,38,20,5,0,6,17,21,24,42,58,73,84,78,70,61,56,74,86,100,102,84,62,40,19,4,3,6,0]
  const duneTop=Float32Array.from({length:SW},(_,x)=>{
    const u=((x+.5)*scale-f.x)/(40*f.s),i=Math.floor(u)
    if(i<0||i>=48)return 0
    const a=u-i
    return ((1-a)*crest[i]+a*crest[i+1]+1.5*h2(x,7))*f.s/scale
  })
  const speck=new Uint8Array(512*256*4)
  for(let i=0;i<512*256;i++){const j=(h2(i,3)*palette.length/3|0)*3;speck.set([palette[j],palette[j+1],palette[j+2],255],i*4)}

  const film3=await runSimulation({W:SW,H:SH,seed:88172645,globe:[gx/scale,gy/scale],duneTop,duneRGB:new Uint8Array(palette),
    src:new Float32Array(src),ink:new Uint8Array(srcInk),dst:new Float32Array(dst),
    hero:new Float32Array(hero),heroInk:new Uint8Array(heroInk),heroKind:new Uint8Array(heroKind)})
  if(mine!==job)return

  kit={f,geo:kit?.geo||{},plain:kit?.plain}
  if(!kit.plain){
    kit.plain=gl.createVertexArray();gl.bindVertexArray(kit.plain);gl.bindBuffer(gl.ARRAY_BUFFER,unitQuad)
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindVertexArray(null)
  }
  film.width=f.w;film.height=f.h
  texture('ink',ink.canvas)
  texture('clock',0,{w:cw,h:ch,data:arrivals,nearest:true})
  texture('dune',dune.canvas)
  texture('speck',0,{w:512,h:256,data:speck,nearest:true})
  const {fall,grow,pile,haze,wind,sky}=film3
  // The movie supplies the buildup. Follow the remaining wind grains during lift.
  const heights=new Float32Array(150*SW)
  for(let i=0;i<heights.length;i++)heights[i]=sky.data[2*i]
  kit.floor={heights,SW,SH}
  texture('track',0,{w:2048,h:fall.rows,data:fall.track,kind:'track'})
  texture('pile',0,{w:SW,h:pile.frames,data:pile.data,kind:'pair'})
  texture('sky',0,{w:SW,h:sky.frames,data:sky.data,kind:'pair'})
  texture('landing',0,{w:haze.w,h:haze.h,d:haze.frames,data:haze.data,kind:'volume'})
  // Match the resting <img>: let the browser scale the artwork to its on-screen size first.
  const lw=Math.round(1546*mk.k*f.dpr),lh=Math.round(768*mk.k*f.dpr),lc=sheet(lw,lh)
  lc.imageSmoothingQuality='high';lc.drawImage(logo,0,0,lw,lh);texture('logo',lc.canvas)
  texture('growth',growthImg,{raw:true});texture('petals',petalImg,{raw:true});texture('sprites',ORBIT.jetSprites)
  veilTarget(Math.ceil(SW/4),Math.ceil(SH/4))

  geometry('fall','fall',[['meta',3,fall.meta],['release',1,fall.release],['c0',4,fall.c0],['c1',4,fall.c1]],fall.count)
  // path rows hold: x0 y0 x1 y1 | x2 y2 x3 y3 | release arrival phase kind
  for(const [n,s] of [['grow',grow],['wind',wind]])geometry(n,'travel',[['pathA',4,s.path,48,0],['pathB',4,s.path,48,16],['when',4,s.path,48,32],['c0',4,s.c0],['c1',4,s.c1]],s.count)

  const {sp,s0}=sparkPaths(at,sat,k,scale,SH,mk)
  geometry('fire','fire',[['pathA',4,sp,48,0],['pathB',4,sp,48,16],['when',4,sp,48,32]],432)
  geometry('bud','bud',[['bloom',4,new Float32Array(Math.max(1,T.flowers.length)*4)],['opens',1,new Float32Array(Math.max(1,T.flowers.length))]],0)
  geometry('petal','petal',[['petal',4,new Float32Array(4)],['bloom',4,new Float32Array(4)],['index',1,new Float32Array(1)]],0)

  kit.uniforms={view:[f.W,f.H],stage:[f.W/scale,f.H/scale],scale,dpr:f.dpr,clip:[f.x,f.y,f.s],globe:[gx/scale,gy/scale,gr/scale],cell,sat:s0,barY:f.bar-1,
    logoRect:[mk.x,mk.y,mk.k,0],mh:wind.mh,hazeTop:haze.top,hazeRows:haze.h}
  // leaves_at from timing.json: upper 0.72, right 0.82, lower 0.92
  kit.jets=ORBIT.jets.map(([x,y],i)=>{const p=at(x,y);return{x:p[0],y:p[1],i,at:[.82,.72,.92][i]}})
  kit.k=k;kit.scale=scale;kit.frames={pile:pile.frames,sky:sky.frames,haze:haze.frames}
  kit.counts={scale:+scale.toFixed(3),falling:fall.count,uptake:grow.count+'/'+grow.wanted,wind:wind.count,page:heroKind.length,drift:wind.EXTRA,keys:fall.rows*2048}
  stale=false
  // Compile and upload before the first click, without touching the visible page.
  paint('fwd',0);paint('fwd',2.5);paint('fwd',6);paint('wind',2);gl.finish()
  if(gl.isContextLost()){stale=true;throw new Error('Graphics context lost')}
}
async function ready(){ // a resize during preparation makes the result stale, so go round again
  while(stale||!kit)await(making??=prepare().catch(e=>{broken=String(e?.message||e);throw e}).finally(()=>making=null))
}

/* ---------- one frame ---------- */
let blurA,blurB
function veilTarget(w,h){ // small float buffers for the haze; skipped where the GPU cannot blend them
  for(const b of [blurA,blurB])if(b){gl.deleteTexture(b.tex);gl.deleteFramebuffer(b.fb)}
  blurA=blurB=null
  if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))return
  const make=()=>{
    const tex=gl.createTexture(),fb=gl.createFramebuffer()
    gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,w,h)
    for(const [a,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,v)
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
    return{tex,fb,w,h}
  }
  blurA=make();blurB=make();textures.countsA=blurA.tex;textures.countsB=blurB.tex
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
}
function paint(part,t,extra={}){
  const fwd=part==='fwd'?1:0
  Object.assign(kit.uniforms,{t,fwd,green:extra.green||0,glow:extra.glow??1,windPass:extra.windPass||0})
  const over=()=>{gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)}
  const hazy=!fwd&&blurA&&t>.8&&t<6
  if(hazy){
    gl.bindFramebuffer(gl.FRAMEBUFFER,blurA.fb);gl.viewport(0,0,blurA.w,blurA.h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);use('count',{});gl.bindVertexArray(kit.geo.wind.vao);gl.drawArraysInstanced(gl.POINTS,0,1,kit.geo.wind.count)
    gl.disable(gl.BLEND)
    gl.bindFramebuffer(gl.FRAMEBUFFER,blurB.fb);use('blur',{dir:[1/blurA.w,0]},{counts:'countsA'});drawSet()
    gl.bindFramebuffer(gl.FRAMEBUFFER,blurA.fb);use('blur',{dir:[0,1/blurA.h]},{counts:'countsB'});drawSet()
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  }
  gl.viewport(0,0,film.width,film.height)
  gl.clearColor(0,0,0,0)
  gl.clear(gl.COLOR_BUFFER_BIT)
  over()
  if(fwd){ // transparent alpha effects only; the native orbit canvas owns all static hero art
    // The lower half of the fallback contains just the falling grains, uptake, floor and haze.
    if(extra.ash){
      if(t>.8){use('fall',{},{track:'track'});drawSet('fall')}
      if(t>1){use('travel',{});drawSet('grow')}
      if(t>.8){use('sand',{frames:kit.frames.pile},{skyline:'pile',duneTex:'dune',speck:'speck'});drawSet()}
      if(t>.8){use('veil',{frames:kit.frames.haze},{landing:'landing',counts:'countsA'});drawSet()}
      return
    }
    if(t>2.7){use('thorn',{finish:0},{growth:'growth',logo:'logo'});drawSet()}
    if(!extra.particlesOnly&&t>.8){use('fall',{},{track:'track'});drawSet('fall')}
    if(!extra.particlesOnly&&t>1){use('travel',{});drawSet('grow')}
    if(!extra.particlesOnly){
      flyJets(t)
      if(t>.8){use('sand',{frames:kit.frames.pile},{skyline:'pile',duneTex:'dune',speck:'speck'});drawSet()}
    }
    // Flower-only revision: draw the 5 new flowers + 2 leaves unfurling anchored to their stems on botCanvas
    if(t<7){use('fire',{});drawSet('fire')}
    if(!extra.particlesOnly&&t>.8){use('veil',{frames:kit.frames.haze},{landing:'landing',counts:'countsA'});drawSet()}
    const finish=ss(6.62,6.95,t)
    if(finish){use('thorn',{finish},{growth:'growth',logo:'logo'});drawSet()}
  }else if(t<6.4){ // dune, lifting grains and ambient wind haze on transparent alpha
    if(!extra.particlesOnly&&t>=3.15){use('scene',{},{ink:'ink',clock:'clock'});drawSet()}
    use('travel',{});drawSet('wind')
    if(hazy){use('veil',{},{landing:'landing',counts:'countsA'});drawSet()}
  }
}
function flyJets(t){
  if(t<=HERO.TIMES.fwdJetHide)return
  const hx=.903,hy=-.43
  for(const j of [kit.jets[2],kit.jets[0],kit.jets[1]]){
    const a=t-j.at;if(a>1.6)continue
    const go=b=>{b=Math.max(0,b);const d=60*b+1050*b*b*b+330*b*b;return[(hx*d)*kit.scale,(hy*d-40*b*b)*kit.scale]}
    const p=go(a),p0=go(a-.0168) // nine exposures, 2.1 ms apart
    const size=1+.32*ss(0,1,a),bank=-.10*ss(0,.8,a)
    use('jet',{jet:[j.x+p[0],j.y+p[1],90*kit.k,j.i],pose:[p[0]-p0[0],p[1]-p0[1],size,bank]},{sprite:'sprites'});drawSet()
  }
}
function drawBotanical(part,t,extra={}){
  if(part!=='fwd'||extra.ash||extra.particlesOnly||!kit||t<4.25||t>=6.96){
    if(!botCanvas.hidden){botCtx.clearRect(0,0,botCanvas.width,botCanvas.height);botCanvas.hidden=true}
    return
  }
  const f=kit.f,dpr=f.dpr,bw=f.w,bh=f.h
  if(botCanvas.width!==bw||botCanvas.height!==bh){botCanvas.width=bw;botCanvas.height=bh}
  botCanvas.style.width=f.W+'px';botCanvas.style.height=f.H+'px'
  botCtx.setTransform(dpr,0,0,dpr,0,0)
  botCtx.clearRect(0,0,f.W,f.H)
  const [mx,my,mk]=kit.uniforms.logoRect
  const finish=ss(6.62,6.95,t)
  botCtx.globalAlpha=1-finish
  BOTANICAL_FX.drawForward(botCtx,t,mx,my-0.21,mk,mk*1.001,true)
  botCtx.globalAlpha=1
  botCanvas.hidden=false
}
function draw(part,t,extra={}){
  paint(part,t,extra)
  drawBotanical(part,t,extra)
  mood(part,t,extra)
}
function mood(part,t,extra={}){ // page colour and navigation that go with this moment
  const fwd=part==='fwd',bg=fwd?Math.max(extra.green||0,ss(0,1,(t-2.75)/1.15)):1-ss(0,1,(t-1.3)/1.25)
  const colour=`rgb(${[34,63,50].map(c=>Math.round(13+(c-13)*bg))})`
  root.style.backgroundColor=body.style.backgroundColor=colour
  body.classList.toggle('on-green',bg>.5)
  // Keep one header throughout. Neither the video nor the canvas owns its pixels.
  const visibility=fwd?1-ss(.75,1.1,t):ss(4.9,5.4,t)
  header.style.backgroundColor=colour
  header.style.borderBottomColor='rgba(46,47,48,'+visibility+')'
  brand.style.opacity=nav.style.opacity=visibility
  return colour
}

/* ---------- decay.mp4 ---------- */
const reel=decay.getContext('2d',{alpha:true})
// On portrait screens there is more air below the name. Separate the
// bright petals from the ash so their flight gets longer, not their shape.
let strip,blockedStrip=false
function portraitFall(w,h,bottom){
  if(blockedStrip)return false
  const W=640,H=132,top=654
  strip??=sheet(W,H)
  strip.drawImage(video,0,top,1920,3*H,0,0,W,H)
  let frame
  try{frame=strip.getImageData(0,0,W,H)}catch{blockedStrip=true;return false}
  const data=frame.data,boxes=[]
  for(let i=0;i<W*H;i++){
    if(data[i*4]<208)continue
    let l=W,r=0,a=H,b=0,n=0
    const stack=[i]
    while(stack.length){
      const j=stack.pop()
      if(!(data[j*4]>=193))continue
      data[j*4]=0
      const x=j%W,y=Math.floor(j/W)
      l=Math.min(x,l);r=Math.max(x,r);a=Math.min(y,a);b=Math.max(y,b);n++
      stack.push(j-W,j+W)
      if(x)stack.push(j-1)
      if(x+1<W)stack.push(j+1)
    }
    const cy=top+(a+b+1)*1.5
    if(n>=6&&cy>710&&cy<1008)boxes.push([l-2,a-2,r-l+5,b-a+5,cy])
  }
  strip.fillStyle='#223f2f'
  for(const [x,y,bw,bh] of boxes)strip.fillRect(x,y,bw,bh)
  const scale=w/1920,extra=bottom-h
  // The upper and lower strips retain their original scale, including
  // the settled petals and the pile at the very bottom.
  const lo=Math.round(864*scale),hi=Math.round(930*scale)+extra
  reel.drawImage(strip.canvas,0,0,W,70,0,Math.round(top*scale),w,lo-Math.round(top*scale))
  reel.drawImage(strip.canvas,0,70,W,22,0,lo,w,hi-lo)
  reel.drawImage(strip.canvas,0,92,W,40,0,hi,w,bottom-hi-Math.round(30*scale))
  reel.drawImage(video,0,1050,1920,30,0,bottom-Math.round(30*scale),w,Math.round(30*scale))
  for(const [x,y,bw,bh,cy] of boxes){
    const offset=extra*ss(710,1008,cy)
    reel.drawImage(video,x*3,top+y*3,bw*3,bh*3,x*3*scale,(top+y*3)*scale+offset,bw*3*scale,bh*3*scale)
  }
  return true
}
// Retain the exact resting DOM pixels until each local part begins to decay.
const reveal=document.createElement('canvas')
reveal.width=480;reveal.height=270
const mask=reveal.getContext('2d')
function revealClip(t,w,bottom){
  if(t>=4.65)return
  if(t<.87){reel.clearRect(0,0,w,bottom);return}
  mask.clearRect(0,0,480,270)
  // Open soft windows at the flower heads before each first petal drops.
  for(const item of BOTANICAL_DATA.items){
    const leaf=item.type==='leaf'
    const parts=leaf?[{sx:.5,sy:.5,fallsAt:item.decayStart}]:item.petals
    for(const part of parts){
      const age=t-part.fallsAt
      if(age<-.04)continue
      const x=(LOGO.x+(item.x+part.sx*item.w)*LOGO.scale)/4
      const y=(LOGO.y+(item.y+part.sy*item.h)*LOGO.scale)/4
      const radius=leaf?38+age*29:11+Math.max(0,age)*30
      const grad=mask.createRadialGradient(x,y,radius*.62,x,y,radius)
      grad.addColorStop(0,'black');grad.addColorStop(1,'transparent')
      mask.globalAlpha=ss(-.04,leaf ? .15 : .09,age);mask.fillStyle=grad;mask.fillRect(0,0,480,270)
      // Include the downward path as a petal accelerates past its source.
      if(age>.2){
        mask.globalAlpha=ss(.2,.45,age)
        const r=radius*.9
        const trail=mask.createLinearGradient(x-r,0,x+r,0)
        trail.addColorStop(0,'transparent');trail.addColorStop(.22,'black')
        trail.addColorStop(.78,'black');trail.addColorStop(1,'transparent')
        mask.fillStyle=trail;mask.fillRect(x-r,y,2*r,270-y)
      }
    }
  }
  // Hand the underlying black stems and roots to the ash wave progressively.
  mask.globalAlpha=1
  const edge=590-740*clamp((t-1.7)/2.95)
  const grad=mask.createLinearGradient(edge-100,0,edge+70,0)
  grad.addColorStop(0,'transparent');grad.addColorStop(1,'black')
  mask.fillStyle=grad;mask.fillRect(0,0,480,270)
  reel.save();reel.globalCompositeOperation='destination-in'
  reel.drawImage(reveal,0,0,w,bottom);reel.restore()
}
function clipLayout(f,t){
  const w=Math.round(1920*Math.min(1,f.s*Math.min(devicePixelRatio||1,2))),h=Math.round(w*9/16)
  const height=Math.max(1080,(innerHeight-f.y)/f.s),bottom=Math.round(height*w/1920)
  const u=w/1920,k=LOGO.scale*u,lx=LOGO.x*u,ly=LOGO.y*u
  const groundYAt=(x,when=t)=>{
    const pos=clamp(x/u/4,0,F.profile.length-1)
    const ix=Math.floor(pos),next=Math.min(ix+1,F.profile.length-1)
    const pile=F.profile[ix]+(F.profile[next]-F.profile[ix])*(pos-ix)
    return Math.max(h,bottom)-pile*ss(3.8,8.4,when)*u
  }
  return {w,h,height,bottom,u,k,lx,ly,groundYAt}
}
function drawClip(){
  const t=video.currentTime
  const {w,h,height,bottom,u,k,lx,ly,groundYAt}=clipLayout(spot(),t)
  if(decay.width!==w||decay.height!==bottom){decay.width=w;decay.height=bottom}
  decay.style.height=height+'px'
  reel.imageSmoothingQuality='high'
  // Keep the original local impacts and pile. Tall windows extend only
  // the falling column, keeping the last 150px at their native scale.
  reel.globalCompositeOperation='copy'
  reel.drawImage(video,0,0,w,h)
  reel.globalCompositeOperation='source-over'
  let extend=0
  if(bottom>h){
    const cut=Math.round(h*.8),foot=Math.round(h*150/1080)
    extend=bottom-h
    reel.fillStyle='#223f2f';reel.fillRect(0,h,w,bottom-h)
    if(extend){
      reel.drawImage(video,0,cut*1080/h,1920,930-cut*1080/h,0,cut,w,h-foot-cut+extend)
      reel.drawImage(video,0,930,1920,150,0,h-foot+extend,w,foot)
    }
  }
  // Flower-only revision: remove ONLY old daisies & falling petals from the decoded decay.mp4 frame, preserving all ash/dust/dune/haze.
  if(BOTANICAL_FX.ready)BOTANICAL_FX.cleanDecayFrame(reel,w,h,t,groundYAt)
  reel.globalCompositeOperation='lighter';reel.fillStyle='rgb(0,0,3)';reel.fillRect(0,0,w,bottom)
  reel.globalCompositeOperation='source-over'
  if(BOTANICAL_FX.ready){
    BOTANICAL_FX.drawDecay(reel,t,lx,ly-.21*k,k,k*1.001,groundYAt,u,w,true)
    revealClip(t,w,bottom)
  }
}
function still(part,t,extra={},over=1){ // keep one film frame underneath while the next part fades in
  decay.style.height="1080px"
  const bg=mood(part,t,extra)
  paint(part,t,extra);gl.finish()
  if(over===1){decay.width=Math.round(1920*kit.f.s*kit.f.dpr);decay.height=Math.round(1080*kit.f.s*kit.f.dpr)}
  // Turned around mid-crossfade (over < 1): keep the mix that is on screen.
  reel.globalCompositeOperation='source-over';reel.globalAlpha=over
  reel.fillStyle=bg;reel.fillRect(0,0,decay.width,decay.height)
  reel.drawImage(film,-kit.f.x*kit.f.dpr,-kit.f.y*kit.f.dpr)
  reel.globalAlpha=1
  decay.hidden=false;decay.style.opacity=1;film.style.opacity=0
}
// The film is transparent, so the frame underneath has to leave at the same rate as the film arrives.
function cross(over){film.style.opacity=over;botCanvas.style.opacity=over;decay.style.opacity=1-over;if(over===1)decay.hidden=true}
function cue(){if(!video.hasAttribute('src'))return;video.pause();if(Math.abs(video.currentTime-DECAY.from)>.02)video.currentTime=DECAY.from}

/* ---------- the recorded version ---------- */
// The deck covers the window in the film's own background colour, so a clip of any shape sits on it without bars.
const deck=document.createElement('div'), tapes={}
deck.id='deck';deck.hidden=true;deck.setAttribute('aria-hidden','true');veil.before(deck)
function tape(kind){
  if(tapes[kind]){if(tapes[kind].error)tapes[kind].load();return tapes[kind]}
  const video=document.createElement('video')
  video.muted=video.playsInline=true;video.preload='auto'
  if(kind==='fwd')video.src='assets/motion/forward.webm?v=77a1f0707947'
  else video.src='assets/motion/wind.webm'
  deck.append(video)
  return tapes[kind]=video
}
function roll(kind,at=0,ground=false){ // ground: cover the page at once, because the live picture is gone
  field.hidden=true
  const clip=tape(kind)
  clip.playbackRate=kind==='wind'?WIND.rate:1
  for(const v of Object.values(tapes)){v.pause();v.style.opacity=0}
  if(Math.abs(clip.currentTime-at)>.02)clip.currentTime=at
  root.classList.add('filming');stage.inert=nav.inert=true
  const mine=run={kind,dir:1,tape:clip,t:SPAN[kind].from+at,seen:clip.currentTime,stuck:0,show:ground?1:0}
  root.dataset.playing='recorded'
  if(ground){brand.style.opacity=0;deck.style.backgroundColor=kind==='fwd'?'transparent':mood(kind,run.t);coverPage();showLayers(run.t,kind==='fwd')}
  deck.style.opacity=run.show;deck.hidden=false
  clip.play().catch(e=>{if(run===mine)failTape(e)})
  last=0;loop()
}
// Crossfade directly between the page and the decoded frame. Never dip to black.
// The fallback video contains only airborne particles, jets and the thorn
// animation. The page owns all stationary artwork, at its actual dimensions.
const below=[...document.querySelectorAll('main>.block')]
const intro=$('.intro'), guides=$('.guides')
// The upper pass registers to the logo; the lower pass is always fixed to the viewport.
const field=document.createElement('canvas'),fieldCtx=field.getContext('2d')
field.style.cssText='position:absolute;inset:0;width:100%;height:100%'
deck.append(field)
// One floor stays pinned to the viewport while decay gives way to wind.
const bed=document.createElement('canvas'),bedCtx=bed.getContext('2d')
bed.hidden=true;bed.setAttribute('aria-hidden','true')
bed.style.cssText='position:fixed;left:0;bottom:0;width:var(--film-width);z-index:3;pointer-events:none'
veil.before(bed)
function sparkPaths(at,sat,k,scale,SH,mk){
  const ends=ORBIT.targets.map(([x,y,p])=>{const a=Math.atan2(y-ORBIT.sy,x-ORBIT.sx);return at(x-p*Math.cos(a),y-p*Math.sin(a))}).map(e=>[e[0]/scale,e[1]/scale])
  const s0=[sat[0]/scale,sat[1]/scale],len=ends.map(e=>Math.hypot(e[0]-s0[0],e[1]-s0[1])),total=len[0]+len[1]+len[2],sparks=[]
  const maxLinkSim=Math.max(1,HERO.maxLink()*k/scale)
  for(let i=0;i<432;i++){
    const r=n=>h2(i*7+3,n*13+1),q=r(1)*total,n=q<len[0]?0:q<len[0]+len[1]?1:2,e=ends[n],m=.05+.95*r(2)
    const x0=s0[0]+(e[0]-s0[0])*m+(r(3)-.5)*4,y0=s0[1]+(e[1]-s0[1])*m+(r(4)-.5)*4,fl=T.flowers[i%T.flowers.length]
    const fx=(mk.x+fl[0]*mk.k)/scale,fy=(mk.y+fl[1]*mk.k)/scale,rr=fl[2]*mk.k/scale*Math.sqrt(r(5))*.8,a=r(6)*6.283,b=r(7)*6.283,R2=30+420*r(8)
    sparks.push(x0,y0,x0+(r(9)-.35)*900,y0+(300+900*r(10))*SH/1920,fx+rr*Math.cos(a)+R2*Math.cos(b),fy+rr*Math.sin(a)+R2*Math.sin(b),fx+rr*Math.cos(a),fy+rr*Math.sin(a),
      .50+.45*clamp(Math.hypot(x0-s0[0],y0-s0[1])/maxLinkSim),fl[4]+.02+.22*r(11),r(12),0)
  }
  const sp=new Float32Array(sparks)
  return {sp,s0}
}
// The desktop return uses the exact same seeded Beziers as the outbound film.
// Draw above both the decay video and wind so the renderer switch cannot cut it.
const goldLayer=document.createElement('canvas'), goldCtx=goldLayer.getContext('2d')
goldLayer.hidden=true
goldLayer.setAttribute('aria-hidden','true')
goldLayer.style.cssText='position:fixed;inset:0;z-index:3;pointer-events:none'
veil.before(goldLayer)
let goldFlight

// Cache the forward fireFrag core and halo at several pulse intensities.
function goldSprites(scale,dpr){
  const n=Math.ceil(24*scale*dpr),s=Math.max(1,.62/(scale*dpr))
  return Array.from({length:12},(_,i)=>{
    const c=document.createElement('canvas')
    c.width=c.height=n
    const ctx=c.getContext('2d'),image=ctx.createImageData(n,n)
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const r2=((x+.5-n/2)**2+(y+.5-n/2)**2)*(24/n)**2
      const a=Math.min(1,1.25*Math.exp(-r2/(3.4*s*s)))+.13*(.5+.5*i/11)*Math.exp(-r2/38)
      image.data.set([255,190,60,255*a],4*(y*n+x))
    }
    ctx.putImageData(image,0,0)
    return c
  })
}
function makeGoldFlight(){
  const box=orbit.getBoundingClientRect(),f=spot()
  const k=Math.min(box.width/1320,box.height/1400)
  const ox=box.left+box.width/2-660*k,oy=box.top+box.height/2-700*k
  const at=(x,y)=>[ox+(x+10)*2*k,oy+y*2*k]
  const scale=ORBIT.R*2*k/(486*1080/1184)
  const mk={x:f.x+LOGO.x*f.s,y:f.y+LOGO.y*f.s,k:LOGO.scale*f.s}
  const {sp}=sparkPaths(at,at(ORBIT.sx,ORBIT.sy),k,scale,Math.ceil(innerHeight/scale),mk)
  const dpr=Math.min(devicePixelRatio||1,2)
  goldLayer.width=Math.round(innerWidth*dpr);goldLayer.height=Math.round(innerHeight*dpr)
  goldLayer.style.width=innerWidth+'px';goldLayer.style.height=innerHeight+'px'
  goldCtx.setTransform(dpr,0,0,dpr,0,0)
  // The original launch spans the gaps too. Guide the last few pixels to
  // the nearest visible yellow dash, using the native link reveal clock.
  const {W,H}=HERO,ink=ORBIT.layers.links.getContext('2d').getImageData(0,0,W,H).data
  const dest=[]
  for(let i=0;i<sp.length;i+=12){
    const x=(sp[i]*scale-ox)/k,y=(sp[i+1]*scale-oy)/k
    let best=Infinity,mx=x,my=y
    // The satellite obscures the first stretch of each beam.
    for(const radius of [20,100]){
      for(let b=Math.floor(y)-radius;b<=y+radius;b++)for(let a=Math.floor(x)-radius;a<=x+radius;a++){
        if(a<0||a>=W||b<0||b>=H)continue
        const p=4*(b*W+a),dist=(a+.5-x)**2+(b+.5-y)**2
        if(dist>=best||ink[p]<240||ink[p+1]<185||ink[p+3]<240)continue
        best=dist;mx=a+.5;my=b+.5
      }
      if(best<Infinity)break
    }
    const ds=clamp(Math.hypot((mx>>1)*2+1-2*(ORBIT.sx+10),(my>>1)*2+1-2*ORBIT.sy)/HERO.maxLink())
    dest.push({dx:(mx-x)*k,dy:(my-y)*k,when:HERO.TIMES.links[0]+.65*ds})
  }
  return {sp,scale,dest,sprites:goldSprites(scale,dpr)}
}
const decayDuration=(DECAY.to-DECAY.from)/DECAY.rate
function drawGold(){
  const wind=run?.kind==='wind'
  if((!wind&&run?.kind!=='decay')||(wind&&run.t>=5.55)){
    goldLayer.hidden=true;return
  }
  // Unify the two media clocks in elapsed seconds. On a missing decay
  // clip the wind still carries the complete swarm back to the links.
  const elapsed=wind?decayDuration+(run.t-WIND.from)/WIND.rate:
    Math.max(0,(video.currentTime-DECAY.from)/DECAY.rate)
  if(elapsed<.45||(!wind&&!run.live)){goldLayer.hidden=true;return}
  const {sp,scale,dest,sprites}=goldFlight??=makeGoldFlight()
  const g=goldCtx
  goldLayer.hidden=false
  g.clearRect(0,0,innerWidth,innerHeight)
  const width=24*scale
  // Same gpos, phase and pulse as shaders.js. The link reveal runs from
  // satellite to aircraft, so only the final approach needs individual timing.
  for(let i=0;i<sp.length;i+=12){
    const start=sp[i+8],end=sp[i+9],phase=sp[i+10],target=dest[i/12]
    const finish=decayDuration+(target.when-WIND.from)/WIND.rate
    const tail=ss(3.9,finish,elapsed)
    const t=Math.max(start,5.8-elapsed+tail*(start+finish-5.8))
    const alpha=(1-ss(end,end+.12,t))*(wind?1-ss(target.when+.15,target.when+.35,run.t):Number(decay.style.opacity))
    if(alpha<=0)continue
    const e=ss(start,end,t),v=1-e,A=60*Math.sin(Math.PI*e)
    const x=v*v*v*sp[i]+3*v*v*e*sp[i+2]+3*v*e*e*sp[i+4]+e*e*e*sp[i+6]
    const y=v*v*v*sp[i+1]+3*v*v*e*sp[i+3]+3*v*e*e*sp[i+5]+e*e*e*sp[i+7]
    const px=x+A*(Math.sin(y*.009+t*1.6)+.6*Math.sin(x*.017-t*2.1+y*.011)+.3*Math.sin(phase*40+t*4))
    const py=y+A*(.8*Math.sin(x*.0095-t*1.4)+.5*Math.sin(y*.019+t*1.9)+.3*Math.cos(phase*31+t*3.3))
    const lock=1-ss(start,start+.48,t)
    g.globalAlpha=alpha
    g.drawImage(sprites[Math.round(5.5*(1+Math.sin(t*7+phase*50)))],
      px*scale+lock*target.dx-width/2,py*scale+lock*target.dy-width/2,width,width)
  }
}
const reference=Uint8Array.from(atob(window.FLOOR_DATA),c=>c.charCodeAt(0))
let sandPixels,noise
function drawBed(){
  if(run?.kind!=='wind'||run.t>=4.65){bed.hidden=true;return}
  const t=run.t
  const live=!run.tape&&!run.rec&&kit?.floor
  const W=live?live.SW:720,H=live?live.SH:1800
  const height=Math.ceil(H*.15),fr=t*30,i=Math.floor(fr),a=fr-i
  if(bed.width!==W||bed.height!==height){
    bed.width=W;bed.height=height;sandPixels=bedCtx.createImageData(W,height)
    noise=Uint8Array.from({length:W*height},(_,n)=>75+96*h2(n,13))
  }
  bed.hidden=false
  const f=spot(),ratio=f.s/TAPE.s
  bed.style.left=(live?0:f.x-TAPE.x*ratio)+'px'
  bed.style.width=(live?innerWidth:TAPE.w*ratio)+'px'
  bed.style.height=(live?innerHeight:TAPE.h*ratio)*height/H+'px'
  const d=sandPixels.data;d.fill(0)
  for(let x=0;x<W;x++){
    const p=i*W+x
    const heights=live?live.heights:reference
    const h=heights[p]*(1-a)+heights[p+W]*a
    for(let j=0;j<h&&j<height;j++){
      const q=(height-1-j)*W+x,c=noise[q]*(.69+.37*Math.exp((j-h)/32))
      d[q*4]=c;d[q*4+1]=c*.98;d[q*4+2]=c*.93;d[q*4+3]=255*Math.min(1,h-j)
    }
  }
  bedCtx.putImageData(sandPixels,0,0)
  bed.style.opacity=ss(.8,1.36,t)*(1-ss(3.8,4.65,t))
}
const SOLID=2.6 // the hero is gone: the field stops blending with the page and carries its own ground
const probe=sheet(1,1)
function blackBacked(video){ // the recording's empty top-left corner shows which backing this very frame has
  probe.drawImage(video,2,2,4,4,0,0,1,1)
  return probe.getImageData(0,0,1,1).data[1]<6
}
function paintForward(video,t,includeJets=true){
  const W=innerWidth,H=innerHeight,g=fieldCtx
  const dpr=Math.min(devicePixelRatio||1,2)
  if(field.width!==Math.round(W*dpr)||field.height!==Math.round(H*dpr)){
    field.width=Math.round(W*dpr);field.height=Math.round(H*dpr)
  }
  g.setTransform(dpr,0,0,dpr,0,0)
  g.clearRect(0,0,W,H)
  const ground=body.style.backgroundColor||'#223f32'
  if(t>=SOLID){
    g.globalCompositeOperation='source-over'
    g.fillStyle=ground
    g.fillRect(0,0,W,H)
  }
  const {x,y,w,h}=deckFrame
  // The recording changes from a black to a ground backing at t=2.65, and a decoded frame can trail the clock.
  // (Edge draws 'lighten' from a video as black on a GPU canvas, so pick between these two instead.)
  g.globalCompositeOperation=t>=SOLID&&t<2.9&&blackBacked(video)?'screen':'source-over'
  // Only sparks occupy the top pass at launch. Map their source to the
  // actual satellite; once airborne they converge on the stationary logo.
  const anchor=run.anchor??=orbit.getBoundingClientRect()
  const ratio=Math.min(anchor.width/1320,anchor.height/1400)*1400/778
  const launch=1-ss(1.14,2.55,t)
  const lerp=(end,start)=>end+(start-end)*launch
  const fdx=lerp(x,anchor.x+anchor.width/2-1047.375*ratio)
  const fdy=lerp(y,anchor.y+anchor.height/2-501*ratio)
  const fdw=lerp(w,1440*ratio),fdh=lerp(h,900*ratio)
  g.drawImage(video,0,0,1440,900,fdx,fdy,fdw,fdh)
  if(BOTANICAL_FX.ready&&t>=2.8){
    BOTANICAL_FX.cleanForwardFallback(g,t,fdx,fdy,fdw,fdh,ground)
    const fx=fdw/1440,fy=fdh/900
    const flS=LOGO.scale*TAPE.s*fx
    const flX=fdx+(TAPE.x+LOGO.x*TAPE.s)*fx
    const flY=fdy+(TAPE.y+LOGO.y*TAPE.s)*fy
    BOTANICAL_FX.drawForward(g,t,flX,flY,flS,flS*1.001,true)
  }
  if(t>=SOLID){ // melt the recording's edges into the ground where they fall inside the window
    g.globalCompositeOperation='source-over'
    const clear=ground.replace('rgb(','rgba(').replace(')',',0)')
    const melt=(x0,y0,x1,y1,rect)=>{
      const m=g.createLinearGradient(x0,y0,x1,y1);m.addColorStop(0,ground);m.addColorStop(1,clear)
      g.fillStyle=m;g.fillRect(...rect)
    }
    const ew=w*.035,eh=h*.07 // the logo starts just inside these
    if(x>1)melt(x,0,x+ew,0,[x-1,y-1,ew+1,h+2])
    if(x+w<W-1)melt(x+w,0,x+w-ew,0,[x+w-ew,y-1,ew+1,h+2])
    if(y>1)melt(0,y,0,y+eh,[x-1,y-1,w+2,eh+1])
    if(y+h<H-1)melt(0,y+h,0,y+h-eh,[x-1,y+h-eh,w+2,eh+1])
  }
  g.globalCompositeOperation='screen'
  // Delay the densest letter-shaped grains on layouts unlike the reference.
  g.globalAlpha=compact()?ss(1.42,1.93,t):ss(.95,1.38,t)
  g.drawImage(video,0,900,1440,900,0,0,W,H)
  g.globalAlpha=1
  g.globalCompositeOperation='source-over'
  if(!includeJets||t<=.72||t>2.52)return
  const o=anchor
  const k=Math.min(o.width/1320,o.height/1400)
  const scale=572*k/(486*1080/1184)
  ORBIT.jets.forEach(([jx,jy],i)=>{
    const a=Math.max(0,t-[.82,.72,.92][i]),d=60*a+1050*a*a*a+330*a*a
    const size=180*k*(1+.32*ss(0,1,a))
    g.save()
    g.translate(o.x+o.width/2+(2*jx+20-660)*k+.903*d*scale,
      o.y+o.height/2+(2*jy-700)*k-(.43*d+40*a*a)*scale)
    g.rotate(-.10*ss(0,.8,a))
    g.drawImage(ORBIT.jetSprites,180*i,0,180,180,-size/2,-size/2,size,size)
    g.restore()
  })
}
function showLayers(t,forward,phone=false){
  HERO.showLayers(t,forward,phone)
  // The lower text and controls form after the two lines of the name.
  intro.style.setProperty('--copy-arrival',forward?'1':ss(3.84,4.42,t))
  intro.style.setProperty('--actions-arrival',forward?'1':ss(4.03,4.49,t))
}
function resetLayers(){
  HERO.resetLayers()
  intro.style.removeProperty('--copy-arrival')
  intro.style.removeProperty('--actions-arrival')
  deck.style.mixBlendMode=''
  deck.style.backgroundColor=''
}
// Both passes leave the same dune. While the particles are airborne, match
// each destination's position and uniform scale before its first grains land.
function paintWind(v,t){
  const g=fieldCtx,W=innerWidth,H=innerHeight,d=Math.min(devicePixelRatio||1,2)
  if(field.width!==Math.round(W*d)||field.height!==Math.round(H*d)){
    field.width=Math.round(W*d);field.height=Math.round(H*d)
  }
  g.setTransform(d,0,0,d,0,0)
  g.globalCompositeOperation='source-over'
  g.fillStyle=body.style.backgroundColor||'#0d0d0d'
  g.fillRect(0,0,W,H)
  const o=run.anchor??=orbit.getBoundingClientRect()
  const name=intro.getBoundingClientRect()
  // The decay crest and recording share the logo frame. Launch from
  // that same rectangle before converging on each native destination.
  function pass(row,k,left,top,finish){
    const m=ss(1.12,finish,t),s=deckFrame.w/1440*(1-m)+k*m
    const dx=deckFrame.x*(1-m)+left*m,dy=(H-deckFrame.h)*(1-m)+top*m,sy=s
    // Keep the source floor at the viewport bottom throughout both passes.
    // Only airborne dust follows the globe and text. Allow extra room for
    // the plume on portrait screens before the copy starts forming.
    const gap=H-(dy+900*sy)
    const anchor=row===0?780:801
    const edge=y=>Math.round((dy+y*sy+gap*ss(590,900,y))*d)/d
    if(compact()&&gap>2&&(row===0||t<2.95)){
      let start=0
      for(let end=590;end<=900;end+=10){
        const lo=edge(start),hi=edge(end)
        if(hi>lo)g.drawImage(v,0,row+start,1440,end-start,dx,lo,1440*s,hi-lo)
        start=end
      }
      return
    }
    if(row===0||t<2.95){
      const y=Math.round((dy+anchor*sy)*d)/d
      g.drawImage(v,0,row,1440,anchor,dx,dy,1440*s,y-dy)
      if(y<H)g.drawImage(v,0,row+anchor,1440,900-anchor,dx,y,1440*s,H-y)
      return
    }
    // The headline scales with the viewport. The paragraph and buttons
    // use fixed type sizes. Join their coordinates in the empty line gaps.
    const blend=ss(2.95,3.68,t)
    const a=$('.actions').getBoundingClientRect(),p=$('#statement').getBoundingClientRect()
    const sourceY=y=>compact()&&gap>2?edge(y):dy+y*sy
    const line=(source,target)=>Math.round((sourceY(source)*(1-blend)+target*blend)*d)/d
    const lines=[[0,dy],[630,line(630,dy+630*sy)],[659,line(659,p.y)],[723,line(723,p.bottom)],
      [751,line(751,a.y)],[801,line(801,a.bottom)],[900,H]]
    for(let i=1;i<lines.length;i++){
      const [start,lo]=lines[i-1],[end,hi]=lines[i]
      if(hi>lo)g.drawImage(v,0,row+start,1440,end-start,dx,lo,1440*s,hi-lo)
    }
  }
  const k=Math.min(o.width/1320,o.height/1400)*1400/778
  pass(0,k,o.x+o.width/2-1047.375*k,o.y+o.height/2-501*k,2.32)
  g.globalCompositeOperation='screen'
  const scale=name.width/627
  pass(900,scale,name.x-72*scale,name.y-342.140625*scale,3.12)
  g.globalCompositeOperation='source-over'
}
function fade(){
  if(run.kind==='out'){deck.style.opacity=clamp(run.show);return}
  const forward=run.kind==='fwd',t=run.t,v=run.tape
  field.hidden=false
  v.style.opacity=0
  deck.style.mixBlendMode='normal'
  if(forward){
    deck.style.mixBlendMode=t<SOLID?'screen':'normal'
    deck.style.backgroundColor='transparent'
    deck.style.opacity=clamp(run.show)
    paintForward(v,t)
    showLayers(t,true)
  }else{
    // Original dune-to-hero recording, including all landing particles.
    deck.style.mixBlendMode=t>2.35?'lighten':'normal'
    paintWind(v,t)
    const dust=run.show*(1-ss(3.68,HERO.TIMES.windDustOut,t))
    deck.style.opacity=dust
    deck.style.backgroundColor=dust>0?(body.style.backgroundColor||'#223f32'):'transparent'
    showLayers(t,false)
  }
}
function coverPage(){
  body.classList.add('switching');body.classList.remove('personal')
  film.hidden=decay.hidden=personal.hidden=true;film.style.opacity=decay.style.opacity='';video.pause()
}
// A recording cannot run backwards, so changing direction dissolves through the target's ground while it keeps playing.
function turnBack(dt){
  run.cut+=dt
  if(run.cut>=.3){rest(life);return true}
  const p=ss(0,.28,run.cut),to=life?[34,63,50]:[13,13,13]
  veil.style.background=`rgb(${to})`
  veil.style.transition='none';veil.style.opacity=p
  const now=getComputedStyle(body).backgroundColor.match(/[\d.]+/g).map(Number)
  header.style.backgroundColor=`rgb(${to.map((c,i)=>Math.round(now[i]+(c-now[i])*p))})`
  const seen=run.kind==='fwd'?1-ss(.75,1.1,run.t):ss(4.9,5.4,run.t)
  brand.style.opacity=nav.style.opacity=seen+((life?0:1)-seen)*p
}
function stepTape(dt){
  const v=run.tape
  // While turning back, the last frame holds instead of starting the usual ending.
  if(run.cut==null||!v.ended&&SPAN[run.kind].from+v.currentTime<SPAN[run.kind].to-.04)playTape(dt)
  if(run?.tape&&run.cut!=null&&run.kind!=='out')turnBack(dt)
}
function playTape(dt){
  const v=run.tape
  if(run.kind==='out'){
    run.show-=dt/.18;fade()
    if(run.show<=0){const shown=run.to;rest(shown);if(life!==shown)start()}
    return
  }
  const at=v.currentTime
  if(at!==run.seen){run.seen=at;run.stuck=0;if(v.readyState>=2&&!v.seeking)run.live=true}
  else run.stuck+=dt
  if(v.ended){
    showLayers(SPAN[run.kind].to,run.kind==='fwd')
    return dissolve(run.kind==='fwd')
  }
  if(v.error||run.stuck>(run.live?2:4))return failTape(v.error||'stalled')
  if(!run.live)return // the page stays as it was until there is a picture to show
  run.t=SPAN[run.kind].from+at
  deck.style.backgroundColor=mood(run.kind,run.t)
  if(run.show<1){
    if(!decay.hidden&&run.kind==='wind')drawClip()
    run.show=Math.min(1,run.show+(run.kind==='fwd'?Math.min(dt,.033):dt)/(run.kind==='wind'?DECAY.blend:.16))
    // The page hands its jets to the recording at fwdJetHide, so be fully in by then even at a low frame rate.
    if(run.kind==='fwd'&&film.hidden&&run.t>=HERO.TIMES.fwdJetHide-.05)run.show=1
    if(run.show===1)coverPage()
  }
  fade()
  if(run.t>=SPAN[run.kind].to-.04){
    showLayers(SPAN[run.kind].to,run.kind==='fwd')
    dissolve(run.kind==='fwd')
  }
}
function dissolve(target){ // put the resting page underneath, then fade the recording away
  const {tape}=run
  if(run.kind==='fwd'||run.kind==='wind')showLayers(SPAN[run.kind].to,run.kind==='fwd')
  const show=Math.min(run.show,Number(deck.style.opacity)||0)
  tape.pause();rest(target,true)
  run={kind:'out',tape,show,to:target};last=0;loop()
}
function failTape(e){
  console.warn('The recording could not play.',e)
  if(run.show>0)dissolve(life)
  else{cancelAnimationFrame(raf);run=null;dip(()=>rest())}
  hint('failed')
}

/* ---------- which version plays ---------- */
// #video always plays the recording; #live insists on WebGL even on a software renderer. Either one also opts in to motion.
let force='',opted=false,broken='',late=false
function readHash(){const h=location.hash.slice(1);if(h==='video'||h==='live')force=h}
readHash()
const software=(()=>{
  const info=gl?.getExtension('WEBGL_debug_renderer_info')
  return !!info&&/swiftshader|llvmpipe|softpipe|basic render|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
})()
const allowed=()=>!quiet.matches||opted||!!force
const portraitPhone=()=>innerWidth<=760&&innerHeight>innerWidth
const phoneOnly=!video.hasAttribute('src')
let phoneCanvas
async function playPhone(forward){
  const mine=run={phone:true,forward,kind:'phone',width:innerWidth,time:0}
  root.dataset.playing='portrait'
  try{
    const [data]=await Promise.all([phoneMotion.warm(),BOTANICAL_FX.warm()])
    await document.fonts.ready
    if(run!==mine)return
    if(!phoneCanvas){
      phoneCanvas=document.createElement('canvas')
      phoneCanvas.style.cssText='position:fixed;left:0;top:0;z-index:3;pointer-events:none'
      phoneCanvas.setAttribute('aria-hidden','true')
      veil.before(phoneCanvas)
    }
    const v=phoneCanvas
    const vp=phoneMotion.viewportMetrics()
    v.style.left=vp.left+'px';v.style.top=vp.top+'px'
    v.style.width=vp.w+'px';v.style.height=vp.h+'px'
    root.classList.add('filming')
    body.classList.add('switching');body.classList.remove('personal')
    stage.inert=nav.inert=true
    personal.hidden=false
    HERO.measurePhoneGuides()
    const draw=phoneMotion.create(data,forward,v,wordmark.getBoundingClientRect(),orbit,intro,DECAY,LOGO)
    v.hidden=!!draw.ownsAll;v.style.opacity=1
    let last=0,lastAlpha,lastMood,lastCopy,lastAct,orbitHidden=false
    function update(now){
      if(run!==mine)return
      const dt=last?Math.min(.06,(now-last)/1000):0
      last=now
      mine.time+=dt
      const s=mine.time,t=forward?s+.4:Math.max(.8,.8+(s-3.36)*1.85)
      if(s>=(forward?6.6:6.2))return rest()
      // On forward, phone-motion crossfades to the exact resting logo inside the canvas (t=6.48..6.84),
      // so keep #personal hidden underneath until the canvas is already 100% opaque and pixel-matched.
      const alpha=forward?(t>=6.84?1:0):1-ss(.04,.24,s)
      if(alpha!==lastAlpha){
        personal.hidden=alpha===0
        personal.style.opacity=alpha
        lastAlpha=alpha
      }
      // The resting layer has an opaque green background. Fading both
      // layers at once would dim the lettering midway through the swap.
      // Avoid repeating style invalidation while the header and sky are static.
      const phase=forward?(t<.75?-1:t>=1.1&&t<2.75?-2:t>=3.9?-3:t)
        :(t<1.3?-1:t>=2.55&&t<4.9?-2:t>=5.4?-3:t)
      if(phase!==lastMood){mood(forward?'fwd':'wind',t);lastMood=phase}
      const hideOrbit=draw.ownsAll&&(forward?t>.50:t<5.4)
      const usingGpu=draw(forward?t:s,t)
      if(usingGpu&&draw.ownsAll){
        if(!v.hidden)v.hidden=true
        if(hideOrbit&&!orbitHidden){orbit.style.visibility='hidden';orbitHidden=true}
        else if(!hideOrbit&&orbitHidden){orbit.style.visibility='';orbitHidden=false}
        if(!mine.done&&(forward||t>.8||!mine.init)){
          mine.init=true
          HERO.showLayers(t,forward,true,hideOrbit)
          const ca=forward?'1':ss(3.84,4.42,t),aa=forward?'1':ss(4.03,4.49,t)
          if(ca!==lastCopy){intro.style.setProperty('--copy-arrival',ca);lastCopy=ca}
          if(aa!==lastAct){intro.style.setProperty('--actions-arrival',aa);lastAct=aa}
          mine.done=forward?t>=2.85:t>=5.4
        }
      }else{
        if(v.hidden)v.hidden=false
        const keepOrbitHidden=orbitHidden&&forward&&(mine.done||t>=2.85)
        const syncOrbit=orbitHidden&&!keepOrbitHidden
        if((!mine.done&&(forward||t>.8||!mine.init))||syncOrbit){
          mine.init=true
          HERO.showLayers(t,forward,true)
          const ca=forward?'1':ss(3.84,4.42,t),aa=forward?'1':ss(4.03,4.49,t)
          if(ca!==lastCopy){intro.style.setProperty('--copy-arrival',ca);lastCopy=ca}
          if(aa!==lastAct){intro.style.setProperty('--actions-arrival',aa);lastAct=aa}
          mine.done=forward?t>=2.85:t>=5.4
        }
        if(orbitHidden&&!keepOrbitHidden){orbit.style.visibility='';orbitHidden=false}
      }
      raf=requestAnimationFrame(advance)
    }
    function advance(now){
      try{update(now)}catch(e){console.warn(e);if(run===mine){rest();hint('failed')}}
    }
    update(0)
  }catch(e){console.warn(e);if(run===mine){rest();hint('failed')}}
}
const whyRecorded=()=>force==='video'?'requested':!gl?'no WebGL 2':compact()?'window shape':broken||(software&&force!=='live'?'software renderer':'')
const canLive=()=>!whyRecorded()
function warm(){
  if(!allowed()){root.dataset.film='reduced';return}
  if(portraitPhone()){
    HERO.preparePhone()
    Promise.all([phoneMotion.warm(),document.fonts.ready]).then(([data])=>{
      // Compute the same resting transform without unhiding the personal page.
      for(const forward of [true,false])(window.requestIdleCallback||setTimeout)(()=>{
        if(run||life||scrollY||!portraitPhone())return
        const f=spot(),k=LOGO.scale*f.s
        const rect={left:f.x+LOGO.x*f.s,top:f.y+LOGO.y*f.s-.21*k,width:1546*k,height:768*k*1.001}
        phoneMotion.layout(data,forward,rect,orbit,intro)
      })
    }).catch(console.warn)
    root.dataset.film='portrait';return
  }
  if(phoneOnly){root.dataset.film='landscape';return}
  const spare=()=>{
    tape('fwd');tape('wind');root.dataset.film='recorded'
  }
  if(!canLive())return spare()
  ready().then(()=>{late=false;root.dataset.film='ready'}).catch(e=>{console.warn('Live film unavailable, using the recording.',e);spare()})
}
function rescue(e,ground=false){ // the live film stopped: carry on from the same moment in the recording
  console.warn('Live film stopped.',e)
  broken=String(e?.message||e)
  if(!run||run.tape)return
  if(run.kind==='decay'){if(run.live)run.rec=true;else roll('wind');return}
  if(run.dir>0&&!run.fromDune){HERO.showLayers(run.t,run.kind==='fwd');roll(run.kind,Math.max(0,run.t-SPAN[run.kind].from),ground)}
  else rest()
}

/* ---------- a short note when the film is skipped ---------- */
const note=document.createElement('div')
note.id='hint';note.hidden=true
note.innerHTML='<p role="status"></p><button type="button">Play animation</button><button type="button" aria-label="Dismiss">\u00d7</button>'
body.append(note)
const [playBtn,closeBtn]=note.querySelectorAll('button')
let dismissed=false
function hint(why){
  if(!why){
    if(note.contains(document.activeElement))(life?lifeBtn:workBtn).focus()
    note.hidden=true;return
  }
  if(dismissed&&why==='quiet')return
  note.hidden=false
  note.firstChild.textContent=why==='quiet'?'Animation skipped because your device asks for reduced motion.':'The animation could not play in this browser.'
  playBtn.textContent=why==='quiet'?'Play animation':'Try again'
}
closeBtn.onclick=()=>{dismissed=true;hint()}
playBtn.onclick=async()=>{ // go back to where the switch began, then play it
  if(run)return
  hint();opted=true
  const mine=++turn
  await dip(()=>rest(!life))
  if(mine===turn)start()
}

/* ---------- playback ---------- */
const loop=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(tick)}
function rest(target=life,keepDeck=false){
  goldLayer.hidden=true;goldFlight=null
  if(run?.phone){
    phoneMotion.hide()
    if(phoneCanvas)phoneCanvas.hidden=true
    orbit.style.visibility=''
    personal.style.opacity=''
    placeMark()
  }
  bed.hidden=true
  film.style.maskImage=''
  veil.style.transition=veil.style.opacity=''
  cancelAnimationFrame(raf);run=null;delete root.dataset.playing
  root.classList.toggle('filming',target);body.classList.remove('switching');body.classList.toggle('personal',target);body.classList.toggle('on-green',target)
  header.style.backgroundColor=header.style.borderBottomColor=''
  brand.style.opacity='';personal.hidden=!target;stage.inert=target;brand.tabIndex=target?-1:0;nav.inert=target
  film.hidden=decay.hidden=botCanvas.hidden=true;botCtx.clearRect(0,0,botCanvas.width,botCanvas.height);decay.style.opacity=film.style.opacity=botCanvas.style.opacity=''
  root.style.backgroundColor=target?'#223f32':'';body.style.backgroundColor='';nav.style.opacity=target?0:''
  themeColor.content=target?'#223f32':'#0d0d0d'
  if(!keepDeck){resetLayers();deck.hidden=true;for(const v of Object.values(tapes)){v.pause();if(v.currentTime)v.currentTime=0}}
  cue()
  if(target&&scrollY)scrollTo({top:0,behavior:'instant'})
  if(!target)activeSection()
}
function begin(kind,rec=false){
  root.classList.add('filming');body.classList.add('switching');body.classList.remove('personal')
  stage.inert=true;nav.inert=true
  run={kind,dir:1,t:FWD.from,rec}
  root.dataset.playing=rec?'recorded':'live'
  if(kind==='decay'){
    brand.style.opacity=0
    HERO.showLayers(WIND.from,false)
    personal.hidden=false;body.classList.add('on-green');nav.style.opacity=0
    decay.hidden=false;decay.style.opacity=0;film.hidden=true
    run.live=false;run.stuck=0;run.seen=video.currentTime
    const mine=run
    video.playbackRate=DECAY.rate
    video.play().catch(()=>{if(run===mine){decay.hidden=true;toWind()}})
  }else{settle(run.t);draw(kind,run.t);film.style.opacity=1;film.hidden=false;personal.hidden=true}
  last=0;loop()
}
function toWind(){
  if(run.rec)return roll('wind')
  const over=!decay.hidden
  run={kind:'wind',dir:1,t:WIND.from,blend:over?0:1}
  HERO.showLayers(run.t,false)
  try{draw('wind',run.t)}catch(e){return rescue(e)}
  film.style.opacity=run.blend;film.hidden=false;personal.hidden=true // the clip or the dune already covers the logo
}
function tick(now){
  if(!run)return
  const raw=last?Math.min(.5,(now-last)/1000):0;last=now
  try{run.tape?stepTape(Math.min(.25,raw)):step(Math.min(.05,raw),raw)}
  catch(e){if(run?.tape){console.warn(e);rest()}else rescue(e)}
  drawBed()
  drawGold()
  if(run)loop()
}
function step(dt,raw){
  if(run.kind==='decay'){
    if(run.dir<0){ // changed their mind: the intact name returns over the falling dust
      run.show=(run.show??1)-dt/.45;decay.style.opacity=Math.max(0,run.show)
      if(run.show<=0)rest(true)
      return
    }
    const v=video.currentTime
    if(v===run.seen)run.stuck+=dt;else{run.stuck=0;run.seen=v;if(video.readyState>=2){drawClip();run.live=true}}
    if(run.live)decay.style.opacity=run.show=Math.min(1,(run.show||0)+dt/.12)
    if(v>=DECAY.to||video.ended||video.error||run.stuck>(run.live?1.5:3)){if(!run.live)decay.hidden=true;toWind()}
    return
  }
  // Under about 14 frames a second the recording looks better than the live film.
  run.clock=(run.clock||0)+raw;run.count=(run.count||0)+1
  if(force!=='live'&&run.dir>0&&!run.fromDune&&!(run.blend<1)&&run.clock>1.2&&run.count<run.clock*14)return rescue('slow')
  const span=SPAN[run.kind]
  run.t+=dt*(run.dir>0?(span.rate||1):-1.7)
  if(run.kind==='wind'&&run.blend<1){
    run.blend=Math.min(1,run.blend+dt/DECAY.blend);drawClip();cross(run.blend)
    // Let the wind lift grains while the last ash is still falling.
    if(run.blend===1)video.pause()
    HERO.showLayers(run.t,false)
    return draw('wind',run.t)
  }
  if(run.kind==='wind'&&run.dir<0&&run.t<=WIND.from){still('wind',WIND.from,{},run.over??1);run={kind:'fwd',dir:1,t:2.5,fromDune:true,over:0};HERO.showLayers(2.5,true)} // regrow the thorns from the dune
  if(run.fromDune){
    if(run.over<1){run.over=Math.min(1,run.over+dt/.6);cross(run.over)}
    if(run.dir<0&&run.t<=2.5){still('fwd',2.5,{green:1,glow:0},run.over);run={kind:'wind',dir:1,t:WIND.from,blend:1,over:0};HERO.showLayers(WIND.from,false)} // the settled dune fades back in
    else if(run.t>=FWD.to){rest(true);if(!life)start();return}
    else{if(run.over===1)settle(run.t);else HERO.showLayers(run.t,true);return draw('fwd',run.t,{green:1,glow:ss(2.5,3.3,run.t)})}
  }
  if(run.t>=span.to){
    const target=run.kind==='fwd'
    rest(target)
    if(life!==target)start()
    return
  }
  if(run.t<=span.from&&run.dir<0)return rest(run.kind!=='fwd')
  if(run.kind==='fwd')settle(run.t)
  if(run.kind==='wind'){
    HERO.showLayers(run.t,false)
    // Keep the live copy under the grain reconstruction until the final blend.
    const end=ss(5.68,6.01,run.t)
    intro.style.opacity=run.t>=5.68?'':'0'
    film.style.opacity=1-end
    if(run.over<1){
      run.over=Math.min(1,run.over+dt/.35);run.t=Math.min(run.t,WIND.from+.4)
      cross(run.over)
    }
  }
  draw(run.kind,run.t)
}
function settle(t){ // native orbit + DOM guides stay in place underneath; transparent WebGL carries only transient effects
  film.style.maskImage=''
  HERO.showLayers(t,true)
  personal.hidden=t<6.78
  film.style.opacity=botCanvas.style.opacity=t<6.78?1:1-ss(6.78,6.98,t)
}
let turn=0,dips=0
async function dip(change){ // a short dissolve through the background colour
  const n=++dips,mine=turn
  veil.style.background=life?'#223f32':'#0d0d0d'
  veil.classList.add('on')
  await new Promise(r=>setTimeout(r,quiet.matches?190:290))
  if(mine===turn){scrollTo({top:0,behavior:'instant'});change()}
  if(n===dips)veil.classList.remove('on')
}
async function readySoon(){
  let timeout
  const limit=new Promise((_,reject)=>{timeout=setTimeout(()=>{late=true;reject(new Error('Film startup timed out'))},3500)})
  try{await Promise.race([ready(),limit])}finally{clearTimeout(timeout)}
}
const shown=()=>body.classList.contains('personal')
async function start(){
  const mine=++turn
  modes.removeAttribute('aria-busy')
  if(shown()===life)return // toggled back before anything started
  if(document.hidden)return rest()
  if(!allowed()){await dip(()=>rest());if(mine===turn)hint('quiet');return}
  if(portraitPhone())return playPhone(life)
  if(phoneOnly)return dip(()=>rest())
  modes.setAttribute('aria-busy','true')
  // Keep the clicked viewport intact. A scrolled hero needs viewport-relative sampling.
  let live=(!life||scrollY===0)&&canLive()&&!(late&&(stale||!kit)) // after one slow start, wait for the live film in the background
  if(live)try{await readySoon()}catch(e){console.warn('Playing the recording instead.',e);live=false}
  if(mine!==turn)return
  modes.removeAttribute('aria-busy')
  if(document.hidden)return rest()
  if(!life)return begin('decay',!(live&&canLive()))
  if(!live||!canLive())return roll('fwd')
  try{begin('fwd')}catch(e){rescue(e)}
}
function go(next){
  if(next===life){
    if(run||modes.hasAttribute('aria-busy')||veil.classList.contains('on')){
      ++turn
      modes.removeAttribute('aria-busy')
      veil.classList.remove('on')
      scrollTo({top:0,behavior:'instant'})
      rest(next)
    }
    return
  }
  if(body.classList.contains('open'))toggleMenu(false)
  hint()
  life=next
  workBtn.setAttribute('aria-pressed',String(!life));lifeBtn.setAttribute('aria-pressed',String(life))
  if(!run)return start()
  if(run.phone)return rest(next)
  turn++
  if(run.kind==='out')return           // the fade ends first, then the new direction plays
  // Once the flowers open, finish their bloom and play the same decay and
  // gold flight as a click at rest, instead of rewinding the forward film.
  if(!life&&run.kind==='fwd'&&run.t>=5.2&&run.dir!==-1&&run.cut==null)return
  if(run.tape){                        // a recording cannot run backwards: near its end let it finish, otherwise dissolve through the ground colour
    if(run.cut!=null)return             // already dissolving; it ends on whichever page is chosen last
    if(run.kind==='fwd'&&!run.live&&!run.show)dissolve(life)
    else if(!run.live||SPAN[run.kind].to-run.t>1.2)run.cut=0
    return
  }
  run.dir=(run.kind==='fwd')===life?1:-1
}
workBtn.onclick=()=>go(false);lifeBtn.onclick=()=>go(true)
for(const b of [workBtn,lifeBtn])b.dataset.label=b.textContent.trim()
modes.hidden=false;root.classList.add('has-modes')
placeMark();rest(false)

let timer
addEventListener('resize',()=>{
  goldFlight=null
  if(run?.phone&&portraitPhone()&&innerWidth===run.width){
    HERO.measurePhoneGuides()
    placeMark()
    return
  }
  if(run&&!run.tape&&!run.rec)rest()
  if(run)run.anchor=null
  placeMark();stale=true;job++;late=false
  if(broken!=='slow')broken=''
  clearTimeout(timer);timer=setTimeout(warm,220)
})
addEventListener('hashchange',()=>{const was=force;readHash();if(force!==was)warm()})
quiet.addEventListener('change',()=>{hint();warm()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&run)rest()})
film.addEventListener('webglcontextlost',e=>{
  e.preventDefault();stale=true;kit=null
  for(const k in programs)delete programs[k]
  for(const k in textures)delete textures[k]
  rescue('graphics context lost',true)
})
film.addEventListener('webglcontextrestored',()=>{broken='';if(!run)warm()})
;(window.requestIdleCallback||setTimeout)(warm)

// Inspection from the console: film.seek('fwd' | 'wind', seconds in the source clip); film.stop(); film.mode
window.film={
  async seekDecay(t){await BOTANICAL_FX.warm();cancelAnimationFrame(raf);run=null;deck.hidden=true;film.hidden=true;botCanvas.hidden=true;personal.hidden=true;root.classList.add('filming');body.classList.add('switching');body.classList.remove('personal');body.classList.add('on-green');brand.style.opacity=0;nav.style.opacity=0;header.style.backgroundColor='#223f32';header.style.borderBottomColor='transparent';root.style.backgroundColor=body.style.backgroundColor='#223f32';if(!video.hasAttribute('src'))video.src='assets/decay.mp4';if(video.readyState<2)await new Promise((r,j)=>{video.onloadeddata=r;video.onerror=j;video.load()});video.pause();video.currentTime=t;await new Promise(r=>{video.onseeked=r});personal.hidden=false;decay.hidden=false;decay.style.opacity=1;drawClip()},
  async seek(part,t,extra){await ready();await BOTANICAL_FX.warm();cancelAnimationFrame(raf);run=null;deck.hidden=true;decay.hidden=true;root.classList.add('filming');body.classList.add('switching');body.classList.remove('personal');personal.hidden=true;film.hidden=false;film.style.opacity='';if(!extra?.particlesOnly)HERO.showLayers(t,part==='fwd');draw(part,t,extra);gl.finish()},
  stop:()=>rest(),get kit(){return kit},get run(){return run},FWD,WIND,DECAY,
  get mode(){return !allowed()?'reduced motion':portraitPhone()?'portrait canvas':phoneOnly?'landscape dissolve':canLive()?'live':'recorded: '+whyRecorded()}
}
})()
