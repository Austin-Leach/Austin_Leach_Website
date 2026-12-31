// Portrait-only renderer. All endpoints use the resting elements' CSS coordinates.
window.phoneMotion=(()=>{
const clamp=x=>Math.max(0,Math.min(1,x))
function smooth(a,b,t){const v=clamp((t-a)/(b-a));return v*v*(3-2*v)}
function context(w,h,readback=true){
  const c=document.createElement('canvas');c.width=w;c.height=h
  return c.getContext('2d',readback?{willReadFrequently:true}:undefined)
}
const T=THORN_DATA
let prepared,batch
// Portrait only. Upload all artwork, clocks and particle tracks once; each
// frame sends just the floor profile and time in a single WebGL2 canvas.
// The 2D path remains available if WebGL2 is unavailable or loses context.
function makeBatch(ink,bloom,petalCanvas,logoImg){
  const canvas=document.createElement('canvas')
  canvas.hidden=true
  canvas.setAttribute('aria-hidden','true')
  canvas.style.cssText='position:fixed;left:0;top:0;z-index:3;pointer-events:none'
  const gl=canvas.getContext('webgl2',{antialias:false,depth:false,stencil:false})
  if(!gl)return null
  function program(vs,fs){
    const p=gl.createProgram()
    for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const sh=gl.createShader(type)
      gl.shaderSource(sh,'#version 300 es\nprecision highp float;\n'+src)
      gl.compileShader(sh);gl.attachShader(p,sh);gl.deleteShader(sh)
    }
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    return p
  }
  const loc=(p,name)=>gl.getUniformLocation(p,name)
  const quad=`
    uniform vec2 screen;
    vec2 corner(){return vec2(gl_VertexID&1,gl_VertexID>>1);}
    vec4 clip(vec2 p){return vec4((p/screen*2.-1.)*vec2(1,-1),0,1);}
  `
  const dust=program(quad+`
    layout(location=0) in vec4 path;
    layout(location=1) in vec4 times;
    layout(location=2) in vec4 motion;
    uniform sampler2D heights;
    uniform float t,ratio,size,arcScale;
    uniform int columns;
    flat out vec4 bounds;
    flat out vec4 color;
    const vec3 palette[4]=vec3[4](vec3(105,105,100),vec3(161,156,147),vec3(201,198,189),vec3(235,230,218));
    void main(){
      bool pile=gl_InstanceID<columns;
      int column=clamp(pile?gl_InstanceID:int(floor(motion.x*.5)),0,columns-1);
      float h=texelFetch(heights,ivec2(column,0),0).r;
      vec2 p,extent;
      if(pile){
        p=vec2(float(column)*2.,screen.y-h);
        extent=vec2(2.,h);
        color=vec4(vec3(141,137,129)/255.,1.);
      }else{
        if(t<times.x||t>=times.w){gl_Position=vec4(2,2,0,1);return;}
        int i=int(motion.w);
        vec2 base=vec2(motion.x,screen.y-h);
        if(t<times.y){
          float u=(t-times.x)/(times.y-times.x);
          p=mix(path.xy,base,vec2(u,u*u));
          p.x+=8.*sin(3.14159265*u)*sin(motion.z+u*5.);
        }else if(t<times.z){
          p=vec2(base.x,screen.y-h*float(i%73)/73.);
        }else{
          float u=smoothstep(times.z,times.w,t);
          p=mix(base,path.zw,u)+sin(3.14159265*u)*vec2(motion.y*screen.x*.13+sin(6.*u+motion.z)*8.,arcScale*motion.y);
        }
        extent=vec2(size);
        color=vec4(palette[i%4]/255.,.69);
      }
      bounds=vec4(p,p+extent)*ratio;
      gl_Position=clip(mix(floor(bounds.xy),ceil(bounds.zw),corner())/ratio);
    }`,`
    flat in vec4 bounds;
    flat in vec4 color;
    uniform float height;
    out vec4 result;
    void main(){
      vec2 p=vec2(gl_FragCoord.x,height-gl_FragCoord.y)-.5;
      vec2 coverage=max(vec2(0.),min(p+1.,bounds.zw)-max(p,bounds.xy));
      float a=color.a*coverage.x*coverage.y;
      result=vec4(color.rgb*a,a);
    }`)
  const mark=program(quad+`
    uniform vec4 box;
    out vec2 uv;
    void main(){uv=corner();gl_Position=clip(box.xy+uv*box.zw);}
  `,`
    uniform highp usampler2D clockMap;
    uniform float t;
    uniform bool growing;
    in vec2 uv;
    out vec4 result;
    void main(){
      vec2 span=fwidth(uv);
      float a=0.;
      // 2x2 taps match the ~2x source-to-screen ratio with 4x fewer integer fetches.
      for(int y=0;y<2;y++)for(int x=0;x<2;x++){
        vec2 pos=uv+((vec2(x,y)+.5)/2.-.5)*span;
        uvec3 sampleData=texture(clockMap,pos).rgb;
        if(sampleData.b==0u)continue;
        float u=growing?(t-float(sampleData.r)/8000.)/.15:(float(sampleData.g)/8000.+.05-t)/.10;
        a+=float(sampleData.b)*clamp(u,0.,1.);
      }
      result=vec4(0.,0.,0.,a/(255.*4.));
    }`)
  const globeProg=program(quad+`
    uniform vec4 box;
    out vec2 uv;
    void main(){uv=corner();gl_Position=clip(box.xy+uv*box.zw);}
  `,`
    uniform sampler2D art;
    uniform highp usampler2D clockMap;
    uniform ivec2 maskSize;
    uniform float t,duration,alpha,satAlpha;
    uniform int mode;
    uniform bool growing;
    in vec2 uv;
    out vec4 result;
    float maskAt(ivec2 p){
      p=clamp(p,ivec2(0),maskSize-1);
      uvec2 c=texelFetch(clockMap,p,0).rg;
      uint raw=growing?c.r:c.g;
      if(raw==0u)return 0.;
      float u=clamp((t-float(raw-1u)/8000.)/duration,0.,1.);
      float s=u*u*(3.-2.*u);
      return growing?1.-s:s;
    }
    void main(){
      vec4 tex=texture(art,uv);
      if(tex.a<=.001)discard;
      float ma=alpha;
      if(mode==1||mode==3){
        ivec2 p=clamp(ivec2(uv*vec2(maskSize)),ivec2(0),maskSize-1);
        ma*=maskAt(p);
        if(mode==3)ma*=1.-satAlpha;
      }else if(mode==2){
        vec2 pos=uv*vec2(maskSize)-.5;
        vec2 f=fract(pos);
        ivec2 p0=ivec2(floor(pos));
        float a00=maskAt(p0);
        float a10=maskAt(p0+ivec2(1,0));
        float a01=maskAt(p0+ivec2(0,1));
        float a11=maskAt(p0+ivec2(1,1));
        ma*=mix(mix(a00,a10,f.x),mix(a01,a11,f.x),f.y);
      }
      if(ma<=.001)discard;
      result=tex*ma;
    }`)
  const starProg=program(quad+`
    layout(location=0) in vec4 cell;
    uniform vec3 orbitXform;
    uniform vec2 atlasSize;
    uniform float t,duration;
    uniform bool growing;
    out vec2 uv;
    flat out float a;
    void main(){
      float start=growing?cell.z:cell.w;
      float u=clamp((t-start)/duration,0.,1.);
      float s=u*u*(3.-2.*u);
      a=growing?1.-s:s;
      if(a<=.002){gl_Position=vec4(2,2,0,1);return;}
      vec2 c=corner();
      int id=gl_InstanceID;
      vec2 slot=vec2(float((id&31)*4+1),float((id>>5)*4+1));
      uv=(slot+c*2.)/atlasSize;
      vec2 p=orbitXform.xy+(cell.xy+c*2.)*orbitXform.z;
      gl_Position=clip(p);
    }`,`
    uniform sampler2D starAtlas;
    in vec2 uv;
    flat in float a;
    out vec4 result;
    void main(){
      vec4 tex=texture(starAtlas,uv);
      if(tex.a*a<=.001)discard;
      result=tex*a;
    }`)
  const jetProg=program(quad+`
    uniform vec4 pose;
    uniform float spriteIndex;
    out vec2 uv;
    void main(){
      vec2 c=corner();
      vec2 local=(c-.5)*pose.z;
      float co=cos(pose.w),si=sin(pose.w);
      vec2 rot=vec2(local.x*co-local.y*si,local.x*si+local.y*co);
      uv=vec2((spriteIndex+c.x)/3.,c.y);
      gl_Position=clip(pose.xy+rot);
    }`,`
    uniform sampler2D jetAtlas;
    uniform float alpha;
    in vec2 uv;
    out vec4 result;
    void main(){
      vec4 tex=texture(jetAtlas,uv);
      if(tex.a*alpha<=.001)discard;
      result=tex*alpha;
    }`)
  const sparkProg=program(quad+`
    layout(location=0) in vec4 path;
    layout(location=1) in vec4 times;
    layout(location=2) in float landing;
    uniform vec3 orbitBox;
    uniform vec2 logoOffset;
    uniform float t,ratio;
    flat out vec4 bounds;
    flat out float a;
    void main(){
      bool back=landing>0.;
      float clockT=back?max(times.x,5.8-t+smoothstep(3.9,landing,t)*(times.x+landing-5.8)):t;
      if(clockT<times.x||clockT>times.y+.12||(back&&t>landing+.19)){gl_Position=vec4(2,2,0,1);return;}
      float u=smoothstep(times.x,times.y,clockT);
      float arc=sin(3.14159265*u);
      vec2 link=back?orbitBox.xy+path.xy*orbitBox.z-.8:path.xy;
      vec2 p=mix(link,path.zw+logoOffset,u)+arc*vec2(times.z*screen.x*.38+sin(u*9.+times.w)*18.,cos(u*6.+times.w)*screen.y*.14+screen.y*.1);
      a=.64+.34*sin(clockT*7.+times.w);
      if(back)a*=(1.-smoothstep(times.y,times.y+.12,clockT))*(1.-smoothstep(landing+.082,landing+.19,t));
      else if(t>times.y){gl_Position=vec4(2,2,0,1);return;}
      bounds=vec4(p,p+1.6)*ratio;
      gl_Position=clip(mix(floor(bounds.xy),ceil(bounds.zw),corner())/ratio);
    }`,`
    flat in vec4 bounds;
    flat in float a;
    uniform float height;
    out vec4 result;
    void main(){
      vec2 p=vec2(gl_FragCoord.x,height-gl_FragCoord.y)-.5;
      vec2 coverage=max(vec2(0.),min(p+1.,bounds.zw)-max(p,bounds.xy));
      float alpha=a*coverage.x*coverage.y;
      result=vec4(vec3(255.,205.,81.)/255.*alpha,alpha);
    }`)
  const bloomProg=program(quad+`
    layout(location=0) in vec4 info;
    uniform vec4 logo;
    uniform float t;
    uniform bool growing;
    out vec2 local;
    flat out float radius;
    void main(){
      float a=growing?smoothstep(info.w-.1,info.w+.31,t):1.-smoothstep(.7,1.7,t);
      if(a<=.001){gl_Position=vec4(2,2,0,1);return;}
      float r=info.z*logo.z*a;
      radius=r;
      float pad=r+1.5;
      vec2 center=logo.xy+info.xy*logo.zw;
      vec2 c=corner()*2.-1.;
      local=c*pad;
      gl_Position=clip(center+local);
    }`,`
    in vec2 local;
    flat in float radius;
    uniform float ratio;
    out vec4 result;
    void main(){
      float d=length(local);
      float aa=1./ratio;
      float halfW=.45;
      float fillA=1.-smoothstep(radius-aa,radius+aa,d);
      float strokeA=1.-smoothstep(halfW-aa,halfW+aa,abs(d-radius));
      float outA=max(fillA,strokeA);
      if(outA<=.001)discard;
      vec3 fillCol=vec3(243.,179.,33.)/255.;
      // Premultiply fill then composite black stroke over it.
      vec3 pm=fillCol*fillA*(1.-strokeA);
      result=vec4(pm,strokeA+fillA*(1.-strokeA));
    }`)
  const petalProg=program(quad+`
    layout(location=0) in vec4 info;
    layout(location=1) in vec4 extra;
    uniform sampler2D heights;
    uniform vec4 logo;
    uniform float t;
    uniform int columns;
    uniform bool growing;
    out vec2 uv;
    flat out float alpha;
    void main(){
      float u=growing?smoothstep(info.z,info.z+.57,t):1.;
      if(u<=.001){gl_Position=vec4(2,2,0,1);return;}
      float dur=1.25+.26*extra.y;
      if(!growing&&t>=info.w+1.19*dur){gl_Position=vec4(2,2,0,1);return;}
      float fall=growing?0.:clamp((t-info.w)/dur,0.,1.);
      float x=logo.x+info.x*logo.z+fall*(extra.y*screen.x*.09+12.*sin(t*7.+extra.z));
      int col=clamp(int(floor(x*.5)),0,columns-1);
      float h=texelFetch(heights,ivec2(col,0),0).r;
      float startY=logo.y+info.y*logo.w;
      float y=startY+(screen.y-6.-h-startY)*pow(fall,1.55);
      float ang=growing?-.4*(1.-u):fall*(2.+extra.y*4.);
      alpha=growing?1.:1.-smoothstep(1.,1.19,(t-info.w)/dur);
      float size=128.*logo.z*u;
      vec2 c=corner();
      vec2 local=(c-.5)*size;
      float co=cos(ang),si=sin(ang);
      vec2 rot=vec2(local.x*co-local.y*si,local.x*si+local.y*co);
      int idx=int(extra.x);
      vec2 cell=vec2(float(idx%9),float(idx/9));
      uv=(cell+c)/vec2(9.,5.);
      gl_Position=clip(vec2(x,y)+rot);
    }`,`
    uniform sampler2D petalAtlas;
    in vec2 uv;
    flat in float alpha;
    out vec4 result;
    void main(){
      vec4 tex=texture(petalAtlas,uv);
      if(tex.a*alpha<=.001)discard;
      result=tex*alpha;
    }`)
  const finishProg=program(quad+`
    void main(){
      gl_Position=clip(corner()*screen);
    }`,`
    uniform sampler2D logoTex;
    uniform ivec4 logoBox;
    uniform float height,finish;
    out vec4 result;
    void main(){
      vec3 col=vec3(34.,63.,50.)/255.;
      ivec2 p=ivec2(int(floor(gl_FragCoord.x)),int(floor(height-gl_FragCoord.y)))-logoBox.xy;
      if(p.x>=0&&p.y>=0&&p.x<logoBox.z&&p.y<logoBox.w){
        col=texelFetch(logoTex,p,0).rgb;
      }
      result=vec4(col*finish,finish);
    }`)

  function makeTex(unit,linear,mipmap=false){
    const tex=gl.createTexture()
    gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mipmap?gl.LINEAR_MIPMAP_LINEAR:linear?gl.LINEAR:gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,linear?gl.LINEAR:gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    return tex
  }
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)

  // Unit 1: thorn ink clock map (1546x768 RGBA16UI)
  makeTex(1,false)
  const map=new Uint16Array(1546*768*4)
  for(const p of ink){
    map[p.i*4]=Math.round(p.grow*8000)
    map[p.i*4+1]=Math.round(p.drop*8000)
    map[p.i*4+2]=p.alpha
  }
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16UI,1546,768,0,gl.RGBA_INTEGER,gl.UNSIGNED_SHORT,map)

  // Unit 2: petal atlas (1152x640 RGBA8 premultiplied)
  makeTex(2,true)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,petalCanvas)

  // Unit 0: floor height texture (dynamic R32F)
  makeTex(0,false)

  // Unit 7: device-pixel-aligned resting logo texture for seamless forward finalization
  const logoTex=makeTex(7,false)
  let logoTexKey='',logoBoxPx=[0,0,1,1]

  // Globe textures uploaded once if HERO.phoneData is present.
  let heroOk=false,starCount=0,starDuration=.08,starTexW=128,starTexH=64
  const layers={}
  const heroInfo=window.HERO?.phoneData?.()
  if(heroInfo&&window.ORBIT?.layers){
    const {clocks,occ,gap,phoneBounds,starCells,CW,CH}=heroInfo
    function uploadCropArt(canvas,bx,by,bw,bh,unit,mipmap=false){
      const c=context(bw,bh,false)
      c.drawImage(canvas,bx,by,bw,bh,0,0,bw,bh)
      const tex=makeTex(unit,true,mipmap)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,c.canvas)
      if(mipmap)gl.generateMipmap(gl.TEXTURE_2D)
      c.canvas.width=c.canvas.height=0
      return tex
    }
    function uploadCropClock(hold,box){
      const clock=clocks.get(hold),[bx,by,bw,bh]=box
      const data=new Uint16Array(bw*bh*2)
      const {offsets,out,back}=clock
      for(let j=0;j<offsets.length;j++){
        const i=offsets[j]>>2,lx=(i%CW)-bx,ly=(i/CW|0)-by
        const p=(ly*bw+lx)*2
        data[p]=Math.min(65535,1+Math.round(out.values[j]*8000))
        data[p+1]=Math.min(65535,1+Math.round(back.values[j]*8000))
      }
      const tex=makeTex(6,false)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RG16UI,bw,bh,0,gl.RG_INTEGER,gl.UNSIGNED_SHORT,data)
      return {tex,outFirst:out.first,outLast:out.last,outDur:out.duration,backFirst:back.first,backLast:back.last,backDur:back.duration}
    }
    // Crop each layer tightly to its occupied bounding box (in 1320x1400 coords).
    function tightBox(canvas){
      const [bx,by,bw,bh]=phoneBounds(occ[canvas])
      return [bx,by,bw,bh]
    }
    function alphaBox(canvas){
      const cw=canvas.width,ch=canvas.height
      const tmp=context(cw,ch,true);tmp.drawImage(canvas,0,0)
      const d=tmp.getImageData(0,0,cw,ch).data
      let x0=cw,y0=ch,x1=-1,y1=-1
      for(let y=0;y<ch;y++)for(let x=0;x<cw;x++)if(d[(y*cw+x)*4+3]){
        if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y
      }
      tmp.canvas.width=tmp.canvas.height=0
      x0=Math.max(0,x0-1);y0=Math.max(0,y0-1);x1=Math.min(cw-1,x1+1);y1=Math.min(ch-1,y1+1)
      return [x0,y0,x1-x0+1,y1-y0+1]
    }
    for(const name of ['disc','land','rings','links']){
      const box=tightBox(name)
      const [bx,by,bw,bh]=box
      const art=uploadCropArt(ORBIT.layers[name],bx*2,by*2,bw*2,bh*2,5)
      const clk=uploadCropClock(occ[name],box)
      layers[name]={box,art,clk,smooth:name==='rings'||name==='links'}
    }
    // Ring gap under satellite
    {
      const box=gap.box,[bx,by,bw,bh]=box
      const art=uploadCropArt(ORBIT.ringGap,bx*2,by*2,bw*2,bh*2,5)
      const data=new Uint16Array(bw*bh*2)
      for(let j=0;j<gap.cells.length;j++){
        const i=gap.cells[j]>>2,lx=(i%CW)-bx,ly=(i/CW|0)-by
        const p=(ly*bw+lx)*2
        data[p]=Math.min(65535,1+Math.round(gap.ring[j].out*8000))
        data[p+1]=Math.min(65535,1+Math.round(gap.ring[j].back*8000))
      }
      const tex=makeTex(6,false)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RG16UI,bw,bh,0,gl.RG_INTEGER,gl.UNSIGNED_SHORT,data)
      layers.gap={box,art,clk:{tex,outDur:.12,backDur:.12}}
    }
    // Static craft layers (cropped tightly)
    for(const name of ['ships','satellite','jets']){
      const box=alphaBox(ORBIT.layers[name])
      const art=uploadCropArt(ORBIT.layers[name],box[0],box[1],box[2],box[3],5)
      layers[name]={box,art}
    }
    // Unit 4: crop the 3x180x180 jet sprites out of the 1320x1400 ORBIT.jetSprites sheet.
    uploadCropArt(ORBIT.jetSprites,0,0,540,180,4,false)

    // Unit 3: packed 2x2 star cells with 1px gutter per 4x4 slot (zero bleed)
    starCount=starCells.x.length
    starDuration=clocks.get(occ.stars).out.duration
    const rows=Math.ceil(starCount/32)
    starTexW=128;starTexH=Math.max(4,rows*4)
    const atlas=context(starTexW,starTexH,false)
    for(let i=0;i<starCount;i++){
      const sx=(i&31)*4+1,sy=(i>>5)*4+1
      atlas.drawImage(ORBIT.layers.stars,starCells.x[i],starCells.y[i],2,2,sx,sy,2,2)
    }
    makeTex(3,true)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,atlas.canvas)
    atlas.canvas.width=atlas.canvas.height=0
    heroOk=true
  }

  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)

  // Buffers & VAOs
  const plainVao=gl.createVertexArray()
  const dustBuf=gl.createBuffer(),dustVao=gl.createVertexArray()
  gl.bindVertexArray(dustVao);gl.bindBuffer(gl.ARRAY_BUFFER,dustBuf)
  for(let i=0;i<3;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,i*16);gl.vertexAttribDivisor(i,1)
  }
  const starBuf=gl.createBuffer(),starVao=gl.createVertexArray()
  let starOutFirst=Infinity,starOutLast=-Infinity,starBackFirst=Infinity,starBackLast=-Infinity
  if(heroOk){
    const sc=heroInfo.starCells,sd=new Float32Array(starCount*4)
    for(let i=0;i<starCount;i++){
      const o=sc.out[i],b=sc.back[i]
      sd[i*4]=sc.x[i];sd[i*4+1]=sc.y[i];sd[i*4+2]=o;sd[i*4+3]=b
      if(o<starOutFirst)starOutFirst=o;if(o+starDuration>starOutLast)starOutLast=o+starDuration
      if(b<starBackFirst)starBackFirst=b;if(b+starDuration>starBackLast)starBackLast=b+starDuration
    }
    gl.bindVertexArray(starVao);gl.bindBuffer(gl.ARRAY_BUFFER,starBuf)
    gl.bufferData(gl.ARRAY_BUFFER,sd,gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,16,0);gl.vertexAttribDivisor(0,1)
  }
  const sparkBuf=gl.createBuffer(),sparkVao=gl.createVertexArray()
  gl.bindVertexArray(sparkVao);gl.bindBuffer(gl.ARRAY_BUFFER,sparkBuf)
  for(let i=0;i<2;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,36,i*16);gl.vertexAttribDivisor(i,1)
  }
  gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,1,gl.FLOAT,false,36,32);gl.vertexAttribDivisor(2,1)
  const bloomBuf=gl.createBuffer(),bloomVao=gl.createVertexArray()
  const bd=new Float32Array(bloom.length*4)
  let minBloomAt=Infinity
  bloom.forEach((f,i)=>{bd[i*4]=f.x;bd[i*4+1]=f.y;bd[i*4+2]=f.r;bd[i*4+3]=f.at;if(f.at<minBloomAt)minBloomAt=f.at})
  gl.bindVertexArray(bloomVao);gl.bindBuffer(gl.ARRAY_BUFFER,bloomBuf)
  gl.bufferData(gl.ARRAY_BUFFER,bd,gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,16,0);gl.vertexAttribDivisor(0,1)
  const petalBuf=gl.createBuffer(),petalVao=gl.createVertexArray()
  gl.bindVertexArray(petalVao);gl.bindBuffer(gl.ARRAY_BUFFER,petalBuf)
  for(let i=0;i<2;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16);gl.vertexAttribDivisor(i,1)
  }
  gl.bindVertexArray(null)

  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)

  // Cache uniform locations
  const uDust={screen:loc(dust,'screen'),t:loc(dust,'t'),ratio:loc(dust,'ratio'),size:loc(dust,'size'),arcScale:loc(dust,'arcScale'),columns:loc(dust,'columns'),height:loc(dust,'height'),heights:loc(dust,'heights')}
  const uMark={screen:loc(mark,'screen'),box:loc(mark,'box'),clockMap:loc(mark,'clockMap'),t:loc(mark,'t'),growing:loc(mark,'growing')}
  const uGlobe={screen:loc(globeProg,'screen'),box:loc(globeProg,'box'),art:loc(globeProg,'art'),clockMap:loc(globeProg,'clockMap'),maskSize:loc(globeProg,'maskSize'),t:loc(globeProg,'t'),duration:loc(globeProg,'duration'),alpha:loc(globeProg,'alpha'),satAlpha:loc(globeProg,'satAlpha'),mode:loc(globeProg,'mode'),growing:loc(globeProg,'growing')}
  const uStar={screen:loc(starProg,'screen'),orbitXform:loc(starProg,'orbitXform'),atlasSize:loc(starProg,'atlasSize'),t:loc(starProg,'t'),duration:loc(starProg,'duration'),growing:loc(starProg,'growing'),starAtlas:loc(starProg,'starAtlas')}
  const uJet={screen:loc(jetProg,'screen'),pose:loc(jetProg,'pose'),spriteIndex:loc(jetProg,'spriteIndex'),jetAtlas:loc(jetProg,'jetAtlas'),alpha:loc(jetProg,'alpha')}
  const uSpark={screen:loc(sparkProg,'screen'),t:loc(sparkProg,'t'),ratio:loc(sparkProg,'ratio'),height:loc(sparkProg,'height')}
  uSpark.orbit=loc(sparkProg,'orbitBox');uSpark.offset=loc(sparkProg,'logoOffset')
  const uBloom={screen:loc(bloomProg,'screen'),logo:loc(bloomProg,'logo'),t:loc(bloomProg,'t'),growing:loc(bloomProg,'growing'),ratio:loc(bloomProg,'ratio')}
  const uPetal={screen:loc(petalProg,'screen'),heights:loc(petalProg,'heights'),logo:loc(petalProg,'logo'),t:loc(petalProg,'t'),columns:loc(petalProg,'columns'),growing:loc(petalProg,'growing'),petalAtlas:loc(petalProg,'petalAtlas')}
  const uFinish={screen:loc(finishProg,'screen'),logoBox:loc(finishProg,'logoBox'),height:loc(finishProg,'height'),finish:loc(finishProg,'finish'),logoTex:loc(finishProg,'logoTex')}

  // Bind fixed sampler units once
  gl.useProgram(dust);gl.uniform1i(uDust.heights,0)
  gl.useProgram(mark);gl.uniform1i(uMark.clockMap,1)
  gl.useProgram(petalProg);gl.uniform1i(uPetal.heights,0);gl.uniform1i(uPetal.petalAtlas,2)
  gl.useProgram(starProg);gl.uniform1i(uStar.starAtlas,3);gl.uniform2f(uStar.atlasSize,starTexW,starTexH);gl.uniform1f(uStar.duration,starDuration)
  gl.useProgram(jetProg);gl.uniform1i(uJet.jetAtlas,4)
  gl.useProgram(globeProg);gl.uniform1i(uGlobe.art,5);gl.uniform1i(uGlobe.clockMap,6)
  gl.useProgram(finishProg);gl.uniform1i(uFinish.logoTex,7)

  let lost=false
  canvas.addEventListener('webglcontextlost',()=>{lost=true;canvas.hidden=true})
  if(gl.getError()!==gl.NO_ERROR)return null

  function uploadLogo(left,top,w,h,dpr){
    if(!logoImg)return false
    const x0=Math.floor(left*dpr),y0=Math.floor(top*dpr)
    const pw=Math.max(1,Math.ceil((left+w)*dpr)-x0),ph=Math.max(1,Math.ceil((top+h)*dpr)-y0)
    const dx=left*dpr-x0,dy=top*dpr-y0,dw=w*dpr,dh=h*dpr
    logoBoxPx=[x0,y0,pw,ph]
    const key=[x0,y0,pw,ph,Math.round(dx*100),Math.round(dy*100),Math.round(dw*100),Math.round(dh*100)].join(',')
    if(key===logoTexKey)return true
    const lc=context(pw,ph,false)
    lc.fillStyle='#223f32';lc.fillRect(0,0,pw,ph)
    lc.imageSmoothingQuality='high'
    lc.drawImage(logoImg,dx,dy,dw,dh)
    gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,logoTex)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,lc.canvas)
    lc.canvas.width=lc.canvas.height=0
    logoTexKey=key
    return true
  }

  let detachViewport=null
  function start(overlay,grains,floor,rect,forward,dot,dpr,W,H,orbit,sparks,petals,onViewport){
    if(lost||gl.isContextLost())return null
    if(detachViewport){detachViewport();detachViewport=null}
    const n=floor.length
    const vertices=new Float32Array((grains.length+n)*12)
    let j=n*12
    for(let c=0;c<4;c++)for(let i=c;i<grains.length;i+=4){
      const p=grains[i]
      vertices.set([p.srcX,p.srcY,p.dx,p.dy,p.start,p.land,p.lift,p.end,p.base,p.sw,p.phase,i],j)
      j+=12
    }
    const initH=H,initLeft=rect.left,initTop=rect.top,initW=rect.width,initRectH=rect.height
    const k=rect.width/1546,ky=rect.height/768
    let curLeft=0,curTop=0,curW=W,curH=H,ox=0,oy=0,ok=1,vpDirty=true
    let curBoxLeft=initLeft,curBoxTop=initTop
    let hasLogo=false

    function applyViewport(vp){
      curLeft=vp.left;curTop=vp.top;curW=vp.w;curH=vp.h
      const bw=Math.max(1,Math.round(curW*dpr)),bh=Math.max(1,Math.round(curH*dpr))
      if(canvas.width!==bw)canvas.width=bw
      if(canvas.height!==bh)canvas.height=bh
      canvas.style.left=curLeft+'px';canvas.style.top=curTop+'px'
      canvas.style.width=curW+'px';canvas.style.height=curH+'px'
      gl.viewport(0,0,canvas.width,canvas.height)
      const orbBox=orbit.getBoundingClientRect()
      ok=Math.min(orbBox.width/1320,orbBox.height/1400)
      ox=orbBox.left-curLeft+(orbBox.width-1320*ok)/2
      oy=orbBox.top-curTop+(orbBox.height-1400*ok)/2
      const dy=forward?(curH-initH)/2-curTop:-curTop
      curBoxLeft=initLeft-curLeft
      curBoxTop=initTop+dy
      gl.useProgram(dust)
      gl.uniform2f(uDust.screen,curW,curH)
      gl.uniform1f(uDust.height,canvas.height)
      gl.useProgram(mark)
      gl.uniform2f(uMark.screen,curW,curH)
      gl.uniform4f(uMark.box,curBoxLeft,curBoxTop,initW,initRectH)
      gl.useProgram(sparkProg)
      gl.uniform2f(uSpark.screen,curW,curH);gl.uniform1f(uSpark.height,canvas.height)
      gl.uniform3f(uSpark.orbit,ox,oy,ok)
      gl.uniform2f(uSpark.offset,forward?0:-curLeft,forward?0:-curTop)
      gl.useProgram(bloomProg)
      gl.uniform2f(uBloom.screen,curW,curH);gl.uniform4f(uBloom.logo,curBoxLeft,curBoxTop,k,ky)
      gl.useProgram(petalProg)
      gl.uniform2f(uPetal.screen,curW,curH);gl.uniform4f(uPetal.logo,curBoxLeft,curBoxTop,k,ky)
      if(forward)hasLogo=uploadLogo(curBoxLeft,curBoxTop,initW,initRectH,dpr)
      gl.useProgram(finishProg)
      gl.uniform2f(uFinish.screen,curW,curH);gl.uniform1f(uFinish.height,canvas.height)
      gl.uniform4i(uFinish.logoBox,logoBoxPx[0],logoBoxPx[1],logoBoxPx[2],logoBoxPx[3])
      if(heroOk){
        gl.useProgram(globeProg);gl.uniform2f(uGlobe.screen,curW,curH)
        gl.useProgram(starProg);gl.uniform2f(uStar.screen,curW,curH);gl.uniform3f(uStar.orbitXform,ox,oy,ok)
        gl.useProgram(jetProg);gl.uniform2f(uJet.screen,curW,curH)
      }
      if(onViewport)onViewport(vp)
    }

    if(!canvas.isConnected)overlay.before(canvas)
    gl.bindBuffer(gl.ARRAY_BUFFER,dustBuf);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)

    let minSpark=Infinity,maxSpark=-Infinity
    if(sparks.length){
      const sd=new Float32Array(sparks.length*9)
      sparks.forEach((p,i)=>{
        sd.set([p.x,p.y,p.dx,p.dy,p.at,p.end,p.sw,p.phase,p.landing],i*9)
        minSpark=Math.min(minSpark,forward?p.at:5.8-p.end-.12)
        maxSpark=Math.max(maxSpark,forward?p.end:p.landing+.19)
      })
      gl.bindBuffer(gl.ARRAY_BUFFER,sparkBuf);gl.bufferData(gl.ARRAY_BUFFER,sd,gl.STATIC_DRAW)
    }

    const pd=new Float32Array(petals.length*8)
    let minPetalOpen=Infinity,maxPetalEnd=-Infinity
    petals.forEach((p,i)=>{
      pd.set([p.x,p.y,p.open,p.at,p.i,p.drift,p.phase,0],i*8)
      if(p.open<minPetalOpen)minPetalOpen=p.open
      const end=p.at+1.19*(1.25+.26*p.drift)
      if(end>maxPetalEnd)maxPetalEnd=end
    })
    gl.bindBuffer(gl.ARRAY_BUFFER,petalBuf);gl.bufferData(gl.ARRAY_BUFFER,pd,gl.STATIC_DRAW)

    gl.activeTexture(gl.TEXTURE0)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R32F,n,1,0,gl.RED,gl.FLOAT,null)

    gl.useProgram(dust)
    gl.uniform1i(uDust.columns,n)
    gl.uniform1f(uDust.ratio,dpr);gl.uniform1f(uDust.size,dot)
    gl.uniform1f(uDust.arcScale,forward?5:W*.13)
    gl.useProgram(mark)
    gl.uniform1i(uMark.growing,+forward)
    gl.useProgram(sparkProg)
    gl.uniform1f(uSpark.ratio,dpr)
    gl.useProgram(bloomProg)
    gl.uniform1i(uBloom.growing,+forward);gl.uniform1f(uBloom.ratio,dpr)
    gl.useProgram(petalProg)
    gl.uniform1i(uPetal.columns,n);gl.uniform1i(uPetal.growing,+forward)
    if(heroOk){
      gl.useProgram(globeProg);gl.uniform1i(uGlobe.growing,+forward)
      gl.useProgram(starProg);gl.uniform1i(uStar.growing,+forward)
    }

    const markDirty=()=>{vpDirty=true}
    const vv=window.visualViewport
    addEventListener('resize',markDirty)
    vv?.addEventListener('resize',markDirty)
    vv?.addEventListener('scroll',markDirty)
    detachViewport=()=>{
      removeEventListener('resize',markDirty)
      vv?.removeEventListener('resize',markDirty)
      vv?.removeEventListener('scroll',markDirty)
    }
    applyViewport(viewportMetrics())
    vpDirty=false

    if(gl.getError()!==gl.NO_ERROR){detachViewport();detachViewport=null;return null}
    canvas.hidden=false

    function drawMaskedLayer(entry,gt,satA){
      const {box,art,clk,smooth:sm}=entry
      const first=forward?clk.outFirst:clk.backFirst
      const last=forward?clk.outLast:clk.backLast
      if(forward?gt>=last:gt<=first)return
      const intact=forward?gt<=first:gt>=last
      gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,art)
      gl.uniform4f(uGlobe.box,ox+box[0]*2*ok,oy+box[1]*2*ok,box[2]*2*ok,box[3]*2*ok)
      if(intact){
        gl.uniform1i(uGlobe.mode,0);gl.uniform1f(uGlobe.alpha,1)
      }else{
        gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,clk.tex)
        gl.uniform2i(uGlobe.maskSize,box[2],box[3])
        gl.uniform1f(uGlobe.duration,forward?clk.outDur:clk.backDur)
        gl.uniform1f(uGlobe.alpha,1);gl.uniform1f(uGlobe.satAlpha,satA)
        gl.uniform1i(uGlobe.mode,sm?2:1)
      }
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    }
    function drawStaticLayer(entry,a){
      if(a<=.001)return
      const {box,art}=entry
      gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,art)
      gl.uniform4f(uGlobe.box,ox+box[0]*ok,oy+box[1]*ok,box[2]*ok,box[3]*ok)
      gl.uniform1i(uGlobe.mode,0);gl.uniform1f(uGlobe.alpha,a)
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    }
    function drawGlobe(gt){
      if(!heroOk)return
      if(!forward&&gt<1.75)return
      const satA=heroInfo.satelliteAlpha(gt,forward)
      gl.bindVertexArray(plainVao)
      // Stars (1 draw call, ~418 instanced 2x2 quads)
      const sFirst=forward?starOutFirst:starBackFirst,sLast=forward?starOutLast:starBackLast
      if(forward?gt<sLast:gt>sFirst){
        gl.useProgram(starProg);gl.uniform1f(uStar.t,gt)
        gl.bindVertexArray(starVao)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,starCount)
        gl.bindVertexArray(plainVao)
      }
      gl.useProgram(globeProg);gl.uniform1f(uGlobe.t,gt)
      drawMaskedLayer(layers.disc,gt,satA)
      drawMaskedLayer(layers.land,gt,satA)
      drawMaskedLayer(layers.rings,gt,satA)
      // Ring gap behind satellite
      if(!(forward?gt<=1.21||gt>=2.12:gt<=1.95||gt>=4.46)){
        const g=layers.gap,box=g.box
        gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,g.art)
        gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,g.clk.tex)
        gl.uniform4f(uGlobe.box,ox+box[0]*2*ok,oy+box[1]*2*ok,box[2]*2*ok,box[3]*2*ok)
        gl.uniform2i(uGlobe.maskSize,box[2],box[3])
        gl.uniform1f(uGlobe.duration,.12);gl.uniform1f(uGlobe.alpha,1);gl.uniform1f(uGlobe.satAlpha,satA)
        gl.uniform1i(uGlobe.mode,3)
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
      }
      // Links
      if(forward){
        const a=1-smooth(.5,.72,gt)
        if(a>.001){
          const box=layers.links.box
          gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,layers.links.art)
          gl.uniform4f(uGlobe.box,ox+box[0]*2*ok,oy+box[1]*2*ok,box[2]*2*ok,box[3]*2*ok)
          gl.uniform1i(uGlobe.mode,0);gl.uniform1f(uGlobe.alpha,a)
          gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
        }
      }else drawMaskedLayer(layers.links,gt,satA)
      // Craft: ships, satellite, jets
      drawStaticLayer(layers.ships,forward?1-smooth(.99,1.39,gt):smooth(3.89,4.68,gt))
      drawStaticLayer(layers.satellite,satA)
      if(!forward)drawStaticLayer(layers.jets,smooth(3.77,4.63,gt))
      else if(gt<=heroInfo.TIMES.fwdJetHide)drawStaticLayer(layers.jets,1)
      else{
        gl.useProgram(jetProg)
        const scale=572/(486*1080/1184)
        for(let i=0;i<ORBIT.jets.length;i++){
          const a=Math.max(0,gt-[.82,.72,.92][i])
          if(a>1.6)continue
          const [jx,jy]=ORBIT.jets[i]
          const d=(60*a+330*a*a+1050*a*a*a)*scale
          const size=180*(1+.32*smooth(0,1,a))
          const px=2*(jx+10)+.903*d
          const alpha=1-smooth(1320-size,1320-size*.42,px)
          if(alpha<=.001)continue
          const py=2*jy-.43*d-40*a*a*scale
          gl.uniform4f(uJet.pose,ox+px*ok,oy+py*ok,size*ok,-.10*smooth(0,.8,a))
          gl.uniform1f(uJet.spriteIndex,i);gl.uniform1f(uJet.alpha,alpha)
          gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
        }
      }
    }

    function render(t,globeTime){
      if(lost||gl.isContextLost())return false
      const vp=viewportMetrics()
      if(vpDirty||vp.left!==curLeft||vp.top!==curTop||vp.w!==curW||vp.h!==curH){
        applyViewport(vp)
        vpDirty=false
      }
      const finish=forward&&hasLogo?smooth(6.48,6.84,t):0
      if(finish>=1){
        gl.clearColor(34/255,63/255,50/255,1)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.useProgram(finishProg);gl.uniform1f(uFinish.finish,1)
        gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,logoTex)
        gl.bindVertexArray(plainVao)
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
        gl.bindVertexArray(null)
        return true
      }
      gl.clearColor(finish>0?34/255:0,finish>0?63/255:0,finish>0?50/255:0,finish>0?1:0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      const gt=globeTime??(forward?t:Math.max(.8,.8+(t-3.36)*1.85))
      if(heroOk&&(forward?gt>.50&&gt<2.85:gt<5.4))drawGlobe(gt)
      gl.activeTexture(gl.TEXTURE0)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,n,1,gl.RED,gl.FLOAT,floor)
      gl.useProgram(dust);gl.uniform1f(uDust.t,t)
      gl.bindVertexArray(dustVao)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n+grains.length)
      if(forward?t>=2.78:t<3.25){
        gl.useProgram(mark);gl.uniform1f(uMark.t,t)
        gl.bindVertexArray(plainVao)
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
      }
      if(sparks.length&&t>=minSpark&&t<=maxSpark){
        gl.useProgram(sparkProg);gl.uniform1f(uSpark.t,t)
        gl.bindVertexArray(sparkVao)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,sparks.length)
      }
      // Flower-only revision: old yellow circles & white daisies replaced by BOTANICAL_FX overlay
      if(finish>0){
        gl.useProgram(finishProg);gl.uniform1f(uFinish.finish,finish)
        gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,logoTex)
        gl.bindVertexArray(plainVao)
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
      }
      gl.bindVertexArray(null)
      return true
    }
    return {render,ownsAll:heroOk}
  }
  return {start,hide(){if(detachViewport){detachViewport();detachViewport=null}canvas.hidden=true}}
}

function viewportMetrics(){
  const vv=window.visualViewport
  const unzoomed=vv&&Math.abs((vv.scale||1)-1)<.02
  const left=unzoomed?Math.round(vv.offsetLeft):0
  const top=unzoomed?Math.round(vv.offsetTop):0
  const w=Math.max(1,Math.round(unzoomed?vv.width:innerWidth))
  const h=Math.max(1,Math.round(unzoomed?vv.height:innerHeight))
  return {left,top,w,h}
}

function warm(){
  const logoSrc=document.querySelector('.wordmark img')?.getAttribute('src')||'assets/metal-logo.png'
  return prepared??=Promise.all([T.growth,T.petalAtlas,logoSrc].map(async url=>{
    const img=new Image();img.src=url;await img.decode();return img
  })).then(([growth,atlas,logoImg])=>{
    const ctx=context(1546,768)
    const read=img=>{ctx.clearRect(0,0,1546,768);ctx.drawImage(img,0,0);return ctx.getImageData(0,0,1546,768).data}
    const clock=read(growth)
    const ink=[],bloom=[],petalsRead=context(1152,640,true)
    petalsRead.drawImage(atlas,0,0)
    const tex=petalsRead.getImageData(0,0,1152,640)
    for(let j=0;j<tex.data.length;j+=4){
      const d=tex.data,a=d[j],v=a?Math.min(1,d[j+1]/a):0
      d[j]=255*v;d[j+1]=250*v;d[j+2]=243*v;d[j+3]=a
    }
    petalsRead.putImageData(tex,0,0)
    // Copy to a GPU-friendly canvas once so 2D fallback never re-uploads a readback surface.
    const petalsGpu=context(1152,640,false)
    petalsGpu.drawImage(petalsRead.canvas,0,0)
    petalsRead.canvas.width=petalsRead.canvas.height=0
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
    try{batch=makeBatch(ink,bloom,petalsGpu.canvas,logoImg)}catch(error){console.warn('Using 2D particles',error)}
    ctx.canvas.width=ctx.canvas.height=0
    let fallbackData
    function fallbackInk(){
      if(!fallbackData){
        const inkLayer=context(1546,768)
        fallbackData={inkLayer,buf:inkLayer.createImageData(1546,768),grow:buckets('grow'),drop:buckets('drop')}
      }
      return fallbackData
    }
    return {ink,bloom,petals:petalsGpu.canvas,logoImg,fallbackInk}
  }).catch(error=>{prepared=undefined;throw error})
}
const layouts=[]
function layout(data,forward,rect,orbit,intro){
  const W=innerWidth,H=innerHeight
  const bounds=intro.getBoundingClientRect(),orb=orbit.getBoundingClientRect()
  const key=[W,H,rect.left,rect.top,rect.width,rect.height,bounds.left,bounds.top,bounds.width,bounds.height,orb.left,orb.top,orb.width,orb.height].map(x=>Math.round(x*100)).join(',')
  if(layouts[+forward]?.key===key)return layouts[+forward]
  const k=rect.width/1546,ky=rect.height/768
  const box=orb,s=Math.min(box.width/1320,box.height/1400)
  const ox=box.left+box.width/2-660*s,oy=box.top+box.height/2-700*s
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
  // Keep the outbound seeds. On return, snap outline samples to the yellow
  // core and store native coordinates so toolbar changes move both together.
  const links=ORBIT.layers.links
  const inkLinks=forward?null:links.getContext('2d').getImageData(0,0,links.width,links.height).data
  const petalSeed=seed
  sample(links,215,(x,y,u,v,i)=>{
    const flower=bloom[i%bloom.length]
    let landing=0
    if(!forward){
      let best=Infinity
      x=u+.5;y=v+.5
      for(let b=v-8;b<=v+8;b++)for(let a=u-8;a<=u+8;a++){
        const j=4*(b*links.width+a),d=(a-u)**2+(b-v)**2
        if(d>=best||inkLinks[j]<240||inkLinks[j+1]<185||inkLinks[j+3]<240)continue
        x=a+.5;y=b+.5;best=d
      }
      const ds=clamp(Math.hypot((x>>1)*2+1-2*(ORBIT.sx+10),(y>>1)*2+1-2*ORBIT.sy)/HERO.maxLink())
      landing=3.36+(HERO.TIMES.links[0]+.65*ds-.8)/1.85
    }
    sparks.push({x,y,landing,at:.5+.19*rand(),
      dx:rect.left+k*flower.x,dy:rect.top+ky*flower.y,end:flower.at+.15*rand(),
      sw:rand()*2-1,phase:rand()*6.28})
  })
  if(!forward)seed=petalSeed
  T.petals.forEach(([index,angle,open,x,y],i)=>{
    const f=bloom[index],at=.28+.93*(1-x/1546)+rand()*.54
    petals.push({i,x,y,f,at,open,drift:rand()*2-1,phase:rand()*6.28})
  })
  return layouts[+forward]={key,grains,sparks,petals}
}
function create(data,forward,canvas,rect,orbit,intro,decay,logo){
  const initVp=viewportMetrics()
  const W=initVp.w,H=initVp.h,dpr=Math.min(2,devicePixelRatio||1)
  let linkX=0,linkY=0,linkScale=1
  let curLeft=initVp.left,curTop=initVp.top,curW=W,curH=H
  function syncOverlay(vp){
    curLeft=vp.left;curTop=vp.top;curW=vp.w;curH=vp.h
    if(!forward){
      const box=orbit.getBoundingClientRect()
      linkScale=Math.min(box.width/1320,box.height/1400)
      linkX=box.left-curLeft+box.width/2-660*linkScale
      linkY=box.top-curTop+box.height/2-700*linkScale
    }
    const bw=Math.max(1,Math.round(curW*dpr)),bh=Math.max(1,Math.round(curH*dpr))
    if(canvas.width!==bw)canvas.width=bw
    if(canvas.height!==bh)canvas.height=bh
    canvas.style.left=curLeft+'px';canvas.style.top=curTop+'px'
    canvas.style.width=curW+'px';canvas.style.height=curH+'px'
    g.setTransform(dpr,0,0,dpr,0,0)
  }
  const g=canvas.getContext('2d')
  syncOverlay(initVp)
  const k=rect.width/1546,ky=rect.height/768
  const {grains,sparks,petals}=layout(data,forward,rect,orbit,intro)
  const {ink,bloom}=data
  const columns=Math.ceil(W/2),piles=new Float32Array(columns),floor=new Float32Array(columns)
  const colors=['#696964','#a19c93','#c9c6bd','#ebe6da']
  const dot=clamp(W/420)*1.2
  let logoFallback=null,logoFallbackKey=''
  function getLogoFallback(left,top){
    if(!data.logoImg)return null
    const x0=Math.floor(left*dpr),y0=Math.floor(top*dpr)
    const pw=Math.max(1,Math.ceil((left+rect.width)*dpr)-x0),ph=Math.max(1,Math.ceil((top+rect.height)*dpr)-y0)
    const dx=left*dpr-x0,dy=top*dpr-y0,dw=rect.width*dpr,dh=rect.height*dpr
    const key=[x0,y0,pw,ph,Math.round(dx*100),Math.round(dy*100),Math.round(dw*100),Math.round(dh*100)].join(',')
    if(logoFallback&&key===logoFallbackKey)return logoFallback
    const lc=context(pw,ph,false)
    lc.fillStyle='#223f32';lc.fillRect(0,0,pw,ph)
    lc.imageSmoothingQuality='high';lc.drawImage(data.logoImg,dx,dy,dw,dh)
    logoFallbackKey=key
    return logoFallback={canvas:lc.canvas,x0,y0,pw,ph}
  }
  // Flower-only botanical overlay canvas synced tightly above the WebGL2/2D portrait canvas
  const botOverlay=document.createElement('canvas')
  botOverlay.id='phone-botanical'
  botOverlay.setAttribute('aria-hidden','true')
  botOverlay.style.cssText='position:fixed;left:0;top:0;z-index:3;pointer-events:none'
  canvas.after(botOverlay)
  const bctx=botOverlay.getContext('2d')
  function syncBotOverlay(vp){
    const bw=Math.max(1,Math.round(vp.w*dpr)),bh=Math.max(1,Math.round(vp.h*dpr))
    if(botOverlay.width!==bw)botOverlay.width=bw
    if(botOverlay.height!==bh)botOverlay.height=bh
    botOverlay.style.left=vp.left+'px';botOverlay.style.top=vp.top+'px'
    botOverlay.style.width=vp.w+'px';botOverlay.style.height=vp.h+'px'
    bctx.setTransform(dpr,0,0,dpr,0,0)
  }
  syncBotOverlay(initVp)
  let gpu
  try{gpu=batch?.start(canvas,grains,floor,rect,forward,dot,dpr,W,H,orbit,sparks,petals,vp=>{syncOverlay(vp);syncBotOverlay(vp)})}
  catch(error){batch?.hide();console.warn('Using 2D particles',error)}
  let lastInk=-1,previous=0,overlayDirty=true
  // 8x4 dirty tile bounds for the 2D fallback ink layer (1546x768)
  const tx0=new Int16Array(32),ty0=new Int16Array(32),tx1=new Int16Array(32),ty1=new Int16Array(32)
  function fallback(t){
    const vp=viewportMetrics()
    if(vp.left!==curLeft||vp.top!==curTop||vp.w!==curW||vp.h!==curH)syncOverlay(vp)
    const fw=curW,fh=curH
    const rLeft=rect.left-curLeft,rTop=rect.top+(forward?(curH-H)/2-curTop:-curTop)
    g.clearRect(0,0,fw,fh)
    overlayDirty=true
    const finish=forward?smooth(6.48,6.84,t):0
    if(finish>=1){
      const lf=getLogoFallback(rLeft,rTop)
      if(lf){
        g.fillStyle='#223f32';g.fillRect(0,0,fw,fh)
        g.drawImage(lf.canvas,lf.x0/dpr,lf.y0/dpr,lf.pw/dpr,lf.ph/dpr)
        return
      }
    }
    const {inkLayer,buf,grow,drop}=data.fallbackInk()
    if(lastInk===-1){
      buf.data.fill(0)
      if(!forward)for(const p of ink)buf.data[p.i*4+3]=p.alpha
      inkLayer.putImageData(buf,0,0)
      lastInk=-2
    }
    g.fillStyle='#8d8981'
    for(let x=0;x<columns;x++)if(floor[x])g.fillRect(x*2,fh-floor[x],2,floor[x])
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
          y=p.srcY+(fh-h-p.srcY)*z
        }else if(t<p.lift){
          x=p.base;y=fh-h*(i%73)/73
        }else{
          const u=smooth(p.lift,p.end,t),arc=Math.sin(u*Math.PI)
          x=p.base+(p.dx-p.base)*u+arc*(p.sw*fw*.13+Math.sin(6*u+p.phase)*8)
          y=fh-h+(p.dy-fh+h)*u+arc*(forward?5:fw*.13)*p.sw
        }
        g.fillRect(x,y,dot,dot)
      }
    }
    g.globalAlpha=1
    const frame=Math.floor((forward?Math.min(t,6):Math.max(t,1))*30)
    const showInk=forward?t>=2.78:t<3.25
    if(showInk&&frame!==lastInk){
      lastInk=frame
      const d=buf.data,rows=forward?grow:drop
      const low=Math.floor((Math.min(t,previous)-(forward?.15:.05))*30)
      const high=Math.floor((Math.max(t,previous)+(forward?0:.05))*30)
      tx1.fill(-1)
      for(let j=Math.max(0,low);j<=high;j++){
        if(!rows[j])continue
        for(const p of rows[j]){
          const u=forward?(t-p.grow)/.15:(p.drop+.05-t)/.10
          const index=p.i*4+3,old=d[index]
          d[index]=p.alpha*clamp(u)
          if(old===d[index])continue
          const tile=((p.y/192)|0)*8+((p.x/194)|0)
          if(tx1[tile]<0){tx0[tile]=tx1[tile]=p.x;ty0[tile]=ty1[tile]=p.y}
          else{
            if(p.x<tx0[tile])tx0[tile]=p.x;if(p.x>tx1[tile])tx1[tile]=p.x
            if(p.y<ty0[tile])ty0[tile]=p.y;if(p.y>ty1[tile])ty1[tile]=p.y
          }
        }
      }
      previous=t
      for(let tile=0;tile<32;tile++){
        if(tx1[tile]>=0)inkLayer.putImageData(buf,0,0,tx0[tile],ty0[tile],tx1[tile]-tx0[tile]+1,ty1[tile]-ty0[tile]+1)
      }
    }
    if(showInk){
      g.drawImage(inkLayer.canvas,rLeft,rTop,rect.width,rect.height)
    }
    if(sparks.length){
      g.fillStyle='#ffcd51'
      for(const p of sparks){
        const clock=forward?t:Math.max(p.at,5.8-t+smooth(3.9,p.landing,t)*(p.at+p.landing-5.8))
        if(forward?(t<p.at||t>p.end):(clock>p.end+.12||t>p.landing+.19))continue
        const u=smooth(p.at,p.end,clock),arc=Math.sin(Math.PI*u)
        const sx=forward?p.x:linkX+p.x*linkScale-.8,sy=forward?p.y:linkY+p.y*linkScale-.8
        const x=sx+(p.dx-(forward?0:curLeft)-sx)*u+arc*(p.sw*fw*.38+Math.sin(u*9+p.phase)*18)
        const y=sy+(p.dy-(forward?0:curTop)-sy)*u+arc*(Math.cos(u*6+p.phase)*fh*.14+fh*.1)
        const fade=forward?1:(1-smooth(p.end,p.end+.12,clock))*(1-smooth(p.landing+.082,p.landing+.19,t))
        g.globalAlpha=(.64+.34*Math.sin(clock*7+p.phase))*fade
        g.fillRect(x,y,1.6,1.6)
      }
      g.globalAlpha=1
    }
    // Flower-only revision: drawn cleanly by BOTANICAL_FX in draw()
    if(finish>0){
      const lf=getLogoFallback(rLeft,rTop)
      if(lf){
        g.globalAlpha=finish
        g.drawImage(lf.canvas,lf.x0/dpr,lf.y0/dpr,lf.pw/dpr,lf.ph/dpr)
        g.globalAlpha=1
      }
    }
  }
  const idx=x=>Math.max(0,Math.min(columns-1,x))
  // The shared landing solver needs the dune height at future clip times.
  // Use the same grain intervals and triangular filter as the visible pile.
  const byColumn=forward?null:Array.from({length:columns},()=>[])
  if(byColumn)for(const p of grains)byColumn[idx(p.base>>1)].push(p)
  function pileAt(column,clipTime){
    if(clipTime===undefined)return floor[column]
    const seconds=(clipTime-decay.from)/decay.rate
    if(seconds<=0)return 0
    let sum=0
    for(let r=-6;r<=6;r++){
      for(const p of byColumn[idx(column+r)]){
        if(seconds>=p.land&&seconds<p.lift)sum+=7-Math.abs(r)
      }
    }
    return sum/49*W/850
  }
  function draw(t,globeTime){
    piles.fill(0)
    for(const p of grains)if(t>=p.land&&t<p.lift)piles[p.base>>1]++
    for(let x=0;x<columns;x++){
      let sum=0
      for(let r=-6;r<=6;r++)sum+=piles[idx(x+r)]*(7-Math.abs(r))
      floor[x]=sum/49*W/850
    }
    const usedGpu=gpu?.render(t,globeTime)
    if(usedGpu){
      if(overlayDirty){g.clearRect(0,0,curW,curH);overlayDirty=false}
    }else{
      fallback(t)
    }
    if(window.BOTANICAL_FX?.ready){
      const vp=viewportMetrics()
      if(vp.left!==curLeft||vp.top!==curTop||vp.w!==curW||vp.h!==curH)syncBotOverlay(vp)
      const fw=vp.w,fh=vp.h
      const rLeft=rect.left-vp.left,rTop=rect.top+(forward?(fh-H)/2-vp.top:-vp.top)
      bctx.clearRect(0,0,fw,fh)
      if(forward){
        const finish=smooth(6.48,6.84,t)
        if(finish<1&&t>=4.25){
          bctx.globalAlpha=1-finish
          BOTANICAL_FX.drawForward(bctx,t,rLeft,rTop,k,ky)
          bctx.globalAlpha=1
        }
      }else{
        const dClock=decay.from+t*decay.rate
        // Fade the whole layer like the desktop video, including sprites
        // that set their own alpha while drying on the dune.
        if(dClock>=decay.to)botOverlay.style.opacity=1-smooth(decay.to,decay.to+decay.blend*decay.rate,dClock)
        if(dClock<decay.to+decay.blend*decay.rate){
          // Scale horizontal flutter to the wordmark. Match vertical travel
          // to the available drop from the flower band to the visible floor.
          const unit=k/logo.scale
          const groundYAt=(x,when)=>(fh-pileAt(idx(Math.floor(x*unit/2)),when))/unit
          const fallScale=(fh-rTop-320*ky)/unit/(1080-logo.y-320*logo.scale)
          bctx.save()
          bctx.scale(unit,unit)
          BOTANICAL_FX.drawDecay(bctx,dClock,rLeft/unit,rTop/unit,k/unit,ky/unit,groundYAt,fallScale,fw/unit,true)
          bctx.restore()
        }
      }
    }
    return !!usedGpu
  }
  draw.cleanup=()=>{botOverlay.remove()}
  draw.ownsAll=!!gpu?.ownsAll
  return draw
}
return {warm,create,layout,viewportMetrics,hide(){batch?.hide();document.querySelectorAll('#phone-botanical').forEach(el=>el.remove())}}
})()
