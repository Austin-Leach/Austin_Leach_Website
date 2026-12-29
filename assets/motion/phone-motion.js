// Portrait-only renderer. All endpoints use the resting elements' CSS coordinates.
window.phoneMotion=(()=>{
const clamp=x=>Math.max(0,Math.min(1,x))
function smooth(a,b,t){const v=clamp((t-a)/(b-a));return v*v*(3-2*v)}
function context(w,h,read=true){
  const c=document.createElement('canvas');c.width=w;c.height=h
  return c.getContext('2d',read?{willReadFrequently:true}:undefined)
}
const T=THORN_DATA
let prepared
function warm(){
  return prepared??=Promise.all([T.growth,T.petalAtlas].map(async url=>{
    const img=new Image();img.src=url;await img.decode();return img
  })).then(([growth,atlas])=>{
    const ctx=context(1546,768)
    const read=img=>{ctx.clearRect(0,0,1546,768);ctx.drawImage(img,0,0);return ctx.getImageData(0,0,1546,768).data}
    const clock=read(growth)
    const ink=[],bloom=[],petals=context(1152,640)
    petals.drawImage(atlas,0,0)
    const tex=petals.getImageData(0,0,1152,640)
    for(let j=0;j<tex.data.length;j+=4){
      const d=tex.data,a=d[j],v=a?Math.min(1,d[j+1]/a):0
      d[j]=255*v;d[j+1]=250*v;d[j+2]=243*v;d[j+3]=a
    }
    // Read the atlas once, then retain only the draw-optimized version.
    petals.canvas.width=petals.canvas.height=0
    const sprites=context(1152,640,false)
    sprites.putImageData(tex,0,0)
    // Retain the source artwork's geodesic growth times, including root tips.
    for(let j=0;j<clock.length;j+=4){
      if(clock[j+2]<50)continue
      const i=j/4,x=i%1546,y=i/1546|0
      const hash=Math.sin(i*78.23)*43758.5
      const grow=(clock[j]*256+clock[j+1])*8/65535
      const drop=1.16+.94*(1-x/1546)+.52*y/768+.16*Math.sin(x*.016+y*.01)+.29*(hash-Math.floor(hash))
      ink.push({i,x,y,grow,drop,alpha:clock[j+2]})
    }
    for(const [x,y,r,o,at] of T.flowers)bloom.push({x,y,r,o,at})
    // Only revisit pixels whose fade overlaps the current interval.
    function buckets(key){
      const rows=[]
      for(const p of ink)(rows[Math.floor(p[key]*30)]??=[]).push(p)
      return rows
    }
    const buf=ctx.createImageData(1546,768)
    ctx.canvas.width=ctx.canvas.height=0
    return {ink,bloom,petals:sprites.canvas,inkLayer:context(1546,768,false),buf,grow:buckets('grow'),drop:buckets('drop')}
  }).catch(error=>{prepared=undefined;throw error})
}
function create(data,forward,canvas,rect,orbit,intro){
  const W=innerWidth,H=innerHeight,dpr=Math.min(2,devicePixelRatio||1)
  if(canvas.width!==Math.round(W*dpr))canvas.width=Math.round(W*dpr)
  if(canvas.height!==Math.round(H*dpr))canvas.height=Math.round(H*dpr)
  const g=canvas.getContext('2d')
  g.setTransform(dpr,0,0,dpr,0,0)
  const k=rect.width/1546,ky=rect.height/768
  const box=orbit.getBoundingClientRect(),s=Math.min(box.width/1320,box.height/1400)
  const ox=box.left+box.width/2-660*s,oy=box.top+box.height/2-700*s
  const {inkLayer,buf}=data
  // Reinitialize even after an interrupted run.
  buf.data.fill(0)
  if(!forward)for(const p of data.ink)buf.data[p.i*4+3]=p.alpha
  inkLayer.putImageData(buf,0,0)
  let seed=1283
  function rand(){seed=Math.imul(1664525,seed)+1013904223|0;return (seed>>>0)/4294967296}
  const grains=[],sparks=[],petals=[]
  const {ink,bloom}=data
  function grain(x,y,release,back){
    const p=ink[Math.floor(rand()*ink.length)]
    const mx=rect.left+p.x*k,my=rect.top+p.y*ky
    const start=forward?release:p.drop
    const srcX=forward?x:mx,srcY=forward?y:my
    const dx=forward?mx:x,dy=forward?my:y
    const base=Math.max(3,Math.min(W-4,srcX+W*.085*(rand()+rand()-1)))
    const land=start+Math.sqrt(Math.max(.01,1-srcY/H))*(.6+.45*rand())
    // Late grains can reach an already growing branch. Never shorten
    // their fall or omit the flight from the floor to make a deadline.
    const end=Math.max(land+.55,forward?p.grow+.08:3.36+(back-.8)/1.85)
    const lift=Math.max(land+.04,end-(forward?1.05:1.24)-.38*rand())
    grains.push({srcX,srcY,dx,dy,start,base,land,lift,end,sw:rand()*2-1,phase:rand()*6.28})
  }
  // Sample the visible pixels of each live layer, not the enclosing rectangles.
  function sample(layer,count,emit){
    const list=HERO.phonePixels(layer)
    for(let n=0;n<count;n++){
      const i=list[Math.floor(rand()*list.length)],x=i%1320,y=i/1320|0
      emit(ox+x*s,oy+y*s,x,y,n)
    }
  }
  sample(ORBIT.layers.land,3500,(x,y,u,v)=>{
    const time=HERO.timeAt(u,v,HERO.LAND)
    grain(x,y,time.out+.05,time.back+.05)
  })
  sample(ORBIT.layers.satellite,420,(x,y)=>grain(x,y,1.22+.62*rand(),3.55+.85*rand()))
  sample(ORBIT.layers.ships,150,(x,y)=>grain(x,y,1+.34*rand(),3.9+.7*rand()))
  const text=context(Math.ceil(W),Math.ceil(H))
  for(const word of intro.querySelectorAll('h1 span')){
    const b=word.getBoundingClientRect(),css=getComputedStyle(word)
    text.font=css.fontWeight+' '+css.fontSize+' Inter,sans-serif'
    text.letterSpacing=css.letterSpacing;text.textBaseline='middle'
    text.save();text.translate(b.left,b.top+b.height*.52);text.transform(1,0,-.325,1,b.height*.16,0)
    text.fillText(word.textContent.toUpperCase(),0,0,word.offsetWidth)
    text.restore()
  }
  const labels=text.getImageData(0,0,text.canvas.width,text.canvas.height).data,letters=[]
  for(let i=3;i<labels.length;i+=4)if(labels[i]>128)letters.push(i>>2)
  const ib=intro.getBoundingClientRect()
  for(let i=0;i<2100&&letters.length;i++){
    const j=letters[Math.floor(rand()*letters.length)],x=j%text.canvas.width,y=j/text.canvas.width|0
    grain(x,y,1.02+.53*(1-(y-ib.top)/ib.height)+rand()*.1,3.24+.91*x/W)
  }
  // Use the browser's actual line breaks for the copy and button labels.
  text.clearRect(0,0,W,H)
  text.letterSpacing='0px'
  const actions=intro.querySelector('.actions').getBoundingClientRect()
  for(const el of intro.querySelectorAll('#statement,.actions a')){
    const css=getComputedStyle(el),range=document.createRange()
    text.font=css.fontWeight+' '+css.fontSize+' Inter,sans-serif'
    const nodes=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
    while(nodes.nextNode()){
      const node=nodes.currentNode
      for(const word of node.data.matchAll(/\S+/g)){
        range.setStart(node,word.index);range.setEnd(node,word.index+word[0].length)
        const r=range.getBoundingClientRect()
        if(r.width)text.fillText(word[0],r.left,r.top+r.height/2,r.width)
      }
    }
  }
  const copy=text.getImageData(0,0,text.canvas.width,text.canvas.height).data
  for(let i=3;i<copy.length;i+=4)if(copy[i]>128&&rand()<.075){
    const j=i>>2,x=j%text.canvas.width,y=j/text.canvas.width|0
    grain(x,y,1.02+.53*(1-(y-ib.top)/ib.height)+rand()*.1,(y>=actions.top?4.03:3.84)+rand()*.45)
  }
  text.canvas.width=text.canvas.height=0
  if(forward)sample(ORBIT.layers.links,215,(x,y,u,v,i)=>{
    const flower=bloom[i%9]
    
    sparks.push({x,y,at:.5+.19*rand(),
      dx:rect.left+k*flower.x,dy:rect.top+ky*flower.y,end:flower.at+.15*rand(),
      sw:rand()*2-1,phase:rand()*6.28})
  })
  T.petals.forEach(([index,angle,open,x,y],i)=>{
    const f=bloom[index],at=.28+.93*(1-x/1546)+rand()*.54
    petals.push({i,x,y,f,at,open,drift:rand()*2-1,phase:rand()*6.28})
  })
  const columns=Math.ceil(W/2),piles=new Float32Array(columns),floor=new Float32Array(columns)
  const colors=['#696964','#a19c93','#c9c6bd','#ebe6da']
  const dot=clamp(W/420)*1.2
  let lastInk=-1,previous=0
  function draw(t){
    g.clearRect(0,0,W,H)
    piles.fill(0)
    for(const p of grains)if(t>=p.land&&t<p.lift)piles[p.base>>1]++
    const idx=x=>Math.max(0,Math.min(columns-1,x))
    for(let x=0;x<columns;x++){
      let sum=0
      for(let r=-6;r<=6;r++)sum+=piles[idx(x+r)]*(7-Math.abs(r))
      floor[x]=sum/49*W/850
    }
    g.fillStyle='#8d8981'
    for(let x=0;x<columns;x++)if(floor[x])g.fillRect(x*2,H-floor[x],2,floor[x])
    for(let c=0;c<4;c++){
      g.fillStyle=colors[c]
      g.globalAlpha=.69
      for(let i=c;i<grains.length;i+=4){
        const p=grains[i]
        if(t<p.start||t>=p.end)continue
        const h=floor[p.base>>1]
        let x,y
        if(t<p.land){
          const u=clamp((t-p.start)/(p.land-p.start)),z=u*u
          x=p.srcX+(p.base-p.srcX)*u+8*Math.sin(Math.PI*u)*Math.sin(p.phase+u*5)
          y=p.srcY+(H-h-p.srcY)*z
        }else if(t<p.lift){
          x=p.base;y=H-h*(i%73)/73
        }else{
          const u=smooth(p.lift,p.end,t),arc=Math.sin(u*Math.PI)
          x=p.base+(p.dx-p.base)*u+arc*(p.sw*W*.13+Math.sin(6*u+p.phase)*8)
          y=H-h+(p.dy-H+h)*u+arc*(forward?5:W*.13)*p.sw
        }
        g.fillRect(x,y,dot,dot)
      }
    }
    g.globalAlpha=1
    const frame=Math.floor((forward?Math.min(t,6):Math.max(t,1))*30)
    const showInk=forward?t>=2.78:t<3.25
    if(showInk&&frame!==lastInk){
      lastInk=frame
      const d=buf.data,rows=forward?data.grow:data.drop
      const low=Math.floor((Math.min(t,previous)-(forward?.15:.05))*30)
      const high=Math.floor((Math.max(t,previous)+(forward?0:.05))*30)
      let x0=1546,y0=768,x1=-1,y1=-1
      for(let j=Math.max(0,low);j<=high;j++){
        if(!rows[j])continue
        for(const p of rows[j]){
          const u=forward?(t-p.grow)/.15:(p.drop+.05-t)/.10
          const index=p.i*4+3,old=d[index]
          d[index]=p.alpha*clamp(u)
          if(old===d[index])continue
          x0=Math.min(x0,p.x);x1=Math.max(x1,p.x)
          y0=Math.min(y0,p.y);y1=Math.max(y1,p.y)
        }
      }
      previous=t
      if(x1>=0)inkLayer.putImageData(buf,0,0,x0,y0,x1-x0+1,y1-y0+1)
    }
    if(showInk){
      g.drawImage(inkLayer.canvas,rect.left,rect.top,rect.width,rect.height)
    }
    if(forward){
      g.fillStyle='#ffcd51'
      for(const p of sparks){
        if(t<p.at||t>p.end)continue
        const u=smooth(p.at,p.end,t),arc=Math.sin(Math.PI*u)
        const x=p.x+(p.dx-p.x)*u+arc*(p.sw*W*.38+Math.sin(u*9+p.phase)*18)
        const y=p.y+(p.dy-p.y)*u+arc*(Math.cos(u*6+p.phase)*H*.14+H*.1)
        g.globalAlpha=.64+.34*Math.sin(t*7+p.phase)
        g.fillRect(x,y,1.6,1.6)
      }
      g.globalAlpha=1
    }
    for(const f of bloom){
      const a=forward?smooth(f.at-.1,f.at+.31,t):1-smooth(.7,1.7,t)
      if(!a)continue
      g.beginPath();g.arc(rect.left+f.x*k,rect.top+f.y*ky,f.r*k*a,0,2*Math.PI)
      g.fillStyle='#f3b321';g.fill();g.strokeStyle='black';g.lineWidth=.9;g.stroke()
    }
    for(const p of petals){
      const u=forward?smooth(p.open,p.open+.57,t):1
      if(!u)continue
      const fall=forward?0:clamp((t-p.at)/(1.25+.26*p.drift))
      const x=rect.left+p.x*k+fall*(p.drift*W*.09+12*Math.sin(t*7+p.phase))
      const startY=rect.top+p.y*ky
      const y=startY+(H-6-floor[idx(x>>1)]-startY)*fall**1.55
      g.save();g.translate(x,y);g.rotate(forward?-.4*(1-u):fall*(2+p.drift*4))
      g.globalAlpha=forward?1:1-smooth(1,1.19,(t-p.at)/(1.25+.26*p.drift))
      const size=128*k*u
      g.drawImage(data.petals,p.i%9*128,Math.floor(p.i/9)*128,128,128,-size/2,-size/2,size,size)
      g.restore()
    }
  }
  return draw
}
return {warm,create}
})()
