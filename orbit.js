// The live hero globe (../../orbit.js), drawn as separate layers so the film can take it apart.
// Stacked in order, the layers reproduce the live drawing.
window.ORBIT=(()=>{
let c, LAND=false
const land=FILM_DATA.land
const paper='#f2f0eb',black='#090d10',slate='#86959f',dim='#425562',tau=2*Math.PI
function stroke(shape,color=paper,w=1.4,fill=null){
 const p=typeof shape==='string'?new Path2D(shape):shape
 if(fill){c.fillStyle=fill;c.fill(p)}
 if(color){c.strokeStyle=color;c.lineWidth=w;c.stroke(p)}
}
function line(x,y,u,v,col,w){stroke('M'+x+' '+y+'L'+u+' '+v,col,w)}
function ring(x,y,r,col,w,fill){const p=new Path2D();p.arc(x,y,r,0,tau);stroke(p,col,w,fill)}
function place(x,y,s,a,fn){c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);fn();c.restore()}

function satellite(x,y,s){
 place(x,y,s,.76,()=>{
 for(let i=0;i<4;i++){
   c.rotate(Math.PI/2)
   stroke('M-10 20H10V62H-10ZM-10 67H10V108H-10Z',paper,1.55,black)
   line(0,16,0,20,slate,2)

 }
 ring(0,0,16,paper,1.7,black)
 })
}
function beam(x,y,u,v){
   const yellow='#ffcf58',head='M0 0L-16 -5L-13 0L-16 5Z'
   c.save()
   c.setLineDash([8,6])
   line(x,y,u,v,black,5.8)
   line(x,y,u,v,yellow,2.65)
   c.restore()
   place(u,v,1,Math.atan2(v-y,u-x),()=>{stroke(head,black,4,black);stroke(head,yellow,1,yellow)})
}
function sea(x,y,s){
 place(x,y,s,0,()=>stroke('M-25 0H-7V-7H1V-12H4V-5H13V-2L25 -3L19 4H-20Z',paper,1,paper))
}

function fighter(x,y,s){
 place(x,y,s,-.42,()=>{
  // Swept wings, paired stabilizers and a notch between the engines.
  stroke('M43 0L25 -4L16 -4L14 -8L8 -8L-13 -26L-20 -26L-18 -9L-24 -8L-33 -17L-39 -17L-35 -6L-37 -2L-30 0L-37 2L-35 6L-39 17L-33 17L-24 8L-18 9L-20 26L-13 26L8 8L14 8L16 4L25 4Z',black,2,paper)
  stroke('M-31 -5L-11 -4M-31 5L-11 4',black,2.6)
 })
}
const cx=342,cy=390
const steel='#92979d',white='#f2f0eb',rad=Math.PI/180
function path(points,color,width=1){
  c.beginPath()
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
  c.strokeStyle=color
  c.lineWidth=width
  c.stroke()
}
function circle(r,color){
  c.beginPath()
  c.arc(cx,cy,r,0,tau)
  c.strokeStyle=color
  c.lineWidth=1
  c.stroke()
}
function globe(R,longitude=-52){
  c.save()
  c.translate(cx,cy)
  c.rotate(6*rad)
  c.beginPath()
  c.arc(0,0,R,0,tau)
  c.clip()
  if(!LAND){c.fillStyle='#101519'
  c.fill()}
  // Orthographic projection with adjustable central longitude, centered on the Atlantic at 28 N, 52 W.
  const tilt=28*rad, sin=Math.sin(tilt), cos=Math.cos(tilt)
  function project(lat,lon){
    const y=Math.sin(lat*rad), r=Math.cos(lat*rad), z=r*Math.cos(lon*rad)
    return [R*r*Math.sin(lon*rad), R*(z*sin-y*cos), z*cos+y*sin]
  }
  function curve(lat,lon,stepLat,stepLon,n,color,width){
    let points=[]
    for(let j=0;j<=n;j++){
      const p=project(lat+stepLat*j,lon+stepLon*j)
      if(p[2]>=0)points.push(p)
      else if(points.length){path(points,color,width);points=[]}
    }
    if(points.length)path(points,color,width)
  }
  if(!LAND)for(let lon=-180;lon<180;lon+=15)curve(-90,lon,1,0,180,'#45494c',.75)
  if(!LAND)for(let lat=-75;lat<=75;lat+=15)curve(lat,-180,0,1,360,'#45494c',.75)
  if(!LAND){c.restore();return}
  const stride=Math.max(1,Math.round(240/R))
  for(let i=0;i<land.length;i+=stride){
    const row=land[i], lat=i/2-89.75
    for(let j=0;j<row.length;j+=2){
      let prev
      for(let x=row[j];;x=Math.min(x+2,row[j+1])){
        const p=project(lat,x-longitude)
        if(prev && prev[2]>=0 && p[2]>=0){
          const light=Math.max(0,.52*p[2]-.78*p[0]/R-.34*p[1]/R)
          c.globalAlpha=.29+.71*light
          path([prev,p],white,Math.max(.85,R*stride*.0055))
        }
        prev=p
        if(x===row[j+1])break
      }
    }
  }
  c.restore()
}


const sx=89, sy=105, ships=[[231,442],[397,491],[438,521]]
const targets=[[231,442,16],[397,491,16],[427,362,76]]
const jets=[[51,-9,.96],[-22,-37,.92],[-49,24,1]].map(([x,y,s])=>[427+x*.95,362+y*.95,s*.95])
function layer(fn){
  const canvas=document.createElement('canvas')
  canvas.width=1320;canvas.height=1400
  c=canvas.getContext('2d',{willReadFrequently:true})
  c.scale(2,2);c.translate(10,0);c.lineJoin='round';c.lineCap='round'
  fn()
  return canvas
}
function links(){
  for(const [x,y,pad] of targets){
    const a=Math.atan2(y-sy,x-sx)
    beam(sx,sy,x-pad*Math.cos(a),y-pad*Math.sin(a))
  }
}
const layers={
  stars:layer(()=>{for(let i=0;i<105;i++)ring((i*397%647),i*i*53%697,.38+(i%3)*.16,null,0,dim)}),
  disc:layer(()=>{LAND=false;globe(286)}),
  land:layer(()=>{LAND=true;globe(286)}),
  rings:layer(()=>{circle(286*1.06,'#9ca7ad');circle(286,steel);circle(287,'#c1d4dd')}),
  links:layer(links),
  ships:layer(()=>ships.forEach(([x,y],i)=>sea(x,y,i?.6:.8))),
  satellite:layer(()=>satellite(sx,sy,.94)),
  jets:layer(()=>jets.forEach(j=>fighter(...j)))
}
// The ring behind the satellite. The film shows it until the satellite covers it.
const ringGap=layer(()=>{
  c.setTransform(1,0,0,1,0,0)
  c.drawImage(layers.rings,0,0)
  c.globalCompositeOperation='destination-in'
  c.drawImage(layers.satellite,0,0)
})
// Anything the satellite covers is punched out of the layers that move separately.
for(const name of ['rings','links']){
  const g=layers[name].getContext('2d')
  g.setTransform(1,0,0,1,0,0)
  g.globalCompositeOperation='destination-out'
  g.drawImage(layers.satellite,0,0)
}
const order=['stars','disc','land','rings','links','ships','satellite','jets']
function drawLayers(canvas){
  // Keep the resting bitmap size stable. Resetting width would drop the 2d state mid-transition.
  if(canvas.width!==1320||canvas.height!==1400){canvas.width=1320;canvas.height=1400}
  const g=canvas.getContext('2d',innerWidth<=760&&innerHeight>innerWidth?undefined:{willReadFrequently:true})
  g.setTransform(1,0,0,1,0,0)
  g.globalAlpha=1
  g.globalCompositeOperation='source-over'
  g.clearRect(0,0,1320,1400)
  order.forEach(n=>g.drawImage(layers[n],0,0))
}
let warmed=false
function paint(canvas){
  drawLayers(canvas)
  // Masked compositing can change later rasterization. Warm once so rest and the handoff paint match.
  if(!warmed&&window.HERO){
    warmed=true
    window.HERO.showLayers(2,true)
    drawLayers(canvas)
  }
}
// One jet per sprite, 180 x 180 texels around its centre.
const jetSprites=layer(()=>{
  c.setTransform(1,0,0,1,0,0)
  jets.forEach(([x,y,s],i)=>{c.save();c.translate(90+i*180,90);c.scale(2,2);fighter(0,0,s);c.restore()})
})
return {layers,ringGap,paint,targets,jets,jetSprites,ships,order,sx,sy,cx,cy,R:286}
})()
