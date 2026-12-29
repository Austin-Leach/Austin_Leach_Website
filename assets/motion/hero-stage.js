// Native hero owner for live and recorded playback.
// Draws ORBIT.layers 1:1 into the resting 1320x1400 canvas. Grain times live in orbit space
// so Gemini can spawn particles from the same field. Rest is ORBIT.paint, with no second rasterizer.
window.HERO=(()=>{
const orbit=document.querySelector('.orbit canvas')
const intro=document.querySelector('.intro')
const guides=document.querySelector('.guides')
const stage=document.querySelector('.stage')
const below=[...document.querySelectorAll('main>.block')]
const W=1320,H=1400,CELL=2,CW=W/CELL,CH=H/CELL
const LAND=1,SHIP=2,SAT=3,JET=4,STAR=5,DISC=6
const Kshot=486/286
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const ss=(a,b,v)=>{const u=clamp((v-a)/(b-a||1e-6));return u*u*(3-2*u)}
const h2=(x,y)=>{let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296}
function vn(x,y){
  const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v)
  const a=h2(i,j),b=h2(i+1,j),c=h2(i,j+1),d=h2(i+1,j+1)
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v
}

const TIMES={
  satDone:4.55, craftDone:4.85, links:[4.55,5.35], guidesDone:5.1, textDone:5.2, headerDone:5.4,
  windDustOut:4.65, fwdJetHide:.72
}

const kind=new Uint8Array(CW*CH)
const occ={
  land:new Uint8Array(CW*CH), disc:new Uint8Array(CW*CH), stars:new Uint8Array(CW*CH),
  ships:new Uint8Array(CW*CH), satellite:new Uint8Array(CW*CH), jets:new Uint8Array(CW*CH)
}
const scratch=document.createElement('canvas');scratch.width=W;scratch.height=H
const sg=scratch.getContext('2d')
const mask=document.createElement('canvas');mask.width=CW;mask.height=CH
const mg=mask.getContext('2d')
const maskPix=mg.createImageData(CW,CH)
let built=false, maxLink=1

function drawing(cx,cy){return [cx*CELL/2-10, cy*CELL/2]}
function occupy(alpha, dest){
  for(let cy=0;cy<CH;cy++)for(let cx=0;cx<CW;cx++){
    let hit=0
    for(let oy=0;oy<CELL&&!hit;oy++)for(let ox=0;ox<CELL;ox++){
      if(alpha[((cy*CELL+oy)*W+cx*CELL+ox)*4+3]){hit=1;break}
    }
    dest[cy*CW+cx]=hit
  }
}
function timesFor(id,cx,cy){
  const [dx,dy]=drawing(cx,cy)
  const u=h2(cx+37,cy+71), u2=h2(cx+911,cy+37)
  const X=cx*2+1, Y=cy*2+1
  const nz=.47*(vn(X/50,Y/50)-.5)+.22*(vn(X/14+40,Y/14)-.5)+.16*u
  const oy2=(dy-ORBIT.cy)*Kshot
  const an=((Math.atan2(dy-ORBIT.cy,dx-ORBIT.cx)+Math.PI*1.15)/(2*Math.PI)+2)%1
  let out=1.15+.95*(486-oy2)/970+nz
  let back=2.55+1.15*an-.22+.52*u2
  if(id===SHIP){out=1+.3*u;back=4.45+.3*u2}
  else if(id===JET){out=.7;back=4.25+.35*clamp(((dx-ORBIT.cx)*Kshot+13)/300)+.25*u2}
  else if(id===SAT){ // the whole craft, including the panel tip over the globe
    const v=clamp(755+(dy-ORBIT.sy)*Kshot,612,898)
    out=1.3+.35*(900-v)/500+nz;back=4+.45*u2
  }else if(id===STAR){out=1.7+.5*u;back=2+.9*u2}
  else if(id===DISC){out=1.75+.55*u;back=1.75+.5*Math.hypot(dx-ORBIT.cx,dy-ORBIT.cy)/ORBIT.R}
  if(id===SAT)back=Math.min(back,TIMES.satDone-.08)
  if(id===SHIP||id===JET)back=Math.min(back,TIMES.craftDone-.08)
  return {out:Math.max(out,.85), back}
}
// Reuse the alpha reads used to build the masks. Pixel order is part of
// the seeded phone choreography, so keep it in scanline order.
const samples=new WeakMap()
function phonePixels(layer,rgba){
  if(samples.has(layer))return samples.get(layer)
  const pixels=rgba||layer.getContext('2d').getImageData(0,0,W,H).data
  const list=[]
  for(let i=3;i<pixels.length;i+=4)if(pixels[i]>110)list.push(i>>2)
  const ids=Uint32Array.from(list)
  samples.set(layer,ids)
  return ids
}
function build(){
  if(built)return
  const L=ORBIT.layers
  const mobile=innerWidth<=760&&innerHeight>innerWidth
  for(const name of ['land','disc','stars','ships','satellite','jets']){
    const rgba=L[name].getContext('2d').getImageData(0,0,W,H).data
    occupy(rgba,occ[name])
    if(mobile&&['land','ships','satellite'].includes(name))phonePixels(L[name],rgba)
  }
  const linkA=L.links.getContext('2d').getImageData(0,0,W,H).data
  if(mobile)phonePixels(L.links,linkA)
  const satX=2*(ORBIT.sx+10), satY=2*ORBIT.sy
  for(let i=0,p=0;i<linkA.length;i++,p+=4){
    if(!linkA[p+3])continue
    maxLink=Math.max(maxLink,Math.hypot(i%W-satX,(i/W|0)-satY))
  }
  for(let i=0;i<kind.length;i++){
    kind[i]=occ.jets[i]?JET:occ.satellite[i]?SAT:occ.ships[i]?SHIP:occ.land[i]?LAND:occ.disc[i]?DISC:occ.stars[i]?STAR:0
  }
  // Per-cell timing depends on the artwork alone. Compute it once, including
  // neighbouring pixels sampled by the antialiased ring and link masks.
  for(const [name,id] of Object.entries({stars:STAR,disc:DISC,land:LAND,ships:SHIP,satellite:SAT,jets:JET})){
    cacheClock(occ[name],(x,y)=>timesFor(id,x,y))
  }
  for(const name of ['rings','links']){
    const hit=new Uint8Array(CW*CH)
    occupy(name==='links'?linkA:L.rings.getContext('2d').getImageData(0,0,W,H).data,hit)
    const padded=occ[name]=new Uint8Array(hit.length)
    for(let i=0;i<hit.length;i++)if(hit[i]){
      for(let row=-CW;row<=CW;row+=CW)for(let col=-1;col<=1;col++)padded[i+row+col]=1
    }
    const links=name==='links'
    cacheClock(padded,(x,y)=>{
      if(links){
        const ds=clamp(Math.hypot(x*CELL+1-satX,y*CELL+1-satY)/maxLink)
        return {out:.50+.45*ds,back:TIMES.links[0]+.65*ds}
      }
      return ringTimes(x,y)
    },.12,links ? .15 : .12)
  }
  buildGap()
  built=true
}
// Ring cells behind the satellite: visible once the ring is drawn, hidden as each satellite cell lands.
const gap={cells:[],ring:[],sat:[]}
function ringTimes(x,y){
  const [dx,dy]=drawing(x,y)
  let a=Math.atan2(dx-ORBIT.cx,-(dy-ORBIT.cy))/(2*Math.PI)
  if(a<0)a++
  return {out:1.1+.9*(1-a),back:1.95+1.1*a}
}
function buildGap(){
  const hit=new Uint8Array(CW*CH)
  occupy(ORBIT.ringGap.getContext('2d').getImageData(0,0,W,H).data,hit)
  let left=CW,top=CH,right=0,bottom=0
  hit.forEach((on,i)=>{
    if(!on)return
    const x=i%CW,y=Math.floor(i/CW)
    left=Math.min(left,x);right=Math.max(right,x)
    top=Math.min(top,y);bottom=Math.max(bottom,y)
    gap.cells.push(i*4+3);gap.ring.push(ringTimes(x,y));gap.sat.push(timesFor(SAT,x,y))
  })
  gap.box=[left,top,right-left+1,bottom-top+1]
}
function satelliteAlpha(t,forward){
  return forward?1-ss(1.21,1.86,t):ss(3.55,4.46,t)
}
function drawGap(ctx,t,forward,phone){
  if(phone&&(forward?t<=1.21||t>=2.12:t<=1.95||t>=4.46))return
  const key=forward?'out':'back',shown=(at,d)=>{const s=ss(at,at+d,t);return forward?1-s:s}
  const d=maskPix.data
  let any=false
  if(phone){
    const [x,y,w,h]=gap.box
    for(let row=y;row<y+h;row++)d.fill(0,(row*CW+x)*4,(row*CW+x+w)*4)
  }else d.fill(0)
  gap.cells.forEach((p,j)=>{
    const sat=phone?satelliteAlpha(t,forward):shown(gap.sat[j][key],forward?.08:.10)
    const a=Math.round(255*shown(gap.ring[j][key],.12)*(1-sat))
    if(a){d[p]=a;any=true}
  })
  if(!any)return
  if(phone){
    // Only the few ring pixels under the satellite need this extra composite.
    const [x,y,w,h]=gap.box,X=x*2,Y=y*2,bw=w*2,bh=h*2
    const buf=gap.buf||(gap.buf=phoneMaskCtx().createImageData(w,h))
    const gd=buf.data
    gd.fill(0)
    any=false
    for(let j=0;j<gap.cells.length;j++){
      const idx=gap.cells[j]>>2,gx=(idx%CW)-x,gy=(idx/CW|0)-y
      const sat=satelliteAlpha(t,forward)
      const a=Math.round(255*shown(gap.ring[j][key],.12)*(1-sat))
      if(a){gd[(gy*w+gx)*4+3]=a;any=true}
    }
    if(!any)return
    const pm=phoneMaskCtx(),ps=phoneScratchCtx()
    pm.putImageData(buf,0,0)
    ps.save()
    ps.beginPath();ps.rect(X,Y,bw,bh);ps.clip()
    ps.clearRect(X,Y,bw,bh)
    ps.drawImage(ORBIT.ringGap,X,Y,bw,bh,X,Y,bw,bh)
    ps.globalCompositeOperation='destination-in'
    ps.imageSmoothingEnabled=false
    ps.drawImage(pm.canvas,0,0,w,h,X,Y,bw,bh)
    ps.restore()
    ctx.drawImage(ps.canvas,X,Y,bw,bh,X,Y,bw,bh)
    return
  }
  mg.putImageData(maskPix,0,0)
  sg.clearRect(0,0,W,H)
  sg.drawImage(ORBIT.ringGap,0,0)
  sg.globalCompositeOperation='destination-in'
  sg.imageSmoothingEnabled=false
  sg.drawImage(mask,0,0,CW,CH,0,0,W,H)
  sg.globalCompositeOperation='source-over'
  ctx.drawImage(scratch,0,0)
}

const clocks=new Map()
function cacheClock(hold,compute,release=.08,arrival=.10){
  const n=hold.reduce((sum,bit)=>sum+bit,0)
  const offsets=new Uint32Array(n)
  const make=duration=>({duration,values:new Float32Array(n),first:Infinity,last:-Infinity})
  const out=make(release),back=make(arrival)
  let j=0
  for(let i=0;i<hold.length;i++)if(hold[i]){
    const times=compute(i%CW,Math.floor(i/CW))
    offsets[j]=i*4+3
    for(const key of ['out','back']){
      const clock=key==='out'?out:back, t=times[key]
      clock.values[j]=t
      clock.first=Math.min(clock.first,t)
      clock.last=Math.max(clock.last,t+clock.duration)
    }
    j++
  }
  clocks.set(hold,{offsets,out,back})
}
const empty=document.createElement('canvas')
// The disc has over 250,000 occupied cells. Store a dense map of
// release times once. Each frame needs only one lookup per mask pixel.
const discMaps=new Map()
const bins=2048,discAlpha=new Uint8Array(bins+2)
function discMap(clock,offsets){
  let map=discMaps.get(clock)
  const step=(clock.last-clock.first)/bins
  if(!map){
    map=new Uint16Array(CW*CH)
    for(let j=0;j<offsets.length;j++)map[offsets[j]>>2]=1+Math.round((clock.values[j]-clock.first)/step)
    discMaps.set(clock,map)
  }
  return map
}
// Keep full-size source coordinates, but composite just the occupied
// rectangle. The one-cell margin preserves linear filtering at the rim.
function phoneBounds(hold){
  const clock=clocks.get(hold)
  if(clock.box)return clock.box
  let x=CW,y=CH,right=0,bottom=0
  for(const offset of clock.offsets){
    const i=offset>>2,u=i%CW,v=i/CW|0
    x=Math.min(x,u);y=Math.min(y,v)
    right=Math.max(right,u);bottom=Math.max(bottom,v)
  }
  x=Math.max(0,x-1);y=Math.max(0,y-1)
  return clock.box=[x,y,Math.min(CW,right+2)-x,Math.min(CH,bottom+2)-y]
}
// Phone 2D fallback keeps cropped buffers per layer on GPU-backed canvases
// (willReadFrequently forces slow CPU destination-in compositing) to cut uploads and fills.
let pMask,pScratch,starCells
function phoneMaskCtx(){
  if(!pMask){
    const c=document.createElement('canvas');c.width=CW;c.height=CH
    pMask=c.getContext('2d')
  }
  return pMask
}
function phoneScratchCtx(){
  if(!pScratch){
    const c=document.createElement('canvas');c.width=W;c.height=H
    pScratch=c.getContext('2d')
  }
  return pScratch
}
function cropClock(hold){
  const clock=clocks.get(hold)
  if(clock.local)return clock.local
  const [bx,by,bw,bh]=phoneBounds(hold)
  const n=clock.offsets.length,local=new Uint32Array(n)
  for(let j=0;j<n;j++){
    const i=clock.offsets[j]>>2
    local[j]=(((i/CW|0)-by)*bw+((i%CW)-bx))*4+3
  }
  return clock.local={local,buf:phoneMaskCtx().createImageData(bw,bh),bw,bh}
}
function cropDiscMap(hold,clock){
  if(clock.cropMap)return clock.cropMap
  const [bx,by,bw,bh]=phoneBounds(hold),offsets=clocks.get(hold).offsets
  const full=discMap(clock,offsets),map=new Uint16Array(bw*bh)
  for(let y=0;y<bh;y++)map.set(full.subarray((by+y)*CW+bx,(by+y)*CW+bx+bw),y*bw)
  return clock.cropMap={map,buf:phoneMaskCtx().createImageData(bw,bh),bw,bh,lastAlpha:new Uint8Array(bins+2),dirty:true}
}
function preparePhone(){
  for(const name of ['disc','land','stars','rings','links'])phoneBounds(occ[name])
  const {out,back,offsets}=clocks.get(occ.disc)
  discMap(out,offsets);discMap(back,offsets)
  cropDiscMap(occ.disc,out);cropDiscMap(occ.disc,back)
  for(const name of ['land','rings','links'])cropClock(occ[name])
  if(!starCells){
    const sc=clocks.get(occ.stars)
    starCells={x:new Uint16Array(sc.offsets.length),y:new Uint16Array(sc.offsets.length),out:sc.out.values,back:sc.back.values}
    for(let j=0;j<sc.offsets.length;j++){
      const i=sc.offsets[j]>>2
      starCells.x[j]=(i%CW)*2;starCells.y[j]=(i/CW|0)*2
    }
  }
}
function drawPhoneStars(ctx,t,forward){
  const {out,back}=clocks.get(occ.stars)
  const {values,first,last,duration}=forward?out:back
  if(forward?t<=first:t>=last){ctx.drawImage(ORBIT.layers.stars,0,0);return}
  if(forward?t>=last:t<=first)return
  const xs=starCells.x,ys=starCells.y,layer=ORBIT.layers.stars
  for(let j=0;j<values.length;j++){
    const u=clamp((t-values[j])/duration),a=u*u*(3-2*u)
    const alpha=forward?1-a:a
    if(alpha<=.002)continue
    ctx.globalAlpha=alpha
    ctx.drawImage(layer,xs[j],ys[j],2,2,xs[j],ys[j],2,2)
  }
  ctx.globalAlpha=1
}
function phoneDisc(clock,offsets,t,forward){
  const alpha=discAlpha,map=discMap(clock,offsets),step=(clock.last-clock.first)/bins
  for(let j=1;j<alpha.length;j++){
    const u=clamp((t-clock.first-(j-1)*step)/clock.duration),a=u*u*(3-2*u)
    alpha[j]=Math.round((forward?1-a:a)*255)
  }
  const d=maskPix.data
  for(let i=0;i<map.length;i++)d[4*i+3]=alpha[map[i]]
}
function drawMasked(layer,hold,id,t,forward,phone=false,target=null){
  const {offsets,out,back}=clocks.get(hold)
  const clock=forward?out:back
  const {values,first,last,duration}=clock
  if(forward?t<=first:t>=last)return layer
  if(forward?t>=last:t<=first)return empty
  if(phone&&target){
    const [x,y,w,h]=phoneBounds(hold),X=x*2,Y=y*2,width=w*2,height=h*2
    const pm=phoneMaskCtx(),ps=phoneScratchCtx()
    if(id===DISC){
      const cm=cropDiscMap(hold,clock),alpha=discAlpha,lastA=cm.lastAlpha
      const step=(clock.last-clock.first)/bins
      let changed=cm.dirty
      for(let j=1;j<alpha.length;j++){
        const u=clamp((t-clock.first-(j-1)*step)/clock.duration),a=u*u*(3-2*u)
        const v=Math.round((forward?1-a:a)*255)
        alpha[j]=v
        if(v!==lastA[j])changed=true
      }
      if(changed){
        lastA.set(alpha);cm.dirty=false
        const d=cm.buf.data,m=cm.map
        for(let i=0;i<m.length;i++)d[4*i+3]=alpha[m[i]]
      }
      pm.putImageData(cm.buf,0,0)
    }else{
      const cl=cropClock(hold),d=cl.buf.data,local=cl.local
      d.fill(0)
      for(let j=0;j<values.length;j++){
        const u=clamp((t-values[j])/duration),a=u*u*(3-2*u)
        d[local[j]]=Math.round((forward?1-a:a)*255)
      }
      pm.putImageData(cl.buf,0,0)
    }
    ps.save()
    ps.beginPath();ps.rect(X,Y,width,height);ps.clip()
    ps.clearRect(X,Y,width,height)
    ps.drawImage(layer,X,Y,width,height,X,Y,width,height)
    ps.globalCompositeOperation='destination-in'
    ps.imageSmoothingEnabled=id===0
    ps.drawImage(pm.canvas,0,0,w,h,X,Y,width,height)
    ps.restore()
    target.drawImage(ps.canvas,X,Y,width,height,X,Y,width,height)
    return empty
  }
  const d=maskPix.data
  if(phone&&id===DISC)phoneDisc(clock,offsets,t,forward)
  else {
    d.fill(0)
    for(let j=0;j<offsets.length;j++){
      const u=clamp((t-values[j])/duration),a=u*u*(3-2*u)
      d[offsets[j]]=Math.round((forward?1-a:a)*255)
    }
  }
  mg.putImageData(maskPix,0,0)
  sg.clearRect(0,0,W,H)
  sg.drawImage(layer,0,0)
  sg.globalCompositeOperation='destination-in'
  sg.imageSmoothingEnabled=id===0
  sg.drawImage(mask,0,0,CW,CH,0,0,W,H)
  sg.globalCompositeOperation='source-over'
  return scratch
}
function satCanvas(){return [2*(ORBIT.sx+10),2*ORBIT.sy]}
function guideProgress(t,forward){
  return forward?1-ss(.75,1.28,t):ss(TIMES.satDone,TIMES.guidesDone,t)
}
let phoneGuides
function measurePhoneGuides(){
  if(guides)phoneGuides={box:orbit.getBoundingClientRect(),gbox:guides.getBoundingClientRect()}
}
let lastBelow=null,lastGuide=null,lastIntro=null,lastGrid=null,phoneCleared=false
function clearPhoneDomCache(){lastBelow=lastGuide=lastIntro=lastGrid=null;phoneCleared=false}
function wipeGuides(t,forward,phone){
  if(!guides)return
  const p=guideProgress(t,forward)
  if(phone&&p===lastGuide)return
  if(phone)lastGuide=p
  if(p<=0){guides.style.opacity=0;guides.style.webkitMaskImage=guides.style.maskImage='none';return}
  if(p>=1){guides.style.opacity='';guides.style.webkitMaskImage=guides.style.maskImage='';return}
  const {box,gbox}=phone&&phoneGuides||{box:orbit.getBoundingClientRect(),gbox:guides.getBoundingClientRect()}
  const k=Math.min(box.width/W,box.height/H)
  const ox=box.left+(box.width-W*k)/2, oy=box.top+(box.height-H*k)/2
  const [sx,sy]=satCanvas()
  const mx=ox+sx*k-gbox.left, my=oy+sy*k-gbox.top
  const reach=Math.hypot(Math.max(mx,gbox.width-mx),Math.max(my,gbox.height-my))+24
  // Start and end a full feather outside, so the first and last frames fade in without a jump.
  const feather=Math.max(18,reach*.08), r=p*(reach+2*feather)-feather
  const image=`radial-gradient(circle at ${mx}px ${my}px,#000 ${Math.max(0,r-feather)}px,transparent ${Math.max(0,r+feather)}px)`
  guides.style.opacity=1
  guides.style.webkitMaskImage=guides.style.maskImage=image
}
function wipeIntro(t,forward,phone){
  const progress=forward?1-ss(.94,1.65,t):ss(3.12,4.34,t)
  if(phone&&progress===lastIntro)return
  if(phone)lastIntro=progress
  if(progress>=1){intro.style.opacity=intro.style.maskImage=intro.style.webkitMaskImage='';return}
  if(progress<=0){intro.style.opacity=0;intro.style.maskImage=intro.style.webkitMaskImage='';return}
  intro.style.opacity=forward?1:progress
  const edge=progress*140-20
  const image='linear-gradient('+(forward?'to bottom':'to right')+',#000 '+(edge-20)+'%,transparent '+(edge+20)+'%)'
  intro.style.webkitMaskImage=intro.style.maskImage=image
}
function wipeGrid(t,forward,phone){
  const g=forward?1-ss(1.55,2.25,t):ss(2.05,3.15,t)
  if(phone&&g===lastGrid)return
  if(phone)lastGrid=g
  stage.style.setProperty('--grid',String(g))
}
function restPose(){
  clearPhoneDomCache()
  for(const section of below)section.style.opacity=''
  intro.style.opacity=intro.style.maskImage=intro.style.webkitMaskImage=''
  if(guides){guides.style.opacity='';guides.style.webkitMaskImage=guides.style.maskImage=''}
  stage.style.removeProperty('--grid')
  ORBIT.paint(orbit)
  masked=false
}

let masked=false // the canvas holds a partly dissolved frame
// Keep the entire phone formation in the globe's native coordinate system.
// Each 180px sprite has the same scale and origin as its resting counterpart.
function phoneCraft(ctx,t,forward){
  const draw=(layer,alpha)=>{
    if(alpha<=0)return
    ctx.globalAlpha=alpha
    ctx.drawImage(layer,0,0)
    ctx.globalAlpha=1
  }
  draw(ORBIT.layers.ships,forward?1-ss(.99,1.39,t):ss(3.89,4.68,t))
  draw(ORBIT.layers.satellite,satelliteAlpha(t,forward))
  if(!forward)return draw(ORBIT.layers.jets,ss(3.77,4.63,t))
  if(t<=TIMES.fwdJetHide)return draw(ORBIT.layers.jets,1)
  ORBIT.jets.forEach(([x,y],i)=>{
    const a=Math.max(0,t-[.82,.72,.92][i])
    if(a>1.6)return
    const scale=572/(486*1080/1184)
    const d=(60*a+330*a*a+1050*a*a*a)*scale
    const size=180*(1+.32*ss(0,1,a))
    const px=2*(x+10)+.903*d
    ctx.save()
    ctx.globalAlpha=1-ss(W-size,W-size*.42,px)
    ctx.translate(px,2*y-.43*d-40*a*a*scale)
    ctx.rotate(-.10*ss(0,.8,a))
    ctx.drawImage(ORBIT.jetSprites,i*180,0,180,180,-size/2,-size/2,size,size)
    ctx.restore()
  })
}
function showLayers(t,forward,phone=false,domOnly=false){
  build()
  const landed=!forward&&t>=TIMES.headerDone
  const intact=forward&&t<=.50
  // Leave the resting bitmap untouched until the first link grain starts, so the click cannot re-rasterize it.
  if(intact){
    if(masked)return restPose() // running backwards: finish the last masked grains
    clearPhoneDomCache()
    for(const section of below)section.style.opacity=''
    intro.style.opacity=intro.style.maskImage=intro.style.webkitMaskImage=''
    if(guides){guides.style.opacity='';guides.style.webkitMaskImage=guides.style.maskImage=''}
    stage.style.removeProperty('--grid')
    return
  }
  if(landed){restPose();return}
  masked=true
  const bOp=forward?1-ss(.48,1.05,t):ss(4.55,TIMES.headerDone,t)
  if(!phone||bOp!==lastBelow){
    if(phone)lastBelow=bOp
    for(const section of below)section.style.opacity=bOp
  }
  wipeIntro(t,forward,phone)
  wipeGuides(t,forward,phone)
  wipeGrid(t,forward,phone)
  if(phone&&domOnly)return
  if(phone&&!forward&&t<1.75){
    if(!phoneCleared){
      const ctx=orbit.getContext('2d',{willReadFrequently:true})
      ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H)
      phoneCleared=true
    }
    return
  }
  phoneCleared=false
  const ctx=orbit.getContext('2d',{willReadFrequently:true})
  ctx.setTransform(1,0,0,1,0,0)
  ctx.globalAlpha=1
  ctx.globalCompositeOperation='source-over'
  ctx.clearRect(0,0,W,H)
  function composite(name,id){
    if(phone&&name==='stars'){drawPhoneStars(ctx,t,forward);return}
    const layer=drawMasked(ORBIT.layers[name],occ[name],id,t,forward,phone,ctx)
    if(layer!==empty)ctx.drawImage(layer,0,0)
  }
  composite('stars',STAR)
  composite('disc',DISC)
  composite('land',LAND)
  composite('rings',0)
  drawGap(ctx,t,forward,phone)
  if(phone&&forward){
    const a=1-ss(.5,.72,t)
    if(a>0){ctx.globalAlpha=a;ctx.drawImage(ORBIT.layers.links,0,0);ctx.globalAlpha=1}
  }else composite('links',0)
  if(phone)return phoneCraft(ctx,t,forward)
  ctx.drawImage(drawMasked(ORBIT.layers.ships,occ.ships,SHIP,t,forward),0,0)
  ctx.drawImage(drawMasked(ORBIT.layers.satellite,occ.satellite,SAT,t,forward),0,0)
  if(!forward||t<=TIMES.fwdJetHide)ctx.drawImage(drawMasked(ORBIT.layers.jets,occ.jets,JET,t,forward),0,0)
}

function resetLayers(){restPose()}

function phoneData(){
  build();preparePhone()
  return {clocks,occ,gap,phoneBounds,satelliteAlpha,starCells,W,H,CW,CH,TIMES}
}

function timeAt(px,py,id){
  build()
  const cx=clamp(px/CELL|0,0,CW-1), cy=clamp(py/CELL|0,0,CH-1), i=cy*CW+cx
  const use=id||kind[i]
  const times=use?timesFor(use,cx,cy):{out:0,back:0}
  return {kind:kind[i],id:use,out:times.out,back:times.back,cx,cy}
}

build()
return {measurePhoneGuides,preparePhone,phoneData,phonePixels,showLayers,resetLayers,timeAt,timesFor,TIMES,CELL,CW,CH,W,H,LAND,SHIP,SAT,JET,STAR,DISC,
  maxLink:()=>maxLink, get kind(){return kind}, get occ(){return occ}}
})()
