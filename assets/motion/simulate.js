// Port of the grain simulations in the original gr.c (hero to thorn) and tr.c (dust to hero).
// Units are the clips' own pixels; the stage is simply as wide and tall as the desktop page.
// Runs once per window size in a worker and returns recordings the GPU can play at any frame rate, forwards or back.
window.simulate=function(input){
const {W,H,src,ink,dst,hero,heroInk,heroKind,duneTop,duneRGB,globe,seed}=input
let s=seed|0||88172645
const rnd=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return(s>>>8)/16777216}
const gs=()=>(rnd()+rnd()+rnd()+rnd()-2)*1.7
const cl=(x,a,b)=>x<a?a:x>b?b:x
const LUT=new Float32Array(4097);for(let i=0;i<4097;i++)LUT[i]=Math.sin(i/4096*2*Math.PI)
const sin=x=>LUT[((x*651.8986469)%4096+4096)&4095]
const by=(keys,n)=>{const o=new Uint32Array(n);for(let i=0;i<n;i++)o[i]=i;return o.sort((a,b)=>keys[a]-keys[b])}
const FPS=30,out={}

/* ================= 03: falling grains, pile, uptake (gr.c) ================= */
{
  const NF=192,SUB=4,dt=1/FPS/SUB,ns=src.length/3,nb=ns*3>>1,nd=dst.length/3
  const x=new Float32Array(nb),y=new Float32Array(nb),vx=new Float32Array(nb),vy=new Float32Array(nb)
  const tr=new Float32Array(nb),vt=new Float32Array(nb),st=new Uint8Array(nb),from=new Uint32Array(nb),tint=new Uint32Array(nb)
  const colours=duneRGB.length/3
  for(let i=0;i<nb;i++){
    const j=i<ns?i:rnd()*ns*.9999|0,e=i>=ns
    from[i]=j;x[i]=src[j*3]+(e?rnd()*2-1:0);y[i]=src[j*3+1]+(e?rnd()*2-1:0);tr[i]=src[j*3+2]+(e?rnd()*.12:0)
    tint[i]=rnd()*colours*.9999|0
    vt[i]=rnd()<.07?420+300*rnd():1000+700*rnd()
  }
  const homeX=x.slice(),homeY=y.slice()
  const ht=new Int32Array(W),pileMax=H>>1
  function deposit(fx){
    let p=cl(fx,0,W-1)|0
    for(let it=0;it<900;it++){
      let d=rnd()<.5?-1:1,m=0
      for(let k=0;k<2&&!m;k++,d=-d){
        const r=3+(rnd()*4|0),q=p+d*r
        if(q<0||q>=W)continue
        if(ht[p]-ht[q]>r*.30+rnd()*.8){p+=d*(1+(rnd()*r|0));m=1}
      }
      if(!m)break
    }
    if(p>0&&ht[p-1]<ht[p])p--;else if(p<W-1&&ht[p+1]<ht[p])p++
    if(ht[p]<=pileMax)ht[p]++
  }
  // uptake: every pile grain is drawn into the growing thorns
  const ng=Math.min(nb,nd),gta=new Float32Array(ng),gtr=new Float32Array(ng)
  for(let i=0;i<ng;i++){
    gta[i]=dst[i*3+2]+.10*rnd()
    gtr[i]=gta[i]-(.75+.35*rnd()+.45*(H-dst[i*3+1])/H)
  }
  const order=by(gtr,ng),grow=new Float32Array(ng*12),growTint=new Uint32Array(ng)
  let gi=0,placed=0
  // haze above the landing line, 4 px cells, bottom 64 rows
  const QW=Math.ceil(W/4),QR=64,Q0=Math.ceil(H/4)-QR
  let hz=new Float32Array(QW*QR),h2=new Float32Array(QW*QR)
  const haze=new Uint8Array(QW*QR*NF),pile=new Float32Array(W*NF*2)
  // recordings: one log for all grains, sorted per grain afterwards
  let cap=nb*26,logId=new Uint32Array(cap),logXY=new Uint16Array(cap*2),n=0
  const count=new Uint16Array(nb),first=new Uint16Array(nb),SX=65535/W,SY=65535/H
  const log=i=>{
    if(n===cap){cap=cap*1.5|0;const a=new Uint32Array(cap);a.set(logId);logId=a;const b=new Uint16Array(cap*2);b.set(logXY);logXY=b}
    logId[n]=i;logXY[n*2]=cl(x[i]*SX,0,65535);logXY[n*2+1]=cl(y[i]*SY,0,65535);n++;count[i]++
  }
  const release=by(tr,nb);let next=0
  let live=new Uint32Array(nb),alive=0
  for(let fr=0;fr<NF;fr++){
    const t=fr/FPS
    while(next<nb&&tr[release[next]]<=t){const i=release[next++];first[i]=Math.max(0,fr-1);log(i);live[alive++]=i;vx[i]=gs()*26;vy[i]=rnd()*30}
    for(let k=0;k<SUB;k++){
      const tt=t-(SUB-1-k)*dt
      for(let a=0;a<alive;a++){
        const i=live[a];if(st[i]===2||tt<tr[i])continue
        const lt=cl(900/vt[i],.5,2),yy=y[i]
        const u=lt*(34*sin(yy*.010+t*1.1)+24*sin(x[i]*.013-t*.8+yy*.017)+14*sin(yy*.04+t*2))
        const dr=2100/vt[i]
        vx[i]+=(u-vx[i])*cl(dr*dt,0,1);vy[i]+=(2100-dr*vy[i])*dt
        x[i]+=vx[i]*dt;y[i]+=vy[i]*dt
        if(x[i]<0){x[i]=0;vx[i]=Math.abs(vx[i])}
        if(x[i]>W-1){x[i]=W-1;vx[i]=-Math.abs(vx[i])}
        const X=x[i]|0
        if(y[i]>=H-1-ht[X]){
          if(rnd()<.14&&vy[i]>300){y[i]=H-2-ht[X];vy[i]*=-(.08+.2*rnd());vx[i]+=gs()*110}
          else{
            st[i]=2
            const r=cl(((H-1-ht[X]-4-rnd()*20)/4|0)-Q0,0,QR-1);hz[r*QW+(X>>2)]+=.02
            if(t<4.4)deposit(x[i]+gs()*22)
          }
        }
      }
    }
    let m=0
    for(let a=0;a<alive;a++){const i=live[a];log(i);if(st[i]!==2)live[m++]=i}
    alive=m
    while(gi<ng&&gtr[order[gi]]<=t){
      const g=order[gi++],x3=dst[g*3],y3=dst[g*3+1]
      let bx=-1,bh=0
      for(let k=0;k<4;k++){const q=cl(x3+gs()*(110+gi*160/ng),0,W-1)|0;if(ht[q]>bh){bh=ht[q];bx=q}}
      for(let k=0;k<10&&bx<0;k++){const q=rnd()*W*.9999|0;if(ht[q]>0)bx=q}
      if(bx<0)continue
      const x0=bx,y0=H-ht[bx]--,sw=Math.sin(bx*.013+x3*.004),o=placed*12
      grow[o]=x0;grow[o+1]=y0
      grow[o+2]=x0+90*sw+gs()*25;grow[o+3]=y0-.35*(y0-y3)-60*rnd()
      grow[o+4]=x3-(120+60*rnd())*Math.sin(y3*.006+bx*.004+t*.7);grow[o+5]=y3+.18*(y0-y3)+50+60*rnd()
      grow[o+6]=x3;grow[o+7]=y3;grow[o+8]=gtr[g];grow[o+9]=gta[g];grow[o+10]=rnd();grow[o+11]=0
      growTint[placed++]=rnd()*colours*.9999|0
    }
    if(t>4.6)for(let q=0;q<W;q++)if(ht[q]&&rnd()<.22+(t-4.6)*.9)ht[q]--
    let sum=0,num=0
    for(let q=0;q<9;q++){sum+=ht[q];num++}
    for(let q=0;q<W;q++){
      if(q+9<W){sum+=ht[q+9];num++}
      if(q-10>=0){sum-=ht[q-10];num--}
      pile[(fr*W+q)*2]=ht[q];pile[(fr*W+q)*2+1]=sum/num
    }
    for(let p=0;p<2;p++){
      for(let r=0;r<QR;r++)for(let q=0,o=r*QW;q<QW;q++)h2[o+q]=(hz[o+(q?q-1:0)]+2*hz[o+q]+hz[o+(q<QW-1?q+1:q)])*.25
      for(let r=0;r<QR;r++){const o=r*QW,up=(r?r-1:0)*QW,dn=(r<QR-1?r+1:r)*QW;for(let q=0;q<QW;q++)hz[o+q]=(h2[up+q]*.8+2*h2[o+q]+h2[dn+q]*1.2)*.25*.98}
    }
    for(let q=0,o=fr*QW*QR;q<QW*QR;q++)haze[o+q]=Math.min(255,hz[q]*64)
  }
  // pack recordings grain by grain
  const start=new Uint32Array(nb+1);for(let i=0;i<nb;i++)start[i+1]=start[i]+count[i]
  const rows=Math.ceil(start[nb]/2048),track=new Uint16Array(rows*4096),at=start.slice()
  for(let k=0;k<n;k++){const j=at[logId[k]]++;track[j*2]=logXY[k*2];track[j*2+1]=logXY[k*2+1]}
  const meta=new Uint32Array(nb*3),c0=new Uint8Array(nb*4),c1=new Uint8Array(nb*4)
  for(let i=0;i<nb;i++){
    meta[i*3]=start[i];meta[i*3+1]=first[i];meta[i*3+2]=count[i]
    for(let k=0;k<4;k++)c0[i*4+k]=ink[from[i]*4+k]
    for(let k=0;k<3;k++)c1[i*4+k]=duneRGB[tint[i]*3+k]
  }
  // Stranded columns used to lose height in place long after their neighbours.
  // Re-time only their remaining grains, keeping the reverse random stream intact.
  const savedSeed=s,begin=87,finish=126,clear=115
  const stranded=new Int32Array(W)
  let extra=0
  for(let q=0;q<W;q++){
    const height=pile[(finish*W+q)*2]
    stranded[q]=height
    extra+=height
  }
  const paths=new Float32Array((placed+extra)*12)
  paths.set(grow.subarray(0,placed*12))
  const g0=new Uint8Array((placed+extra)*4)
  const roots=[]
  for(let i=0;i<dst.length;i+=3)if(dst[i+1]>H*.55&&dst[i+2]<4.6)roots.push(i)
  let original=placed
  if(extra&&roots.length){
    // Replace the late trips with a continuous lift from the actual surface.
    let keep=0
    for(let i=0;i<placed;i++){
      const j=i*12
      if(paths[j+8]>finish/FPS&&stranded[paths[j]])continue
      if(keep!==i){paths.copyWithin(keep*12,j,j+12);growTint[keep]=growTint[i]}
      keep++
    }
    original=placed=keep
    for(let q=0;q<W;q++){
      const n=stranded[q]
      if(!n)continue
      let lifted=0
      const jitter=rnd()
      for(let fr=begin;fr<NF;fr++){
        const idx=(fr*W+q)*2
        const u=cl((fr-begin)/(clear-begin),0,1)
        const goal=Math.floor(n*u*u*(3-2*u)+jitter)
        while(lifted<goal){
          let dest=roots[Math.floor(rnd()*roots.length)]
          for(let k=0;k<16;k++){
            const alt=roots[Math.floor(rnd()*roots.length)]
            if(Math.abs(dst[alt]-q)<Math.abs(dst[dest]-q))dest=alt
          }
          const y0=H-Math.max(1,pile[idx]-lifted),tx=dst[dest],ty=dst[dest+1]
          const launch=(fr-rnd())/FPS,sw=gs()*28
          paths.set([q,y0,q+sw,y0-(y0-ty)*.45,tx+sw,ty+55,tx,ty,
            launch,launch+.72+.34*rnd(),rnd(),0],placed*12)
          const color=3*Math.floor(rnd()*colours)
          for(let k=0;k<3;k++)g0[placed*4+k]=duneRGB[color+k]
          placed++;lifted++
        }
        pile[idx]=Math.max(0,pile[idx]-lifted)
      }
    }
    for(let i=0;i<original;i++){
      const j=i*12,q=paths[j],frame=Math.ceil(paths[j+8]*FPS)
      if(frame<begin||!stranded[q])continue
      const u=cl((frame-begin)/(clear-begin),0,1)
      const shift=Math.min(H-paths[j+1],stranded[q]*u*u*(3-2*u))
      paths[j+1]+=shift;paths[j+3]+=shift*.65
    }
    for(let fr=begin;fr<NF;fr++){
      let sum=0
      const base=fr*W*2
      for(let q=0;q<9;q++)sum+=pile[base+2*q]
      for(let q=0;q<W;q++){
        if(q+9<W)sum+=pile[base+2*(q+9)]
        if(q>=10)sum-=pile[base+2*(q-10)]
        pile[base+2*q+1]=sum/(Math.min(W,q+10)-Math.max(0,q-9))
      }
    }
    s=savedSeed
  }
  for(let i=0;i<original;i++)for(let k=0;k<3;k++)g0[i*4+k]=Math.min(255,duneRGB[growTint[i]*3+k]*1.12)
  out.fall={count:nb,track,rows,meta,release:tr,c0,c1}
  out.grow={count:placed,wanted:ng,path:paths.subarray(0,placed*12),c0:g0.subarray(0,placed*4),c1:new Uint8Array(placed*4)}
  out.pile={data:pile,frames:NF};out.haze={data:haze,w:QW,h:QR,frames:NF,top:Q0*4}
}

/* ================= 02: the pile is lifted into the page (tr.c) ================= */
{
  // Sample launch points from the actual decay crest.
  const n=hero.length/3,EXTRA=Math.round(34000*W*H/(1080*1920)*.8),N=n+EXTRA
  const cdf=new Float64Array(W+1);let mh=1
  for(let i=0;i<W;i++){cdf[i+1]=cdf[i]+duneTop[i];mh=Math.max(mh,duneTop[i])}
  const gx=new Float32Array(N),gy=new Float32Array(N),rl=new Float32Array(N)
  const ctr=(X,Y,r)=>{
    const lvl=cl((Y-(H-mh))/mh,0,1),ns=.13*Math.sin(X*.021+Y*.05)+.09*Math.sin(X*.063-Y*.03+2)+.05*Math.sin(X*.19+Y*.11)
    return .85+.75*X/W+1.45*Math.pow(lvl,1.15)+ns+r*.10
  }
  for(let i=0;i<N;i++){
    const q=rnd()*cdf[W];let a=0,b=W
    while(b-a>1){const m=a+b>>1;if(cdf[m]<=q)a=m;else b=m}
    gx[i]=a;gy[i]=H-1-rnd()*duneTop[a];rl[i]=ctr(a,gy[i],rnd())
  }
  const lift=by(rl,N),tt=new Float32Array(n)
  for(let i=0;i<n;i++)tt[i]=hero[i*3+2]+(rnd()-.5)*.5
  const want=by(tt,n),path=new Float32Array(N*12),c0=new Uint8Array(N*4),c1=new Uint8Array(N*4)
  // The clip had 1089 px of air between the globe and the floor. Scale the vertical throws to this page.
  const air=cl((H-globe[1])/1089,.5,1.1)
  let ti=0
  for(let i=0;i<N;i++){
    const id=lift[i],x0=gx[id],y0=gy[id],o=i*12
    const sw=.7*Math.sin(x0*.012)+.3*(rnd()-.5)*2
    let x1,y1,x2,y2,x3,y3,ta,k
    const tint=rnd()*duneRGB.length/3*.9999|0
    for(let c=0;c<3;c++)c0[i*4+c]=duneRGB[tint*3+c]
    if(n-ti>0&&rnd()*(N-i)<n-ti){
      const j=want[ti++];x3=hero[j*3];y3=hero[j*3+1];ta=hero[j*3+2];k=heroKind[j]
      for(let c=0;c<4;c++)c1[i*4+c]=heroInk[j*4+c]
      x1=x0+150+110*sw;y1=y0-(330+170*rnd())*air
      if(k===1){x1=x0+60+160*sw;y1=y0-(560+260*rnd())*air;x2=x3-250-60*sw;y2=y3-(190-60*sw)*air}
      else if(k===2){x2=x3-330;y2=y3+190+40*sw}
      else{
        const th=-1.45+.25*sw,dx=x3-globe[0],dy=y3-globe[1],m=1.45+.2*rnd()
        x2=globe[0]+m*(dx*Math.cos(th)-dy*Math.sin(th));y2=globe[1]+m*(dx*Math.sin(th)+dy*Math.cos(th))
      }
    }else{
      k=9;ta=rl[id]+1.7+1.6*rnd();x3=x0+300+500*rnd();y3=y0-500-1200*rnd()
      x1=x0+150+110*sw;y1=y0-250*rnd();x2=x3-250;y2=y3+200;for(let c=0;c<4;c++)c1[i*4+c]=c<3?c0[i*4+c]:255
    }
    // The last loose grains skim along the ground before lifting. Only
    // ambient grains linger, so the hero's assembly times stay intact.
    const phase=rnd()
    let release=rl[id]
    if(k===9){
      const low=Math.max(0,1-(H-y0)/(.38*mh))
      const lag=low*phase
      release+=lag*1.1
      ta+=lag*.55
      y1+=(y0-y1)*low
      y2+=(y0-y2)*lag*.8
    }
    path.set([x0,y0,x1,y1,x2,y2,x3,y3,release,ta,phase,k],o)
  }
  // skyline of what is still there, plus its smoothed height for the clip's shading
  const NF=150,sky=new Float32Array(W*NF*2),top=new Int32Array(W)
  for(let i=0;i<W;i++)top[i]=H-Math.round(duneTop[i])
  for(let fr=0;fr<NF;fr++){
    const t=fr/FPS
    if(t>.6)for(let i=0;i<W;i++)while(top[i]<H&&ctr(i,top[i],.5)<=t)top[i]++
    let sum=0,num=0
    for(let q=0;q<9;q++){sum+=top[q];num++}
    for(let q=0;q<W;q++){
      if(q+9<W){sum+=top[q+9];num++}
      if(q-10>=0){sum-=top[q-10];num--}
      // Leave scattered deposits behind the main gust, anchored at y=H.
      const patch=.5+.23*Math.sin(q*.047)+.17*Math.sin(q*.103)+.1*Math.sin(q*.61)
      const tail=cl((3.95+.45*patch-t)/1.9,0,1)
      const residue=duneTop[q]*.12*patch*tail*tail
      sky[(fr*W+q)*2]=Math.max(H-top[q],residue);sky[(fr*W+q)*2+1]=H-sum/num
    }
  }
  out.wind={count:N,path,c0,c1,mh,EXTRA};out.sky={data:sky,frames:NF}
}
return out
}
