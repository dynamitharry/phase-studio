// The light, the matter and the air of a world, as programs for the graphics card.
import { forceGl } from "./forces";
import { wallGl } from "./walls";
import { swellGl, SPAN } from "./water";

const head = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
`;
export const quad = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,1.,1.); }`;

/** Light from lamps and from the sky, the same for everything in the world. */
const air = `
uniform vec3 eye, above, below, lampAt[4], lampInk[4]; uniform int lamps; uniform float skyK, fog, level; uniform vec2 res;
uniform sampler2DShadow shade_; uniform mat4 shadeM; uniform float shadeOn, texel; uniform sampler2D mirror_; uniform float mirrored;
float sq(float x){ return x*x; }
float hash(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
vec3 hash3(float n){ return fract(sin(vec3(n,n+17.3,n+41.7)*vec3(.7319,.5313,.3917))*vec3(43758.5453,22578.145,19642.349)); }
float panel(vec3 d, vec3 l, vec2 size, float r){
  l=normalize(l); vec3 t=normalize(cross(vec3(0,1,.01),l)), b=cross(l,t); float f=dot(d,l); if(f<.05) return 0.;
  vec2 q=abs(vec2(dot(d,t),dot(d,b))/f); float e=.02+r*.8; vec2 k=smoothstep(size+e,max(size-e,0.),q); return k.x*k.y*(1.-r*.8);
}
uniform int scape; uniform float sway;
float speck(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(vec3(i,7)),hash(vec3(i+vec2(1,0),7)),f.x),mix(hash(vec3(i+vec2(0,1),7)),hash(vec3(i+1.,7)),f.x),f.y); }
float puffs(vec2 p){ return speck(p)*.5+speck(p*2.1+3.7)*.27+speck(p*4.3+1.3)*.15+speck(p*8.9)*.08; }
/** Real skies, in the two colours of the air. The sun is where the first lamp is, and has its colour. */
vec3 heaven(vec3 d, float r){
  vec3 s=lamps>0?normalize(lampAt[0]):vec3(.5,.3,-.8), ink=lamps>0?lampInk[0]/max(max(lampInk[0].r,max(lampInk[0].g,lampInk[0].b)),.01):vec3(1);
  float y=d.y, up_=max(y,0.), sun=max(dot(d,s),0.), wide=.03+r*.5; vec3 c;
  vec2 p=d.xz/(up_+.16); float low=smoothstep(-.34-r*.3,-.01+r*.3,y);
  if(scape==1){
    float side=.5+.5*dot(normalize(d.xz+1e-5),normalize(s.xz+1e-5));
    c=mix(below*1.1,above*.32,smoothstep(-.05,.75,y)); c+=ink*(.12+.85*side*side)*exp(-abs(y)*(5.5-2.*r))*.8; c+=ink*pow(sun,7.)*.4;
    float k=smoothstep(.46,.78,puffs(vec2(p.x*.55,p.y*1.5)+sway*.006))*smoothstep(.02,.2,y)*(1.-r*.6); c=mix(c,mix(below*.55,ink*1.5,pow(sun,2.5)*.8+.12*side),k*.75);
    c+=ink*(exp((sun-1.)/(.0005+r*.03))*10./(1.+r*34.)+pow(sun,90.)*1.1);
  } else if(scape==2){
    c=mix(above*.75+.06,above*.3,smoothstep(0.,.8,y)); float a=puffs(p*.75+sway*.012), b=puffs(p*.75+sway*.012+s.xz*.22);
    float k=smoothstep(.36,.64,a)*smoothstep(0.,.24,y)*(1.-r*.45); vec3 cloud=mix(below*.55+above*.12,ink*.95+above*.12,clamp(.55+(a-b)*4.5,0.,1.)); c=mix(c,cloud,k); c+=ink*(pow(sun,60.)*.9*(1.-k*.6)+pow(sun,6.)*.16);
  } else {
    c=mix(below*.2,above*.012+below*.05,smoothstep(-.02,.5,y))+above*.045*exp(-up_*8.);
    if(r<.3){
      vec3 q=d*95., i=floor(q), f=fract(q)-.5; float h=hash(i); vec3 o=(vec3(hash(i+3.),hash(i+5.),hash(i+9.))-.5)*.6; float tw=.7+.3*sin(sway*(1.+h*3.)+h*90.);
      c+=(1.-r/.3)*smoothstep(.972,1.,h)*exp(-dot(f-o,f-o)*46.)*mix(vec3(1,.86,.7),vec3(.75,.86,1),hash(i+1.))*3.2*tw*smoothstep(0.,.16,y);
    }
    if(scape==3){ float a=dot(d,normalize(vec3(.45,.5,.74))), m=exp(-a*a*14.); vec2 e=d.xy*3.2+d.z*1.7; c+=m*mix(above,vec3(1,.9,.85),.35)*(.05+.34*pow(puffs(e+7.),2.))*smoothstep(0.,.3,y); }
    else {
      vec3 sum=vec3(0); for(int i=0;i<4;i++){ float t=float(i), h=1.+t*.34; vec2 e=d.xz/(up_+.1)*h*.42; float w=e.y+.55*sin(e.x*1.15+sway*.09+t*1.9)+.32*(speck(e*1.3+vec2(sway*.05,t*4.))-.5)*2.; float x=(w+1.5-t*.8)*(1.-r*.5); float line=x>0.?exp(-x*x*22.):exp(x*(1.5+r)); float rays=.3+.5*speck(vec2(e.x*7.+sway*.16,t*7.))+.5*speck(vec2(e.x*21.-sway*.3,t*3.+sway*.12)); sum+=line*rays*mix(above,below*1.6,clamp(-x*.75+t*.08,0.,1.))*(1.-t*.2); }
      c+=sum*.8*smoothstep(.01,.2,y)*smoothstep(1.05,.4,y);
    }
    c+=ink*(smoothstep(.9989,.9992,sun)*(r<.02?1.6:0.)+exp((sun-1.)/(.0006+r*.02))*2.6/(1.+r*34.)+pow(sun,160.)*.12);
  }
  // Under the horizon it is the ground, far away.
  return mix(below*.3+c*.16,c,low);
}
vec3 sky(vec3 d, float r){
  float soft=mix(.05,.8,r);
  vec3 c=mix(below*1.6,above*.5,smoothstep(-.55-soft*.4,.6+soft*.3,d.y))*.34;
  c+=above*.55*exp(-abs(d.y-.03)*mix(20.,3.,r))*mix(1.,.3,r);
  // A little light comes back from below, as from a pale floor far away.
  c+=mix(above,below,.65)*.16*smoothstep(-.15,-.9,d.y);
  // Long lights in a dark studio give metal its edges.
  if(scape>0) c=heaven(d,r); else c+=mix(above,vec3(1),.35)*(panel(d,vec3(-.86,.22,.46),vec2(.13,.85),r)*1.5+panel(d,vec3(.52,.8,-.3),vec2(.75,.16),r)*1.9+panel(d,vec3(.93,.1,.35),vec2(.05,.6),r)*1.1);
  if(mirrored>.5){ vec2 u=vec2(atan(d.x,d.z)/3.14159,d.y*.8); vec3 m=vec3(0); for(int i=0;i<4;i++) m+=texture(mirror_,(1.-abs(mod(u+.5+(vec2(i&1,i>>1)-.5)*(.02+r*.25),2.)-1.))).rgb; c=mix(c,m*.25*1.6,.85); }
  c*=skyK;
  // In a real sky the first lamp is the sun, and is there already.
  for(int i=scape>0?1:0;i<lamps;i++){
    vec3 l=normalize(lampAt[i]), t=normalize(cross(l,vec3(.13,1,.07))), b=cross(t,l); float f=dot(d,l);
    if(f>.05){ vec2 q=vec2(dot(d,t),dot(d,b))/f; float e=.03+r*.9; vec2 k=smoothstep(vec2(.2,.32)+e,vec2(.2,.32)-min(e,.18),abs(q)); c+=lampInk[i]*k.x*k.y*1.6*sq(1.-r*.75); }
  }
  return c;
}
uniform int through;
/** What the first lamp shines through, seen from the lamp. */
float cutout(vec2 p){
  if(through==1){ float y=abs(fract(p.y*1.7+.2)-.5); return smoothstep(.34,.26,y)*smoothstep(3.3,3.2,abs(p.x)); }
  if(through==2){ vec2 q=abs(p-vec2(0,.25)), e=smoothstep(vec2(1.92,2.32),vec2(1.86,2.26),q), c=abs(fract((p-vec2(0,.25))/vec2(1.28,1.53)+.5)-.5)*vec2(1.28,1.53), b=smoothstep(vec2(.07),vec2(.12),abs(vec2(.64,.765)-c)); return e.x*e.y*b.x*b.y; }
  if(through==3){ vec2 q=p*1.5+vec2(sin(sway*.7+p.y*.6),cos(sway*.5+p.x*.5))*.16; return smoothstep(.42,.6,speck(q)*.62+speck(q*2.3+9.)*.38); }
  return 1.;
}
float shadow(vec3 p, vec3 n){
  if(shadeOn<.5) return 1.;
  vec4 q=shadeM*vec4(p+n*.02,1); float cut=cutout(q.xy*5.5); vec3 s=q.xyz*.5+.5; if(cut<.01) return 0.; if(any(lessThan(s,vec3(0)))||any(greaterThan(s,vec3(1)))) return cut;
  s.z-=.0012; float sum=0., t=hash(vec3(HERE,1.))*6.28;
  for(int i=0;i<6;i++){ float a=t+float(i)*2.4, r=sqrt(float(i)+.5)*texel*1.1; sum+=texture(shade_,vec3(s.xy+vec2(cos(a),sin(a))*r,s.z)); }
  return sum/6.*cut;
}
float gloss(float nh, float r){ float a=max(r*r,.0016), k=nh*nh*(a*a-1.)+1.; return a*a/(3.14159*k*k); }
vec3 lit(vec3 p, vec3 n, vec3 v, vec3 base, float r, float metal, float dark){
  float nv=max(dot(n,v),0.); vec3 F0=mix(vec3(.045),base,metal), F=F0+(max(vec3(1.-r),F0)-F0)*pow(1.-nv,5.);
  float under=.55+.45*n.y;
  if(level>-90.) under*=mix(.45,1.,smoothstep(0.,.9,p.y-level));
  vec3 c=sky(reflect(-v,n),r)*F*mix(.35+.65*dark,1.,.35)*mix(1.,under,.4);
  c+=base*(1.-metal)*mix(below,above,.5+.5*n.y)*skyK*.55*under;
  for(int i=0;i<lamps;i++){
    vec3 d=lampAt[i]-p; float q=dot(d,d); vec3 l=d/sqrt(q), h=normalize(l+v); float nl=max(dot(n,l),0.), s=i==0?dark:1.;
    vec3 k=lampInk[i]*nl*s*8./(6.+q*.3);
    c+=k*(base*(1.-metal)*.32+F0*min(gloss(max(dot(n,h),0.),max(r,.08))*.25,12.));
  }
  return c;
}
/** Fog takes the colour of the air, or lets what is behind come through. */
uniform float solid;
vec4 misted(vec3 c, float a, vec3 p){ float f=1.-exp(-sq(fog*length(p-eye)*.22)); return solid>.5?vec4(mix(c,mix(below,above,.4)*.42*skyK*a,f),a):vec4(c,a)*(1.-f); }
`;

// ------------------------------------------------------------------ surfaces
/** Hills and valleys: how high the surface is at a place on the shape. The same sum moves the corners and turns the light. */
const reliefGl = `
uniform int relief; uniform float deep, fine, flow, soft, mid;
float rnd(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float vnoise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(rnd(i),rnd(i+vec3(1,0,0)),f.x),mix(rnd(i+vec3(0,1,0)),rnd(i+vec3(1,1,0)),f.x),f.y),mix(mix(rnd(i+vec3(0,0,1)),rnd(i+vec3(1,0,1)),f.x),mix(rnd(i+vec3(0,1,1)),rnd(i+1.),f.x),f.y),f.z); }
float nearest(vec3 p){ vec3 i=floor(p-.5); float d=1.; for(int k=0;k<8;k++){ vec3 c=i+vec3(k&1,(k>>1)&1,k>>2), q=c+.5+(vec3(rnd(c),rnd(c+7.),rnd(c+13.))-.5)*.6-p; d=min(d,dot(q,q)); } return d; }
/** The same places as round drops that melt together, without an edge between them. */
float melted(vec3 p){ vec3 i=floor(p); float s=0.; for(int k=0;k<27;k++){ vec3 c=i+vec3(k%3,(k/3)%3,k/9)-1., q=c+.5+(vec3(rnd(c),rnd(c+7.),rnd(c+13.))-.5)*.6-p; float w=max(0.,1.-dot(q,q)/1.44); s+=w*w*w; } return .5+.5*tanh((s-1.1)*1.7); }
float height(vec3 o, vec2 u){
  vec3 p=o*fine*4.; float t=flow*1.6;
  if(relief==1) return .5+.25*(sin(p.x*1.3+t+sin(p.z*1.1+t*.6))+sin(p.y*1.7-t*.8+cos(p.x*.9)));
  if(relief==2) return .5+.5*sin((p.y+p.x*.12)*4.5+t*2.);
  if(relief==3){ vec3 q=p*1.5+vec3(0,t*.4,0); return mix(soft<1.?smoothstep(0.,.75,sqrt(nearest(q))):0.,soft>0.?1.-melted(q):0.,soft); }
  if(relief==4){ vec3 q=p*1.25+vec3(0,t*.4,0); return mix(soft<1.?1.-smoothstep(.0,.5,nearest(q)):0.,soft>0.?melted(q):0.,soft); }
  if(relief==5) return mix(vnoise(p*1.4+t*.3)*.6+vnoise(p*3.1-t*.2)*.28+vnoise(p*6.7)*.12,vnoise(p*1.4+t*.3),soft);
  // Large and slow, and without one edge: waves that bend each other.
  if(relief==8){ vec3 q=p*.86+1.7; q+=.55*sin(q.yzx*1.2+vec3(t,t*.7,-t*.5)); return .5+.5*tanh(.85*dot(sin(q),cos(q.zxy))); }
  if(relief==9){ vec3 q=p*.42; q+=.8*sin(q.yzx*1.3+vec3(t*.6,1.+t*.4,2.)); q+=.4*sin(q.zxy*1.9+vec3(3.,-t*.5,1.)); float a=.5+.5*sin(q.x*2.4+q.y*1.5+q.z*.8); return a*a*(3.-2.*a); }
  if(relief==10){ vec3 q=vec3(p.x,p.y*.32+t*.5,p.z)*.62; q.xz+=.22*sin(q.y*2.+q.zx*1.4); return smoothstep(.08,.92,vnoise(q+4.)); }
  if(relief==6){ vec2 w=u*fine*vec2(28,14), c=floor(w), f=fract(w)-.5; float over=mod(c.x+c.y,2.); vec2 k=cos(f*3.14159); return over>.5?k.x*(.55+.45*k.y):k.y*(.55+.45*k.x); }
  return .5;
}`;
export const bodyVertex = `${head}${reliefGl}
layout(location=0) in vec3 at; layout(location=1) in vec3 way; layout(location=2) in vec2 uv; layout(location=3) in vec3 tint; layout(location=4) in mat4 put;
uniform mat4 both; uniform float lift; uniform vec3 colour, tone; uniform int net; uniform float round, ball; uniform sampler2D tall_; out vec3 P,Q,N,B,T,O; out vec2 U; flat out float I;
void main(){
  // How much of the second colour a copy has travels in a corner of its matrix that is otherwise nothing.
  float second=put[0].w; vec3 a=round>0.?(at-way*.06)/.94*(1.-round)+way*round:at; vec4 p=vec4((put*vec4(a,1)).xyz,1); mat3 m=mat3(put); vec3 big=vec3(length(m[0]),length(m[1]),length(m[2]));
  // Directions follow a stretched shape the other way round.
  N=m*(way/max(vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])),1e-8));
  // A shape that changes keeps its pattern where it was laid.
  O=net==1?vec3(uv*2.,0):a*big; U=uv;
  // An elastic ball is a ball all the way round, so its pattern has no seam and no poles.
  if(net==2){ float x=(uv.x-.5)*6.283185, y=(uv.y-.5)*3.141593; O=vec3(sin(x)*cos(y),sin(y),cos(x)*cos(y))*ball; }
  Q=p.xyz;
  if(lift>0.){ float h=relief==7?dot(textureLod(tall_,1.-abs(mod(uv,2.)-1.),0.).rgb,vec3(.3,.5,.2)):height(O,uv); p.xyz+=normalize(N)*(min(h,1.5)-mid)*lift; }
  P=p.xyz; T=second>0.?mix(tint,tint*tone/max(colour,vec3(1e-3)),second):tint; B=vec3(gl_VertexID%3==0,gl_VertexID%3==1,gl_VertexID%3==2); I=float(gl_InstanceID); gl_Position=both*p;
}`;
/** Pipes and cells: two ends, how thick each is, which way it runs there, and how new it is. */
export const pipeVertex = `${head}
layout(location=0) in vec3 at; layout(location=1) in vec3 way; layout(location=2) in vec2 uv; layout(location=4) in mat4 put;
uniform mat4 both; uniform vec3 inkA, inkB; uniform float spark; uniform int cells; out vec3 P,Q,N,B,T,O; out vec2 U; flat out float I;
void main(){
  float t=at.z, w=put[3].w, hue=floor(w*.5), pinch=cells==1?w-hue*2.:0.; vec3 a=put[0].xyz, b=put[1].xyz, d=normalize(mix(put[2].xyz,put[3].xyz,t)+1e-6);
  vec3 s=normalize(cross(d,abs(d.y)<.93?vec3(0,1,0):vec3(1,0,0))), q=cross(d,s), e=s*at.x+q*at.y;
  float r=mix(put[0].w,put[1].w,t), k=way.x==0.?1.-pinch*4.*t*(1.-t):1.;
  P=mix(a,b,t)+e*way.y*r*k+d*way.x*r;
  float slope=way.x==0.?pinch*4.*(1.-2.*t)*r/max(length(b-a),r*.4):0.;
  N=normalize(e*way.y+d*(way.x+slope)); U=vec2(uv.x*2.,t); B=vec3(1); O=P; Q=P;
  T=cells==1?mix(inkA,inkB,hue/98.)*(1.+put[2].w*spark*1.6):mix(inkA,inkB,put[2].w)*(1.+put[2].w*put[2].w*spark*2.);
  I=float(gl_InstanceID); gl_Position=both*vec4(P,1);
}`;
// ------------------------------------------------------------------ a pattern that lives
/** Two substances. One feeds on the other, and dies. All kinds of skin come of it. */
export const patternStep = `${head} uniform sampler2D was_; uniform vec2 feed; uniform vec3 seed_; uniform float fresh; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+seed_.z)*43758.5453); }
vec2 at(ivec2 c){ ivec2 s=textureSize(was_,0); return texelFetch(was_,(c+s)%s,0).xy; }
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy);
  if(fresh>.5){ vec2 g=floor(gl_FragCoord.xy/10.); float k=step(.93,h(g)); o=vec4(1.-k*.5,k*.3,0,1); return; }
  vec2 v=at(c), l=-v+.2*(at(c+ivec2(1,0))+at(c-ivec2(1,0))+at(c+ivec2(0,1))+at(c-ivec2(0,1)))+.05*(at(c+1)+at(c-1)+at(c+ivec2(1,-1))+at(c+ivec2(-1,1)));
  float r=v.x*v.y*v.y; v+=vec2(l.x-r+feed.x*(1.-v.x),.5*l.y+r-(feed.x+feed.y)*v.y);
  if(seed_.x>=0.){ vec2 d=abs(gl_FragCoord.xy/vec2(textureSize(was_,0))-seed_.xy); d=min(d,1.-d); if(length(d)<.035) v=vec2(.5,.35); }
  o=vec4(clamp(v,0.,1.),0,1);
}`;
export const patternPaint = `${head} uniform sampler2D was_; uniform vec3 inkA, inkB; out vec4 o;
void main(){ vec2 v=texture(was_,gl_FragCoord.xy/vec2(textureSize(was_,0))).xy; float k=smoothstep(.12,.32,v.y); o=vec4(mix(inkA,inkB,k),k); }`;
export const bodyShade = `${head}
in vec3 P,N,B,T; in vec2 U; flat in float I; uniform int kind; out vec4 o;
void main(){ if(kind==4&&min(B.x,min(B.y,B.z))>.06) discard; o=vec4(1); }`;
export const bodyPaint = `${head}#define HERE gl_FragCoord.xy
${air}${reliefGl}
uniform float clear, oil, holo, brush, wax, fuzz, rim, bump, lift, bend; uniform vec3 rimc;
vec3 rainbow(float x){ return .5+.5*cos(6.28318*(x+vec3(0,.33,.67))); }
in vec3 O; in vec3 P,Q,N,B,T; in vec2 U; flat in float I; out vec4 o;
uniform int kind; uniform vec3 colour; uniform float rough, glow, skinned, clip, top; uniform sampler2D skin_, behind_; uniform vec3 right, up;
void main(){
  if(P.y<clip||P.y>top) discard;
  vec3 v=normalize(eye-P), n=normalize(N); if(dot(n,v)<0.) n=-n;
  vec4 s=skinned>.5?texture(skin_,1.-abs(mod(U,2.)-1.)):vec4(0);
  if(relief>0||brush>0.){
    // The light follows every hill, also those that are too small to move the shape itself.
    // It is counted from the smooth shape and not from the pieces it is painted with, or their edges would show.
    vec3 dx=dFdx(Q), dy=dFdy(Q), kx=dFdx(n), ky=dFdy(n), ox=dFdx(O), oy=dFdy(O); vec2 ux=dFdx(U), uy=dFdy(U), e=vec2(0); float h=.5;
    if(relief==7){ vec3 k=vec3(.3,.5,.2); h=dot(s.rgb,k); e=vec2(dot(texture(skin_,1.-abs(mod(U+ux,2.)-1.)).rgb,k),dot(texture(skin_,1.-abs(mod(U+uy,2.)-1.)).rgb,k))-h; e=clamp(e,-.5,.5)*bump; }
    else if(relief>0){
      // A short step in each direction: on a steep side the next point of the picture is far away on the shape.
      vec2 k=min(vec2(1),.03/max(fine,1.)/max(vec2(length(ox),length(oy)),1e-6)); h=height(O,U); e=(vec2(height(O+ox*k.x,U+ux*k.x),height(O+oy*k.y,U+uy*k.y))-h)/k*bump;
    }
    if(brush>0.){ float w=fwidth(U.y)*420., k=brush*.0016*smoothstep(1.4,.3,w); vec2 q=vec2(U.x*5.,U.y*420.); float g=vnoise(vec3(q,1)); e+=(vec2(vnoise(vec3(q+ux*vec2(5,420),1)),vnoise(vec3(q+uy*vec2(5,420),1)))-g)*k; }
    // Where the surface has risen it is also wider, so the same hill is less steep there.
    float up=(min(h,1.5)-mid)*lift; dx-=n*dot(n,dx); dy-=n*dot(n,dy); kx-=n*dot(n,kx); ky-=n*dot(n,ky);
    // A ball bends as much everywhere, which is known better than it can be measured.
    dx+=(bend>0.?dx*bend:kx)*up; dy+=(bend>0.?dy*bend:ky)*up;
    vec3 a=cross(dy,n), b=cross(n,dx); float det=dot(dx,a); vec3 m=abs(det)*n-sign(det)*(e.x*a+e.y*b); if(dot(m,m)>0.) n=normalize(m); if(dot(n,v)<0.) n=normalize(n-v*dot(n,v)*1.02);
  }
  vec3 base=colour*T; float nv=max(dot(n,v),0.);
  if(oil>0.){ float thick=1.5+.5*sin(O.x*2.3+sin(O.y*2.9+sway*.5)*1.3)+.35*n.y; vec3 film=.5+.5*cos(6.28318*thick*sqrt(1.-(1.-nv*nv)*.52)*vec3(1.,1.24,1.55)); base=mix(base,film*film*1.25+.04,oil*.9); } float dark=shadow(P+n*lift*.08,n), a=1.; vec3 c;
  if(kind==4){ vec3 e=B/max(fwidth(B),vec3(1e-6)); float w=1.-smoothstep(.6,1.7,min(e.x,min(e.y,e.z))); if(w<.03) discard; c=(base+s.rgb)*(1.2+glow)*w; a=w; }
  else if(kind==3){ c=(skinned>.5?s.rgb*mix(vec3(1),base,.3):base)*(1.+glow)*(.75+.5*pow(max(dot(n,v),0.),2.)); }
  else if(kind==2){
    float f=.04+.96*pow(1.-max(dot(n,v),0.),4.); vec2 k=vec2(dot(n,right),dot(n,up)); vec4 b=vec4(0);
    for(int i=0;i<5;i++){ vec2 q=(vec2(hash(vec3(gl_FragCoord.xy,float(i))),hash(vec3(gl_FragCoord.yx,float(i)+9.)))-.5)*rough*.16; b+=texture(behind_,gl_FragCoord.xy/res-k*(.05+.13*(1.-f))+q); }
    b*=.2; vec3 r=refract(-v,n,.72); vec3 far=b.rgb+sky(r,max(rough,.12))*(1.-b.a)*.55;
    vec3 thick=mix(vec3(1),base,.2+.6*pow(1.-max(dot(n,v),0.),1.5));
    c=far*thick*(1.-f)+sky(reflect(-v,n),rough)*f*1.4+base*.05*(1.+dot(n,vec3(0,1,0)));
    c+=lit(P,n,v,vec3(0),rough,0.,dark)*.5+s.rgb*.8+base*glow*(.15+f); a=1.;
  } else {
    if(skinned>.5) base=mix(base,s.rgb,kind==0?.6:.88);
    c=lit(P,n,v,base,rough,kind==0?1.:0.,dark)+base*glow*(1.-skinned); if(skinned>.5) c+=s.rgb*(.25+glow);
  }
  if(wax+fuzz+holo+rim>0.&&kind!=4){
    if(wax>0.) for(int i=0;i<lamps;i++){ vec3 d=lampAt[i]-P; float q=dot(d,d); vec3 l=d/sqrt(q); float through_=pow(max(dot(v,-normalize(l+n*.35)),0.),2.5)*1.3+max(0.,dot(n,l)*.5+.5)*.2; c+=wax*lampInk[i]*8./(6.+q*.3)*through_*base*mix(vec3(1),vec3(1.25,.62,.42),.6)*(i==0?.45+.55*dark:1.); }
    if(fuzz>0.) c+=fuzz*pow(1.-nv,2.4)*(base*1.6+.05)*(mix(below,above,.5+.5*n.y)*skyK+.25+dark*.35);
    if(holo>0.){ vec3 r=reflect(-v,n); float x=dot(r,vec3(.7,1.1,.4))*1.35+dot(O,vec3(.35,.5,.2)); c+=holo*rainbow(x)*(.1+.9*pow(1.-nv,1.3))*(.35+dot(sky(r,.35),vec3(.6)))*.9; }
    c+=rimc*rim*pow(1.-nv,2.6)*1.6;
  }
  if(clear>0.&&kind!=2&&kind!=4){ vec4 b=texture(behind_,gl_FragCoord.xy/res-vec2(dot(n,right),dot(n,up))*.02); float k=clear*(1.-.75*pow(1.-nv,3.)); c=mix(c,b.rgb,k); a=mix(1.,b.a,k); }
  o=misted(c,a,P);
  if(any(isnan(o))||any(isinf(o))) o=vec4(0); o=min(o,vec4(60,60,60,1));
}`;

// ------------------------------------------------------------------ dust
/** Every grain is one point in two textures: where it is, and how fast it goes. */
export const dustStep = `${head}${forceGl}${wallGl}
uniform sampler2D pos_, vel_, home_; uniform mat4 body; uniform float dt, hold, drag, size, spark, fresh; uniform int count;
layout(location=0) out vec4 P; layout(location=1) out vec4 V;
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy); vec4 p=texelFetch(pos_,c,0), v=texelFetch(vel_,c,0), h=texelFetch(home_,c,0);
  vec3 rest=(body*vec4(h.xyz*size,1)).xyz;
  if(fresh>.5||any(isnan(p))||any(isnan(v))||dot(p.xyz,p.xyz)>2500.){ P=vec4(rest,h.w); V=vec4(0); return; }
  float struck; vec3 a=pushAt(p.xyz,struck);
  // Grains differ in weight, so that they part from each other when they fly.
  float light=.7+.6*h.w;
  a=a*light+(rest-p.xyz)*hold*hold*60.;
  v.xyz+=a*dt; v.xyz*=exp(-dt*(drag*(.7+.6*fract(h.w*7.3))+hold*1.5));
  float q=length(v.xyz); if(q>30.) v.xyz*=30./q;
  p.xyz+=v.xyz*dt;
  for(int i=0;i<walls;i++){ vec3 n; float d=outside(i,p.xyz,n); if(d<.012){ p.xyz+=n*(.012-d); float k=dot(v.xyz,n); if(k<0.) v.xyz-=n*k*1.35; v.xyz*=.985; } }
  if(p.y<ground+.012){ p.y=ground+.012; if(v.y<0.) v.y*=-.3; v.xz*=.93; }
  v.w=max(v.w*exp(-dt*3.2),min(1.,struck*dt*.14)+v.w*exp(-dt*3.2)); v.w=min(v.w,1.1);
  P=vec4(p.xyz,h.w); V=v;
}`;
const grain = `
uniform sampler2D pos_, vel_; uniform mat4 both; uniform int wide; uniform float grain, lens, least;
void point(out vec4 p, out vec4 v, out vec3 r, out float s){
  ivec2 c=ivec2(gl_VertexID%wide,gl_VertexID/wide); p=texelFetch(pos_,c,0); v=texelFetch(vel_,c,0); r=hash3(float(gl_VertexID)*.137+p.w*91.);
  s=grain*(.45+1.5*r.x*r.x*r.x+.3*r.y);
}`;
export const dustShade = `${head}
vec3 hash3(float n){ return fract(sin(vec3(n,n+17.3,n+41.7)*vec3(.7319,.5313,.3917))*vec3(43758.5453,22578.145,19642.349)); }
${grain}
void main(){ vec4 p,v; vec3 r; float s; point(p,v,r,s); gl_Position=both*vec4(p.xyz,1); gl_PointSize=max(1.,s*lens*2.); }`;
export const dustShadePaint = `${head} out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; if(dot(q,q)>1.) discard; o=vec4(1); }`;
export const dustVertex = `${head}#define HERE vec2(gl_VertexID%977,gl_VertexID/977)
${air}${grain}
uniform vec3 colour, colour2, right, up, ahead; uniform float rough, spark, clip; uniform float flat_;
out vec3 C, H; out float A; flat out vec3 L;
void main(){
  vec4 p,v; vec3 r; float s; point(p,v,r,s); vec4 q=both*vec4(p.xyz,1); gl_Position=q; if(p.y<clip) gl_Position=vec4(2,2,2,1);
  float px=s*lens*2./(flat_>.5?1.:max(q.w,.02)); A=min(1.,px/least); A*=A; gl_PointSize=clamp(px,least,240.);
  float speed=length(v.xyz); vec3 e=normalize(eye-p.xyz), w=v.xyz*.4+(r-.5)*2.;
  // A flake turns as it flies, and flashes when it faces a light.
  float t=dot(p.xyz,vec3(3.1,4.7,3.9))*(.6+r.y); vec3 n=normalize(vec3(sin(t+r.x*6.28),cos(t*1.3+r.y*6.28),sin(t*.7+r.z*6.28))+e*.9+w*.05);
  vec3 base=mix(colour,colour2,smoothstep(.25,.95,r.z*.75+min(speed*.09,.5)));
  float dark=1.; if(shadeOn>.5){ vec4 k=shadeM*vec4(p.xyz,1); vec3 d=k.xyz*.5+.5; d.z-=.004; dark=0.; for(int i=0;i<4;i++) dark+=textureLod(shade_,vec3(d.xy+(vec2(i&1,i>>1)-.5)*texel*2.5,d.z),0.); dark=mix(.14,1.,dark*.25*cutout(k.xy*5.5)); }
  C=lit(p.xyz,n,e,base,rough,.86,dark)*mix(.4+.6*dark,1.,.2)+base*.02;
  H=mix(colour2,vec3(1.1,.95,.85),clamp(v.w*v.w-.25,0.,.8))*v.w*v.w*spark*1.5;
  vec4 m=misted(C,1.,p.xyz); C=m.rgb; A*=m.a; L=vec3(dot(normalize(lampAt[0]-p.xyz),right),dot(normalize(lampAt[0]-p.xyz),up),dot(normalize(lampAt[0]-p.xyz),-ahead));
}`;
export const dustPaint = `${head}
in vec3 C, H; in float A; flat in vec3 L; out vec4 o;
void main(){ vec2 q=gl_PointCoord*2.-1.; q.y=-q.y; float d=dot(q,q); if(d>1.) discard; vec3 n=vec3(q,sqrt(1.-d));
  float k=.45+.75*max(dot(n,L),0.)+.9*pow(max(dot(n,normalize(L+vec3(0,0,1))),0.),24.);
  float a=A*(1.-smoothstep(.55,1.,d)*.65); o=vec4((C*k+H),1)*a; if(any(isnan(o))) o=vec4(0); }`;

// ------------------------------------------------------------------ threads
/** Where every thread has been: one row for each moment, used in a ring. */
export const threadKeep = `${head} uniform sampler2D pos_, vel_; uniform int wide; layout(location=0) out vec4 o;
void main(){ int i=int(gl_FragCoord.x); ivec2 c=ivec2(i%wide,i/wide); o=vec4(texelFetch(pos_,c,0).xyz,texelFetch(vel_,c,0).w); }`;
const thread = `
uniform sampler2D past_; uniform mat4 both; uniform int rows, first; uniform float since, fine, lens, least, flat_;
vec4 been(int k){ return texelFetch(past_,ivec2(gl_InstanceID,(first-clamp(k,0,rows-1)+128)%64),0); }
void strand(out vec4 p, out vec3 way, out float a, out float x){
  int k=gl_VertexID>>1; x=float(gl_VertexID&1)*2.-1.; p=been(k); a=k==0?0.:(float(k)-1.+since)/float(rows-2);
  way=been(k-1).xyz-been(k+1).xyz; float l=length(way); way=l>1e-6?way/l:vec3(0,1,0);
}`;
export const threadShade = `${head}${thread} uniform vec3 ahead; out float K;
void main(){ vec4 p; vec3 w; float a,x; strand(p,w,a,x); vec3 s=cross(w,ahead); float l=length(s); s=l>1e-4?s/l:vec3(1,0,0); K=1.-a;
  p.xyz+=s*x*max(fine*.7,.5/lens); gl_Position=both*vec4(p.xyz,1); }`;
export const threadShadePaint = `${head} in float K; out vec4 o; void main(){ if(K<.25) discard; o=vec4(1); }`;
export const threadVertex = `${head}#define HERE vec2(gl_InstanceID%977,gl_VertexID)
${air}${thread}
uniform vec3 colour, colour2; uniform float rough, glow, spark, clip; out vec3 C; out vec2 A;
void main(){
  vec4 p; vec3 w; float a,x; strand(p,w,a,x); vec3 r=hash3(float(gl_InstanceID)*.731+3.), e=normalize(eye-p.xyz), s=cross(w,e); float l=length(s); s=l>1e-4?s/l:vec3(0);
  float wide=fine*(.45+1.1*r.x*r.x)*smoothstep(1.05,.35,a), q=(both*vec4(p.xyz,1)).w, px=2.*wide*lens/(flat_>.5?1.:max(q,.02)), k=min(1.,px/least);
  vec3 at=p.xyz+s*x*(px<least?wide*least/max(px,1e-5):wide), n=e-w*dot(e,w); n=normalize(n+w*1e-4);
  gl_Position=p.y<clip?vec4(2,2,2,1):both*vec4(at,1);
  vec3 base=mix(colour,colour2,smoothstep(.05,.95,a*.75+(r.y-.5)*.7)); float dark=1.;
  if(shadeOn>.5){ vec4 k=shadeM*vec4(p.xyz,1); vec3 d=k.xyz*.5+.5; d.z-=.006; dark=0.; for(int i=0;i<4;i++) dark+=textureLod(shade_,vec3(d.xy+(vec2(i&1,i>>1)-.5)*texel*3.,d.z),0.); dark=mix(.05,1.,dark*.25*cutout(k.xy*5.5)); }
  // Light runs along a thread as along a hair: brightest where it lies across the light.
  vec3 c=sky(reflect(-e,n),max(rough,.25))*base*.55+base*mix(below,above,.5+.5*n.y)*skyK*.18;
  for(int i=0;i<lamps;i++){ vec3 d=lampAt[i]-p.xyz; float q=dot(d,d); vec3 L=d/sqrt(q), h=normalize(L+e); float tl=dot(w,L), th=dot(w,h);
    c+=lampInk[i]*8./(6.+q*.3)*(i==0?dark:1.)*(base*sqrt(max(0.,1.-tl*tl))*.16+mix(base,vec3(1),.18)*pow(max(0.,1.-th*th),mix(140.,6.,rough))*.36*(1.-rough*.6)); }
  c*=mix(.35,1.,dark); float hot=p.w*p.w*(1.-a); c+=base*glow*(.35+1.3*(1.-a)*(1.-a))+mix(base,vec3(1.1,.95,.85),clamp(hot,0.,.8))*hot*spark*2.;
  vec4 m=misted(c,1.,p.xyz); C=m.rgb; A=vec2(k*m.a*smoothstep(1.,.55,a),x);
}`;
export const threadPaint = `${head} in vec3 C; in vec2 A; out vec4 o; void main(){ float a=A.x*(1.-A.y*A.y*.55); if(a<.004) discard; o=vec4(C,1)*a; if(any(isnan(o))) o=vec4(0); }`;

// ------------------------------------------------------------------ liquid
export const liquidPaint = `${head}#define HERE gl_FragCoord.xy
${air}
uniform mat4 back, both; uniform vec4 drop[20]; uniform int drops, kind, steps; uniform vec3 colour; uniform vec2 pixel; uniform float melt, rough, glow, oil, clip; out vec4 o;
int near_[20]; int many;
/** Distance to one skin around all drops, and which way is out. */
float skin(vec3 p, bool all, out vec3 n){
  float d[20]; float least=1e9, s=0.; int count=all?drops:many; n=vec3(0);
  for(int i=0;i<count;i++){ vec4 q=drop[all?i:near_[i]]; d[i]=length(p-q.xyz)-q.w; least=min(least,d[i]); }
  for(int i=0;i<count;i++){ float w=exp((least-d[i])/melt); if(w<.001) continue; s+=w; n+=w*normalize(p-drop[all?i:near_[i]].xyz); }
  return least-melt*log(s);
}
void main(){
  vec2 u=gl_FragCoord.xy/res*2.-1.; vec4 a=back*vec4(u,-1,1), b=back*vec4(u,1,1); vec3 from=a.xyz/a.w, d=normalize(b.xyz/b.w-from), n, g; float t=1e9, end=0.; many=0;
  for(int i=0;i<drops;i++){ vec3 e=drop[i].xyz-from; float k=dot(e,d), h=dot(e,e)-k*k, R=drop[i].w+melt*3.; if(h<R*R){ float q=sqrt(R*R-h); near_[many++]=i; t=min(t,k-q); end=max(end,k+q); } }
  if(many==0||end<0.) discard; t=max(t,0.);
  float close=1e9, at=t; bool hit=false;
  for(int i=0;i<steps;i++){ float f=skin(from+d*t,false,g), e=pixel.x+pixel.y*t; if(f<e*.25){ hit=true; at=t; break; } if(f/e<close){ close=f/e; at=t; } t+=f; if(t>end) break; }
  // What just misses covers a part of the point, which keeps the edge smooth.
  float cover=hit?1.:clamp(1.25-close,0.,1.); if(cover<.01) discard;
  vec3 p=from+d*at; if(p.y<clip) discard; skin(p,true,n); n=normalize(n+1e-6); vec3 v=-d, base=colour, c; float nv=max(dot(n,v),0.);
  if(oil>0.){ float deep=1.5+.5*sin(p.x*2.3+sin(p.y*2.9+sway*.5)*1.3)+.35*n.y; vec3 film=.5+.5*cos(6.28318*deep*sqrt(1.-(1.-nv*nv)*.52)*vec3(1.,1.24,1.55)); base=mix(base,film*film*1.25+.04,oil*.9); }
  float dark=shadow(p,n);
  if(kind==3) c=base*(1.+glow)*(.7+.6*nv*nv);
  else {
    float metal=kind==0?1.:0.; c=lit(p,n,v,base,rough,metal,dark)+base*glow;
    if(steps>50&&rough<.6){
      // Drops are seen in each other.
      vec3 r=reflect(d,n), m; float q=.04+melt*.3; bool other=false; for(int i=0;i<14;i++){ float f=skin(p+n*.01+r*q,true,m); if(f<.006){ other=true; break; } q+=f; if(q>5.) break; }
      if(other){ vec3 F=mix(vec3(.045),base,metal); F+=(max(vec3(1.-rough),F)-F)*pow(1.-nv,5.); m=normalize(m); vec3 k=sky(reflect(r,m),rough+.06)*mix(vec3(.05),base,metal)+base*.05; c=max(c-sky(r,rough)*F*.75,c*.12)+k*F; }
    }
  }
  o=misted(c,1.,p)*cover; if(any(isnan(o))||any(isinf(o))) o=vec4(0); o=min(o,vec4(60,60,60,1)); vec4 k=both*vec4(p,1); gl_FragDepth=clamp(k.z/k.w*.5+.5,0.,1.);
}`;

// ------------------------------------------------------------------ beams
/** Light of the first lamp in the haze between the eye and what it sees. Painted small, and softened afterwards. */
export const beamPaint = `${head}#define HERE gl_FragCoord.xy
${air} uniform mat4 back; uniform sampler2D depth_; uniform float beams, clip; uniform vec3 mid; out vec4 o;
void main(){
  vec2 w=gl_FragCoord.xy/res, u=w*2.-1.; vec4 a=back*vec4(u,-1,1), b=back*vec4(u,texture(depth_,w).r*2.-1.,1); vec3 from=a.xyz/a.w, d=b.xyz/b.w-from; float far=length(d), near=0.; d/=max(far,1e-5);
  // Only the part around what the camera looks at has haze in it.
  float k=dot(mid-from,d), h=dot(mid-from,mid-from)-k*k, R=9.; if(h>R*R) discard; float q=sqrt(R*R-h); near=max(0.,k-q); far=min(far,k+q); if(far<=near) discard;
  const int N=30; float s=(far-near)/float(N), t=near+s*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec3 sum=vec3(0);
  for(int i=0;i<N;i++,t+=s){
    vec3 p=from+d*t; vec4 m=shadeM*vec4(p,1); vec3 z=m.xyz*.5+.5; float cut=shadeOn>.5?cutout(m.xy*5.5):1.; if(cut<.01) continue;
    if(shadeOn>.5&&all(greaterThan(z,vec3(0)))&&all(lessThan(z,vec3(1)))) cut*=textureLod(shade_,vec3(z.xy,z.z-.002),0.);
    vec3 e=lampAt[0]-p; float g=dot(e,e), haze=.72+.28*sin(p.x*1.1+sin(p.y*1.7+sway*.21)*1.4+sway*.13)*sin(p.z*1.3-sway*.17+p.y);
    sum+=cut*haze*exp(-dot(p-mid,p-mid)*.035)*(.35+1.3*pow(max(dot(d,e)/sqrt(g),0.),5.))*8./(6.+g*.3);
  }
  o=vec4(min(sum*s*lampInk[0]*beams*beams*.16,vec3(30)),0);
}`;

// ------------------------------------------------------------------ sparks
export const sparkVertex = `${head}
layout(location=0) in vec3 at; layout(location=1) in vec3 way; layout(location=2) in vec4 r;
uniform mat4 both, put; uniform vec3 eye; uniform float age, life, force, fall, fine, seed, clip; out vec2 Q; out float K;
void main(){
  vec4 h=fract(r+seed*vec4(.7548,.5698,.4301,.8191)); float own=life*(.35+.65*h.x), t=age;
  vec3 w=normalize(mat3(put)*way+(h.yzw-.5)*1.1), p0=(put*vec4(at,1)).xyz; float s=force*(.35+.95*h.y*h.y), d=1.6;
  // Slowed by the air: where it is can be worked out for any moment.
  vec3 g=vec3(0,-fall,0), v0=w*s; float e=exp(-d*t); vec3 v=v0*e+g*(1.-e)/d, p=p0+v0*(1.-e)/d+g*(t-(1.-e)/d)/d;
  vec3 to=normalize(eye-p), side=normalize(cross(v,to)+1e-6); vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  float k=1.-t/own; K=k>0.?k*(.6+.4*h.z):0.; Q=c;
  p+=side*c.x*fine*(.5+h.w)*(.55+.45*c.y)+v*(c.y*.5-.5)*min(.05,t); gl_Position=k>0.&&p.y>clip?both*vec4(p,1):vec4(2,2,2,1);
}`;
export const sparkPaint = `${head} in vec2 Q; in float K; uniform vec3 colour; uniform float glow; out vec4 o;
void main(){ float a=(1.-Q.x*Q.x)*(.35+.65*smoothstep(-1.,1.,Q.y)); vec3 c=mix(colour,vec3(1),K*K*.6)*glow*K*K*a; o=vec4(min(c,vec3(40)),0.); }`;

// ------------------------------------------------------------------ passage
export const passagePaint = `${head}#define HERE gl_FragCoord.xy
${air}
uniform mat4 back, both; uniform vec3 colour, ink; uniform float wide, travel, twist, rough, glow, skinned, clip; uniform vec2 bend; uniform int form, steps; uniform sampler2D skin_; out vec4 o;
float S; float lampHere;
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
vec3 bent(vec3 p){ p.xy-=bend*p.z*p.z*.045/wide; p.xy*=rot(twist*p.z*.22/wide); return p; }
float box(vec3 p, vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
/** Distance, and which matter: 0 the walls, 1 a lamp. Every segment is alike, so one step forward ends where it began. */
vec2 map(vec3 w){
  vec3 p=bent(w); float z=p.z-travel*S, c=mod(z+.5*S,S)-.5*S, r=length(p.xy), a=atan(p.y,p.x); vec2 m;
  if(form==0){
    float ribs=8., k=mod(a+3.14159/ribs,6.28318/ribs)-3.14159/ribs; vec2 q=r*vec2(cos(k),sin(k));
    float d=wide-q.x; d=min(d,length(vec2(wide-q.x,abs(q.y)-wide*.36))-.05*wide);
    float ring=length(vec2(max(abs(c)-.1*S,0.),wide*.985-q.x))-.075*wide; d=min(d,ring);
    m=vec2(d,0.); float l=length(vec2(abs(c)-.5*S,wide*.96-r))-.009*wide; if(l<m.x) m=vec2(l,1.);
  } else if(form==1){
    vec2 q=vec2(r-wide,c); float d=length(max(abs(q)-vec2(.05,.09)*wide,0.))-.02*wide;
    float k=mod(a+.3927,.7854)-.3927; d=min(d,length(vec2(r*cos(k)-wide*1.1,r*sin(k)))-.025*wide);
    m=vec2(d,0.); float l=length(vec2(r-wide*.92,c))-.012*wide; if(l<m.x) m=vec2(l,1.);
  } else if(form==2){
    vec2 q=vec2(abs(p.x)-wide,c); float th=.17*wide*(1.+.03*cos(atan(q.y,q.x)*16.)); float d=(length(q)-th)*.85;
    d=min(d,box(vec3(q.x,abs(p.y)-wide*.9,q.y),vec3(.27,.06,.27)*wide)-.02*wide); d=min(d,wide*1.05-abs(p.y)+.03*wide*smoothstep(.02,.0,abs(abs(c)-.5*S)/S));
    m=vec2(d,0.); float l=length(vec2(length(vec2(abs(p.x)-wide,c))-.2*wide,abs(p.y)-wide*.82))-.012*wide; if(l<m.x) m=vec2(l,1.);
  } else {
    vec3 q=vec3(p.xy/wide*3.1,z*6.28318/S); float f=sin(q.x+sin(q.z))*cos(q.y-cos(q.z))+.5*sin(q.x*2.-q.y*1.7+q.z*2.)+.25*cos(q.y*4.3+q.z*3.);
    float d=(wide*1.08-r+f*.2*wide)*.55; m=vec2(d,0.); float l=length(vec2(length(p.xy-vec2(.0,-.62)*wide)-.1*wide,abs(c)-.5*S))-.014*wide; if(l<m.x) m=vec2(l,1.);
  }
  return m;
}
void main(){
  S=wide*1.5; vec2 u=gl_FragCoord.xy/res*2.-1.; vec4 a=back*vec4(u,-1,1), b=back*vec4(u,1,1); vec3 from=a.xyz/a.w, d=normalize(b.xyz/b.w-from);
  float t=.03; vec2 m; vec3 halo=vec3(0); float most=wide*26., hit=0.;
  for(int i=0;i<steps;i++){ vec3 p=from+d*t; m=map(p); if(m.x<.0005*t+.0003){ hit=1.; break; } if(glow>0.){ vec3 q=bent(p); } t+=m.x*.8; if(t>most) break; }
  if(t<most) hit=1.;
  if(hit<.5) discard;
  vec3 p=from+d*t; if(p.y<clip) discard; vec2 e=vec2(.0012*t+.0006,0); vec3 n=normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x)+1e-9);
  vec3 q=bent(p); float z=(q.z-travel*S)/S; vec3 c;
  vec3 lamp=ink;
  if(m.y>.5) c=lamp*glow*4.;
  else {
    vec3 base=colour; if(skinned>.5) base=mix(base,texture(skin_,1.-abs(mod(vec2(atan(q.y,q.x)/3.14159,z)+1.,2.)-1.)).rgb*1.4,.85);
    float zz=abs(mod(z+(form==1||form==2?.5:0.),1.)-.5)*S, hollow=0.; for(int i=1;i<5;i++){ float s=float(i)*.06*wide; hollow+=max(0.,s-map(p+n*s).x)/s*.5/float(i); } hollow=clamp(1.-hollow*1.1,0.,1.);
    c=lit(p,n,-d,base,rough,1.,mix(.3,1.,hollow))*mix(.2,1.,hollow)*mix(1.,.08+.55*exp(-zz/(.13*S)),min(glow,1.));
    // The lamps stand once in every segment, and light the walls around them.
    vec3 ring=reflect(d,n); float seen=exp(-zz/(.07*S))*.4+exp(-sq((zz-abs(ring.z)*.45*S)/(.03*S+.22*rough*S)))*(1.-rough)*.8;
    c+=lamp*base*glow*seen*1.5*hollow*hollow; c*=exp(-t*.05); if(skinned>.5) c+=base*.12;
  }
  // Far away it dissolves instead of ending.
  float end=smoothstep(most,most*.55,t); o=misted(c,1.,p); o=solid>.5?mix(vec4(mix(below,above,.4)*.42*skyK,1),o,end):o*end; if(any(isnan(o))) o=vec4(0);
  vec4 k=both*vec4(p,1); gl_FragDepth=clamp(k.z/k.w*.5+.5,0.,1.);
}`;

// ------------------------------------------------------------------ water
/** One net of squares: small ones where there are rings, and larger towards the horizon. */
export const waterVertex = `${head}${swellGl}
uniform mat4 both; uniform vec3 mid; uniform float size, swell, pace; uniform int squares; uniform sampler2D waves_; out vec3 P;
float far(float u){ float a=abs(u), k=max(0.,(a-.8)/.2); return sign(u)*(min(a,.8)/.8*size+k*k*(38.-size)); }
void main(){
  int q=gl_VertexID/6, c=gl_VertexID%6; ivec2 e=ivec2(q%squares,q/squares)+ivec2(c==1||c==2||c==4,c==2||c==4||c==5);
  vec2 u=vec2(e)/float(squares)*2.-1., p=vec2(far(u.x),far(u.y)); vec2 g=(p/size*.5+.5)*float(${SPAN - 1})+.5;
  float h=all(lessThan(abs(p),vec2(size)))?textureLod(waves_,g/float(${SPAN}),0.).x:0.;
  P=vec3(mid.x+p.x,0,mid.z+p.y); P.y=mid.y+h+swellAt(P.xz,pace,swell).x*smoothstep(38.,20.,length(p)); gl_Position=both*vec4(P,1);
}`;
export const waterPaint = `${head}#define HERE gl_FragCoord.xy
${air}${swellGl}
in vec3 P; out vec4 o; uniform vec3 mid, right, up, ahead, colour, colour2; uniform mat4 back; uniform vec2 near; uniform float size, swell, pace, ruffle, clear, rough, glow, shiny; uniform sampler2D waves_, depth_, under_, behind_;
float away(float z){ z=z*2.-1.; return near.y>.5?z*80.:2.*near.x*80./(80.+near.x-z*(80.-near.x)); }
vec2 water(vec2 p){ vec2 q=(p-mid.xz)/size; return max(abs(q.x),abs(q.y))<1.?texture(waves_,((q*.5+.5)*float(${SPAN - 1})+.5)/float(${SPAN})).xy:vec2(0); }
vec2 breeze(vec2 p){ vec2 e=vec2(.05,0), a=p*5.+vec2(pace*.7,pace*.3), b=p*mat2(.8,.6,-.6,.8)*11.-vec2(pace*.9,-pace*.5); return vec2(speck(a+e.xy)-speck(a-e.xy),speck(a+e.yx)-speck(a-e.yx))*5.+vec2(speck(b+e.xy)-speck(b-e.xy),speck(b+e.yx)-speck(b-e.yx))*4.; }
void main(){
  float g=2.*size/float(${SPAN - 1}), far=length(P-eye); vec2 e=vec2(g,0), here=water(P.xz); vec4 w=vec4(water(P.xz+e.xy).x,water(P.xz-e.xy).x,water(P.xz+e.yx).x,water(P.xz-e.yx).x);
  vec2 lean=vec2(w.x-w.y,w.z-w.w)/(2.*g)+swellAt(P.xz,pace,swell).yz*smoothstep(38.,20.,length(P.xz-mid.xz));
  // Far away many small ripples share one point, and become a softer light instead.
  float fine=1./(1.+far*far*.012); lean+=breeze(P.xz)*ruffle*.16*fine; float r=clamp(rough+ruffle*.1*(1.-fine),.02,1.);
  vec3 n=normalize(vec3(-lean.x,1,-lean.y)), v=normalize(eye-P); if(dot(n,v)<0.) n=normalize(n-v*dot(n,v)*1.05);
  float nv=max(dot(n,v),0.), f=.02+.98*pow(1.-nv,5.), dark=shadow(P,vec3(0,1,0)); vec2 u=gl_FragCoord.xy/res;
  // What is under the surface, a little out of place. Nothing that stands in front of it is brought along.
  float own=away(gl_FragCoord.z), deep=away(texture(depth_,u).r)-own; vec2 bend=vec2(dot(vec3(n.x,0,n.z),right),dot(vec3(n.x,0,n.z),up)-dot(vec3(n.x,0,n.z),ahead)*.3)*min(.09,deep*.06)*(3./(2.+far*.4)), q=clamp(u-bend,vec2(.002),vec2(.998));
  float z=texture(depth_,q).r; if(away(z)<own+.01){ q=u; z=texture(depth_,u).r; } deep=max(0.,away(z)-own); vec4 b=texture(behind_,q); if(z>=1.) deep=60.;
  vec4 hit=back*vec4(q*2.-1.,z*2.-1.,1); vec3 bed=hit.xyz/hit.w; vec3 ink=colour/max(max(colour.r,max(colour.g,colour.b)),.02);
  // Rings and swell gather the light on what lies below.
  if(z<1.&&deep<12.){ float under=max(0.,mid.y-bed.y), k=smoothstep(0.,.25,under); vec2 c=bed.xz; if(lamps>0) c+=(lampAt[0].xz-bed.xz)/max(.5,lampAt[0].y-bed.y)*under*.75; float lap=(water(c+e.xy).x+water(c-e.xy).x+water(c+e.yx).x+water(c-e.yx).x-4.*water(c).x)/(g*g); float s=speck(c*3.3+pace*.45)-speck(c*3.3*mat2(.8,.6,-.6,.8)-pace*.4+7.); float net=pow(1.-min(1.,abs(s)*2.4),5.); b.rgb*=1.+k*(clamp(-lap*.35*min(under,1.2),-.5,2.5)+net*.75*min(1.,swell*2.+ruffle)); }
  float thick=mix(5.,.22,sqrt(clear)); vec3 pass=exp(-deep*thick*(1.12-ink)); 
  vec3 light=mix(below,above,.75)*skyK*.5; for(int i=0;i<lamps;i++){ vec3 d=lampAt[i]-P; float qq=dot(d,d); light+=lampInk[i]*max(d.y,0.)/sqrt(qq)*(i==0?.35+.65*dark:1.)*1.6/(6.+qq*.3); }
  vec3 body=colour*light*(1.+max(0.,here.x)*3.); vec3 c=mix(body,b.rgb,pass*b.a);
  vec3 m=reflect(-v,n); m.y=abs(m.y); vec3 shine=sky(m,r);
  if(shiny>.5){ vec2 k=vec2(dot(vec3(n.x,0,n.z),right),dot(vec3(n.x,0,n.z),ahead)); vec4 t=vec4(0); float a=hash(vec3(gl_FragCoord.xy,4.))*6.28; for(int i=0;i<4;i++){ float h=a+float(i)*2.4; t+=texture(under_,clamp(u+vec2(k.x*.14,-k.y*.2)+vec2(cos(h),sin(h)*2.)*sqrt(float(i))*(.001+r*.02),vec2(.002),vec2(.998))); } t*=.25; shine=shine*(1.-t.a)+t.rgb; }
  c=c*(1.-f)+shine*f;
  for(int i=0;i<lamps;i++){ vec3 d=lampAt[i]-P; float qq=dot(d,d); vec3 l=d/sqrt(qq), h=normalize(l+v); c+=lampInk[i]*max(dot(n,l),0.)*(i==0?dark:1.)*8./(6.+qq*.3)*.04*min(gloss(max(dot(n,h),0.),max(r,.07)),60.); }
  if(glow>0.){ float s=smoothstep(.1,1.3,abs(here.y))+smoothstep(.12,.8,length(vec2(w.x-w.y,w.z-w.w))/(2.*g))*.7; float bits=speck(P.xz*34.+pace*.2)*speck(P.xz*13.-pace*.1); c+=colour2*glow*s*(.35+2.6*bits); }
  o=misted(c,1.,P)*smoothstep(36.,14.,length(P.xz-mid.xz)); if(any(isnan(o))||any(isinf(o))) o=vec4(0); o=min(o,vec4(60,60,60,1));
}`;

// ------------------------------------------------------------------ the rest
export const skyPaint = `${head}#define HERE gl_FragCoord.xy
${air} uniform mat4 back; out vec4 o;
void main(){ vec2 u=gl_FragCoord.xy/res*2.-1.; vec4 a=back*vec4(u,-1,1), b=back*vec4(u,1,1); vec3 d=normalize(b.xyz/b.w-a.xyz/a.w); vec3 c=scape>0?heaven(d,0.):mix(below,above,smoothstep(-.35,.6,d.y))*.42+above*.18*exp(-abs(d.y)*5.); c+=(hash(vec3(gl_FragCoord.xy,3.))-.5)*.004; o=vec4(max(c*skyK,0.),1); }`;
export const floorVertex = `${head} uniform mat4 both; uniform vec3 mid; uniform float level; out vec3 P;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; P=vec3(mid.x+c.x*40.,level,mid.z+c.y*40.); gl_Position=both*vec4(P,1); }`;
export const floorPaint = `${head}#define HERE gl_FragCoord.xy
${air} in vec3 P; uniform vec3 colour, mid; uniform float shiny; uniform sampler2D under_; out vec4 o;
void main(){
  vec3 n=vec3(0,1,0), v=normalize(eye-P); float dark=shadow(P,n), a=smoothstep(17.,3.,length(P.xz-mid.xz)); vec3 c;
  if(shiny>.5){
    float f=.12+.88*pow(1.-max(v.y,0.),4.); vec4 r=vec4(0); vec2 u=gl_FragCoord.xy/res; float w=.0035+.004*hash(vec3(gl_FragCoord.xy,5.));
    for(int i=0;i<6;i++){ float k=float(i)*2.4+hash(vec3(gl_FragCoord.xy,4.))*6.28; r+=texture(under_,u+vec2(cos(k),sin(k)*1.8)*w*sqrt(float(i))); } r/=6.;
    c=colour*mix(below,above,.7)*skyK*.3; for(int i=0;i<lamps;i++){ vec3 d=lampAt[i]-P; float q=dot(d,d); c+=colour*lampInk[i]*max(d.y,0.)/sqrt(q)*(i==0?dark:1.)*5./(6.+q*.8); }
    c+=(r.rgb+(mix(below,above,.45)*.12+above*.25*exp(-v.y*7.))*skyK*(1.-r.a))*f;
  } else c=lit(P,n,v,colour,.85,0.,dark);
  o=misted(c,1.,P)*a;
}`;
/** How much of the sky every place can see, from nothing but how far away everything is. */
export const contactPaint = `${head} uniform sampler2D depth_; uniform mat4 back; uniform vec2 res, near; uniform float lens; uniform vec3 eye; out vec4 o;
vec3 at(vec2 u){ vec4 p=back*vec4(u*2.-1.,texture(depth_,u).r*2.-1.,1); return p.xyz/p.w; }
void main(){
  vec2 u=gl_FragCoord.xy/res, e=1./vec2(textureSize(depth_,0)); if(texture(depth_,u).r>=1.){ o=vec4(1); return; }
  vec3 p=at(u), a=at(u+vec2(e.x,0))-p, b=p-at(u-vec2(e.x,0)), c=at(u+vec2(0,e.y))-p, d=p-at(u-vec2(0,e.y)); vec3 n=normalize(cross(dot(a,a)<dot(b,b)?a:b,dot(c,c)<dot(d,d)?c:d)); float away=length(p-eye); if(dot(n,eye-p)<0.) n=-n;
  float turn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.28318, sum=0., wide=.42, reach=clamp(wide*lens/(near.y>.5?1.:away),.008,.16);
  for(int i=0;i<14;i++){ float k=(float(i)+.5)/14., t=turn+float(i)*2.39996; vec2 q=u+vec2(cos(t)*res.y/res.x,sin(t))*reach*k; if(any(lessThan(q,vec2(0)))||any(greaterThan(q,vec2(1)))) continue; vec3 w=at(q)-p; float l=length(w)+1e-4; sum+=max(0.,dot(w,n)/l-.09-.004*away)*smoothstep(wide,wide*.25,l); }
  o=vec4(clamp(1.-sum/14.*3.4,0.,1.));
}`;
export const finish = `${head} uniform sampler2D src, depth, beams_, contact_; uniform float beamed, contact; uniform vec2 res, near; uniform float blur, focus; out vec4 o;
float away(vec2 u){ float z=texture(depth,u).r*2.-1.; return near.y>.5?focus:2.*near.x*80./(80.+near.x-z*(80.-near.x)); }
float ring(float d){ return clamp(abs(1./focus-1./d)*focus*blur*1.4,0.,1.)*.022; }
void main(){
  vec2 u=gl_FragCoord.xy/res; vec4 c=texture(src,u);
  if(blur>0.){
    float own=away(u), r=ring(own), asp=res.x/res.y, sum=1.; float t=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)*6.28;
    for(int i=1;i<32;i++){ float k=sqrt(float(i)/32.)*.022, a=t+float(i)*2.39996; vec2 q=u+vec2(cos(a)/asp,sin(a))*k; float d=away(q), w=ring(d); w=smoothstep(k-.002,k+.002,d>own?min(w,r+.001):w); c+=texture(src,q)*w; sum+=w; }
    c/=sum;
  }
  if(contact>0.){ vec2 e=1./vec2(textureSize(contact_,0)); float k=0.; for(int i=0;i<16;i++) k+=texture(contact_,u+(vec2(i&3,i>>2)-1.5)*e).r; k=mix(1.,k*.0625,contact); c.rgb*=mix(k,1.,smoothstep(.8,3.,max(c.r,max(c.g,c.b)))); }
  if(beamed>.5){ vec2 e=1./vec2(textureSize(beams_,0)); vec3 l=vec3(0); for(int i=0;i<16;i++) l+=texture(beams_,u+(vec2(i&3,i>>2)-1.5)*e).rgb; c.rgb+=l*.0625; }
  o=clamp(c,vec4(0),vec4(60,60,60,1)); if(any(isnan(o))) o=vec4(0);
}`;
