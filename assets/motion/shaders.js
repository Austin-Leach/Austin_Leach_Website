// GLSL port of the drawing code in the original gr.c (part "fwd") and tr.c (part "wind").
// Constants are the originals. `sim` coordinates are the clips' own pixels; `scale` turns them into css px.
// Every position is a function of time alone, so the film can be paused, reversed or scrubbed.
window.SHADERS=(()=>{
const common=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp usampler2D;precision highp sampler3D;
uniform float t,dpr,fwd,green,scale;
uniform vec2 view;           // css px
uniform vec2 stage;          // sim px
uniform vec3 globe;          // sim px: centre, radius
const float K=1080./1184.;   // the screenshot-to-clip ratio used throughout prep.py
#define PI 3.14159265
float hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ss(float a,float b,float v){float u=clamp((v-a)/(b-a),0.,1.);return u*u*(3.-2.*u);}
vec4 screen(vec2 p){return vec4(p*scale/view*vec2(2,-2)+vec2(-1,1),0,1);}
vec3 ground(vec2 p){
  float g;
  if(fwd>.5){float w=.05*sin(p.x*.006+1.)+.03*sin(p.x*.017);g=ss(0.,1.,(t-1.75-1.0*((stage.y-p.y)/stage.y+w))/1.15);}
  else g=1.-ss(0.,1.,(t-1.0-.42*distance(p,globe.xy)/1100.)/1.25);
  return mix(vec3(13),vec3(34,63,50),max(g,green))/255.;
}
`
const quad=`#version 300 es
in vec2 q;out vec2 uv;void main(){uv=q;gl_Position=vec4(q*2.-1.,0,1);}`

// Restore the original wind grain clock for the name, statement and actions.
const scene=common+`
uniform sampler2D ink,clock;
uniform float cell;
in vec2 uv;out vec4 o;
void main(){
  vec2 st=vec2(uv.x,1.-uv.y);
  vec2 v=texelFetch(clock,ivec2(st*view*dpr/cell),0).zw;
  float arrival=(v.x*255.*256.+v.y*255.)/65535.*8.;
  o=texture(ink,st)*clamp((t-arrival+.03)/.10,0.,1.);
}`
// The pile, shaded as in the clips: brighter crest, darker body, light from the left.
const sand=common+`
uniform sampler2D skyline,duneTex,speck;uniform vec3 clip;uniform float frames,mh;in vec2 uv;out vec4 o;
float shade(float d,float sl){d=max(d,0.);return 1.05-.40*(1.-exp(-d/42.))+.28*sl*exp(-d/32.);}
vec2 sky(int x,float fr){
  x=clamp(x,0,int(stage.x)-1);fr=clamp(fr,0.,frames-1.);int a=int(fr);
  return mix(texelFetch(skyline,ivec2(x,a),0).rg,texelFetch(skyline,ivec2(x,min(a+1,int(frames)-1)),0).rg,fract(fr));
}
float slope(int x,float fr){return clamp((sky(x+6,fr).y-sky(x-6,fr).y)/12.,-.6,.6);}
void main(){
  vec2 p=vec2(uv.x,1.-uv.y)*stage;
  float up=stage.y-p.y;int x=int(p.x);
  if(up>mh+260.)discard;
  if(fwd>.5){
    vec2 h=sky(x,t*30.);
    if(h.x<=0.)discard;
    float a=clamp(h.x-up+.5,0.,1.);if(a<=0.)discard;
    vec3 c=texelFetch(speck,ivec2(mod(floor(p),vec2(512,256))),0).rgb*shade(h.y-up,slope(x,t*30.));
    o=vec4(c,1)*a;return;
  }
  vec2 n=floor(p);
  float lvl=clamp((n.y-(stage.y-mh))/mh,0.,1.);
  float gone=.85+.75*n.x/stage.x+1.45*pow(lvl,1.15)+.13*sin(n.x*.021+n.y*.05)+.09*sin(n.x*.063-n.y*.03+2.)+.05*sin(n.x*.19+n.y*.11)+hash2(n)*.10;
  if(gone<=t)discard;
  vec2 e=vec2((uv.x*view.x-clip.x)/clip.z/1920.,1.-uv.y*view.y/clip.z/200.);
  if(e.x<0.||e.x>1.||e.y<0.)discard;
  float k=shade(sky(x,t*30.).y-up,slope(x,t*30.))/shade(sky(x,0.).y-up,slope(x,0.));
  vec4 c=texture(duneTex,e);
  o=vec4(min(c.rgb*k,vec3(c.a)),c.a);
}`

const grainFrag=`#version 300 es
precision highp float;in vec4 col;in vec3 at;flat in vec2 shape;out vec4 o;
void main(){ // an antialiased streak: at = along, across; shape = half length, half width (device px)
  vec2 e=clamp(shape-abs(at.xy)+.5,0.,1.);
  o=col*e.x*e.y;
}`
// The clips splat ~0.8 dots per pixel of travel, so faster dust is longer and fainter.
const streak=`
out vec4 col;out vec3 at;flat out vec2 shape;
void none(){col=vec4(0);shape=vec2(0);at=vec3(9);gl_Position=vec4(2,2,2,1);}
void emit(vec2 b,vec2 v,vec3 c,float a,float width){
  float L=length(v),px=scale*dpr;
  vec2 dir=L>.4?v/L:vec2(1,0),n=vec2(-dir.y,dir.x);
  if(L<=.4)L=0.;
  float w=width*px,wide=max(w,1.),len=max((L+width)*px,1.);
  a*=min(1.,w/wide)*min(1.,(L+width)*px/len);
  shape=vec2(len,wide)*.5;
  vec2 k=(q*2.-1.)*(shape+1.);at=vec3(k,0);
  col=vec4(c*a,a);
  gl_Position=screen(b-v*.5+(dir*k.x+n*k.y)/px);
}
`
const flight=`
vec2 bezier(vec4 a,vec4 b,float e){float i=1.-e;return i*i*i*a.xy+3.*i*i*e*a.zw+3.*i*e*e*b.xy+e*e*e*b.zw;}
vec2 gpos(vec4 a,vec4 b,vec4 m,float s,float A,out float u){ // gr.c
  u=clamp((s-m.x)/(m.y-m.x),0.,1.);float e=u*u*(3.-2.*u);
  vec2 p=bezier(a,b,e);A*=sin(PI*e);
  return p+A*vec2(sin(p.y*.009+s*1.6)+.6*sin(p.x*.017-s*2.1+p.y*.011)+.3*sin(m.z*40.+s*4.),
                  .8*sin(p.x*.0095-s*1.4)+.5*sin(p.y*.019+s*1.9)+.3*cos(m.z*31.+s*3.3));
}
vec2 wpos(vec4 a,vec4 b,vec4 m,float s,out float u){ // tr.c
  u=clamp((s-m.x)/(m.y-m.x),0.,1.);float e=u*u*(3.-2.*u);
  e=.55*e+.45*(1.-pow(1.-u,2.4))*ss(0.,.35,u);
  vec2 p=bezier(a,b,e);float A=52.*sin(PI*e)*ss(0.,.12,u);
  return p+A*vec2(sin(p.y*.0085+s*1.6)+.6*sin(p.x*.017-s*2.1+p.y*.011)+.25*sin(m.z*40.+s*5.),
                  .8*sin(p.x*.0095-s*1.4)+.5*sin(p.y*.019+s*1.9+p.x*.006)+.25*cos(m.z*31.+s*4.));
}
`
// Falling grains replay the recorded physics, eased between the clip's 30 steps a second.
const fall=common+`
in vec2 q;in uvec3 meta;in float release;in vec4 c0;in vec4 c1;
uniform usampler2D track;
`+streak+`
vec2 key(int i){i+=int(meta.x);return vec2(texelFetch(track,ivec2(i&2047,i>>11),0).rg)/65535.*stage;}
void main(){
  float a=t-release,f=t*30.-float(meta.y);int n=int(meta.z),i=int(floor(f));
  if(a<=0.||i<0||i>=n-1){none();return;}
  vec2 p1=key(i),p2=key(i+1),p0=i>0?key(i-1):p1*2.-p2,p3=i<n-2?key(i+2):p2*2.-p1;
  float u=f-float(i);
  vec2 m1=(p2-p0)*.5,m2=(p3-p1)*.5,d=p2-p1;
  if(m1.y<0.||m2.y<0.){m1=d;m2=d;} // bounces stay sharp
  vec2 A=2.*(p1-p2)+m1+m2,B=3.*(p2-p1)-2.*m1-m2;
  vec2 p=((A*u+B)*u+m1)*u+p1,v=((3.*A*u+2.*B)*u+m1)*.5; // half-frame shutter
  float w=ss(.1,.9,a),big=1.-ss(0.,.45,a),L=length(v);
  emit(p,v,mix(c0.rgb,c1.rgb,w),clamp(2.1/(L*.8+1.),.18,1.),mix(1.15,2.,big));
}`

// Uptake into the thorns (fwd) and the wind that builds the page (wind).
const travel=common+`
uniform float windPass;
bool skipGrain(float kind){
  return windPass==1. ? kind==1. : windPass==2. && kind!=1.;
}
in vec2 q;in vec4 pathA;in vec4 pathB;in vec4 when;in vec4 c0;in vec4 c1; // when: release, arrival, phase, kind
`+streak+flight+`
void main(){
  if(t<=when.x||t>=when.y){none();return;}
  float u,u0;vec2 p,o;
  if(fwd>.5){
    p=gpos(pathA,pathB,when,t,26.,u);o=gpos(pathA,pathB,when,t-.018,26.,u0);
    vec2 v=p-o;
    emit(p,v,c0.rgb*(1.-ss(.72,1.,u)),clamp(2./(length(v)*.8+1.),.18,1.),1.15);
  }else{
    bool lost=when.w>8.5;
    if(skipGrain(when.w)){none();return;}
    p=wpos(pathA,pathB,when,t,u);o=wpos(pathA,pathB,when,t-.019,u0);
    vec2 v=p-o;
    float A=lost?(1.-ss(.35,1.,u))*.8:1.,big=lost?0.:ss(.6,1.,u);
    emit(p,v,mix(c0.rgb,c1.rgb,ss(.25,.85,u)),A*clamp(2./(length(v)*.8+1.),.17,1.),mix(1.15,2.,big));
  }
}`

// Haze around dense streams: count grains in 4 px cells, blur, veil.
const count=common+`
uniform float windPass;
bool skipGrain(float kind){
  return windPass==1. ? kind==1. : windPass==2. && kind!=1.;
}
in vec2 q;in vec4 pathA;in vec4 pathB;in vec4 when;flat out float amount;
`+flight+`
void main(){
  gl_PointSize=1.;
  if(q.x+q.y>0.||t<=when.x||t>=when.y||skipGrain(when.w)){amount=0.;gl_Position=vec4(2,2,2,1);return;}
  float u;vec2 p=wpos(pathA,pathB,when,t,u);
  amount=when.w>8.5?(1.-ss(.35,1.,u))*.8:1.;
  gl_Position=vec4(p/stage*2.-1.,0,1);
}`
const countFrag=`#version 300 es
precision highp float;flat in float amount;out vec4 o;void main(){o=vec4(amount);}`
const blur=`#version 300 es
precision highp float;uniform sampler2D counts;uniform vec2 dir;in vec2 uv;out vec4 o;
void main(){vec4 s=vec4(0);float w=0.;for(int i=-14;i<=14;i++){float g=exp(-float(i*i)/60.);s+=texture(counts,uv+dir*float(i))*g;w+=g;}o=s/w;}`
const veil=common+`
uniform sampler2D counts;uniform sampler3D landing;uniform float hazeTop,hazeRows,frames;in vec2 uv;out vec4 o;
void main(){
  float a;vec3 c;
  if(fwd>.5){
    float y=((1.-uv.y)*stage.y-hazeTop)/(hazeRows*4.);
    if(y<0.)discard;
    a=.36*(1.-exp(-texture(landing,vec3(uv.x,y,(t*30.+.5)/frames)).r*255./64.));c=vec3(150,148,140);
  }else{a=.20*(1.-exp(-texture(counts,vec2(uv.x,1.-uv.y)).r*.55));c=vec3(170,167,158);}
  o=vec4(c/255.*a,a);
}`

// The 432 link sparks, each on its way to one of the nine flowers.
const fire=common+`
in vec2 q;in vec4 pathA;in vec4 pathB;in vec4 when;uniform float glow;out vec2 r;flat out vec2 heat;
`+flight+`
void main(){
  if(t<when.x||t>=when.y+.12){gl_Position=vec4(2,2,2,1);return;}
  float u;vec2 p=gpos(pathA,pathB,when,t,60.,u);
  heat=vec2(ss(0.,.25,t-when.x)*(1.-ss(0.,.12,t-when.y))*glow,.75+.25*sin(t*7.+when.z*50.));
  r=(q*2.-1.)*12.;
  gl_Position=screen(p+r);
}`
const fireFrag=`#version 300 es
precision highp float;in vec2 r;flat in vec2 heat;uniform float scale,dpr;out vec4 o;
void main(){
  float d=dot(r,r),s=max(1.,.62/(scale*dpr)); // keep the core at least a pixel wide
  float a=clamp(heat.x*(clamp(1.25*exp(-d/(3.4*s*s)),0.,1.)+.13*heat.y*exp(-d/38.)),0.,1.);
  o=vec4(vec3(255,190,60)/255.*a,a);
}`

// Branches follow the original geodesic growth clock.
const art=`
uniform vec4 logoRect; // css px: left, top, css px per artwork px
vec4 place(vec2 im){return vec4((logoRect.xy+im*logoRect.z)/view*vec2(2,-2)+vec2(-1,1),0,1);}
`
const thornVert=common+art+`
in vec2 q;out vec2 im;void main(){im=q*vec2(1546,768);gl_Position=place(im);}`
const thornFrag=common+`
uniform sampler2D growth,logo;uniform float finish;in vec2 im;out vec4 o;
void main(){
  if(finish>0.){o=vec4(texture(logo,vec2(im.x,(im.y+.21)/1.001)/vec2(1546,768)).rgb,1)*finish;return;}
  vec3 g=texelFetch(growth,ivec2(im),0).rgb;
  float when=(g.r*255.*256.+g.g*255.)/65535.*8.;
  float a=texture(growth,im/vec2(1546,768)).b*ss(0.,.16,t-when);
  o=vec4(0,0,0,a);
}`
const back=`float back(float u){u=clamp(u,0.,1.)-1.;return 1.+2.9*u*u*u+1.9*u*u;}`
const petalVert=common+art+`
in vec2 q;in vec4 petal;in vec4 bloom;in float index; // angle, start, sprite centre | flower centre, radius, outline
flat out vec4 pt;flat out vec4 fl;flat out float id;out vec2 im;
void main(){pt=petal;fl=bloom;id=index;im=(q*2.-1.)*72.;gl_Position=place(petal.zw+im+vec2(.5));}`
const petalFrag=common+back+`
uniform sampler2D petals;flat in vec4 pt;flat in vec4 fl;flat in float id;in vec2 im;out vec4 o;
void main(){
  if(t<pt.y)discard;
  float u=(t-pt.y)/.62,s=back(u),st=max(.05,back((u-.14)/.86)*.92+.08),ro=-.55*(1.-ss(0.,1.,u));
  if(s<.04)discard;
  if(u>=1.){s=st=1.;ro=0.;}
  vec2 e=vec2(cos(pt.x),sin(pt.x)),off=fl.xy-pt.zw,d=im-off;
  float c=cos(ro),n=sin(ro);vec2 r=vec2(d.x*c+d.y*n,-d.x*n+d.y*c);
  float a=dot(r,e)/s,b=dot(r,vec2(-e.y,e.x))/st;
  vec2 P=off+a*e+b*vec2(-e.y,e.x)+64.;
  if(P.x<.5||P.y<.5||P.x>127.||P.y>127.)discard;
  vec2 v=texture(petals,(P+vec2(mod(id,9.),floor(id/9.))*128.+.5)/vec2(1152,640)).rg;
  float w=clamp(v.g/max(v.r,.001),0.,1.);
  o=vec4(vec3(255,250,243)/255.*w*v.r,v.r);
}`
const budVert=common+art+`
in vec2 q;in vec4 bloom;in float opens;flat out vec4 fl;flat out float start;out vec2 r;
void main(){fl=bloom;start=opens;r=(q*2.-1.)*(bloom.z+bloom.w)*1.25;gl_Position=place(bloom.xy+r+vec2(.5));}`
const budFrag=common+back+`
uniform vec4 logoRect;flat in vec4 fl;flat in float start;in vec2 r;out vec4 o;
void main(){
  if(t<start)discard;
  float b=back((t-start)/.42),R=fl.z*b,O=R+fl.w*b,d=length(r),px=logoRect.z*dpr;
  float a=clamp((O-d)*px+.5,0.,1.),g=clamp((R-d)*px+.5,0.,1.);
  o=vec4(vec3(249,178,35)/255.*g*a,a);
}`

// Jets: the clip's launch curve, growth, bank and nine-step exposure.
const jetVert=common+`
in vec2 q;uniform vec4 jet;uniform vec4 pose;out vec2 im; // jet: centre, half size (css), index. pose: trail, size, bank
void main(){
  im=(q*2.-1.)*(abs(pose.xy)*.5+jet.z*pose.z*1.1);
  gl_Position=vec4((jet.xy-pose.xy*.5+im)/view*vec2(2,-2)+vec2(-1,1),0,1);
}`
const jetFrag=common+`
uniform sampler2D sprite;uniform vec4 jet;uniform vec4 pose;in vec2 im;out vec4 o;
void main(){
  o=vec4(0);float c=cos(pose.w),n=sin(pose.w);
  for(int i=0;i<13;i++){
    vec2 e=(im-pose.xy*(float(i)/12.-.5))/pose.z;e=vec2(e.x*c+e.y*n,-e.x*n+e.y*c)/jet.z*.5+.5;
    if(e.x>0.&&e.x<1.&&e.y>0.&&e.y<1.)o+=texture(sprite,vec2((e.x+jet.w)*180./1320.,e.y*180./1400.));
  }
  o/=13.;
}`
return {quad,scene,sand,grainFrag,fall,travel,count,countFrag,blur,veil,fire,fireFrag,thornVert,thornFrag,petalVert,petalFrag,budVert,budFrag,jetVert,jetFrag}
})()
