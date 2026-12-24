import { NODES, ZOOM } from "./wyrm";
// The weather around the dragon, and how its light falls on scales and hair.
const f = (n: number) => n.toFixed(4);

/** Fills one layer of the noise block. Every edge meets its opposite. */
export const mistMaker = `
uniform float slice; out vec4 o;
float cell(vec3 i,float n){ return hash(mod(i,n)+n*1.7); }
float soft(vec3 p,float n){ p*=n; vec3 i=floor(p),q=p-i; q=q*q*q*(q*(q*6.-15.)+10.); vec2 e=vec2(0,1); return mix(mix(mix(cell(i,n),cell(i+e.yxx,n),q.x),mix(cell(i+e.xyx,n),cell(i+e.yyx,n),q.x),q.y),mix(mix(cell(i+e.xxy,n),cell(i+e.yxy,n),q.x),mix(cell(i+e.xyy,n),cell(i+e.yyy,n),q.x),q.y),q.z); }
float puff(vec3 p,float n){ p*=n; vec3 i=floor(p),q=p-i; float d=9.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ vec3 g=vec3(x,y,z),c=mod(i+g,n)+n*3.1; vec3 r=g+vec3(hash(c),hash(c+9.),hash(c+23.))-q; d=min(d,dot(r,r)); } return 1.-min(sqrt(d),1.); }
void main(){ vec3 p=vec3(gl_FragCoord.xy/96.,slice); float a=puff(p,4.)*.6+puff(p,8.)*.28+puff(p,16.)*.12,b=soft(p,4.)*.5+soft(p,8.)*.28+soft(p,16.)*.15+soft(p,32.)*.07; o=vec4(clamp(b*.55+a*.55,0.,1.),puff(p,6.)*.6+puff(p,14.)*.4,soft(p,3.)*.7+soft(p,7.)*.3,1.); }`;

/** Shared by the clouds and everything seen through them. */
export const weather = `
uniform sampler3D mist;
const vec3 lampX=vec3(.7682,0.,-.6402),lampY=vec3(-.5442,.5268,-.6530),lampZ=vec3(.3372,.8500,.4047),moon=vec3(.2917,.2431,-.9251);
float murk(vec3 p){
  vec3 q=p+vec3(way.x,0,0); float low=smoothstep(-1.4,-4.4,p.y),high=smoothstep(3.,7.,p.y),big=textureLod(mist,vec3(q.x*.021,.37,q.z*.021),0.).b; float n=textureLod(mist,q*.057+vec3(0,T*.0016,0),0.).r;
  float path=exp(-(p.y*p.y*.12+p.z*p.z*.05)); float need=mix(.66,.33,low)-(big-.5)*.75*(1.-high)+.16*path+.14*high; float d=n-need; if(d<-.12) return 0.; d-=(1.-textureLod(mist,q*.19,0.).g)*.17-.06; return clamp(d*3.2,0.,1.); }
vec3 sparks_(vec3 p){ vec3 s=vec3(0); for(int i=0;i<3;i++){ vec3 d=flash[i].xyz-p; s+=vec3(.62,.72,1.)*flash[i].w*3.4/(1.+dot(d,d)*.34); } return s; }
vec4 veil(vec3 a,vec3 b){ vec3 l=b-a; float T_=1.,len=length(l); vec3 c=vec3(0); for(int i=0;i<7;i++){ float k=(float(i)+.5)/7.; vec3 p=a+l*k; float d=murk(p)*smoothstep(1.,3.5,k*len),o=exp(-d*len/7.*.75); c+=T_*(1.-o)*(C*.014+B*.0012+sparks_(p)*.045); T_*=o; } return vec4(c,T_); }
`;
const night = `
vec3 dome(vec3 d){
  float m=dot(d,moon),h=max(d.y+.12,0.); vec3 c=mix(C*.022,C*.004,smoothstep(0.,.6,h)); c+=(C*.07+B*.006)*pow(max(m,0.),9.)*.5+B*.03*pow(max(m,0.),90.);
  return c; }
`;

/** Clouds by moonlight, lit from inside by the storm. */
export const sky = `
uniform vec4 flash[3],bolt[16],way,mood,bones[18],spine[${NODES}]; uniform vec3 cam[4]; uniform vec2 shift; out vec4 o;
${weather}${night}
float grain(float k){ return fract(52.9829189*fract(dot(gl_FragCoord.xy+k*17.,vec2(.06711056,.00583715)))+floor(mod(time,600.)*60.)*.61803399+k*.37); }
void main(){
  vec2 q=(gl_FragCoord.xy*2.-res)/min(res.x,res.y); vec3 d=normalize(cam[1]*q.x+cam[2]*q.y+cam[3]*${f(ZOOM)}),e=cam[0]; vec3 back=dome(d);
  // The moon, far too large.
  float m=dot(d,moon),R=.985,disc=smoothstep(R,R+.0012,m); vec3 mx=normalize(cross(moon,vec3(0,1,0))),my=cross(mx,moon); vec2 mp=vec2(dot(d,mx),dot(d,my))/sqrt(1.-R*R); float sea=fbm(vec3(mp*1.7+3.,2.)),pit=noise(vec3(mp*7.,4.)); back=mix(back+stars(vec2(atan(d.z,d.x),d.y)*3.,9.)*B*.7,B*(.62+.5*smoothstep(.35,.62,sea)+.12*pit)*(.72+.28*sqrt(max(1.-dot(mp,mp),0.)))*.36,disc);
  // Lightning, five branches down from the main stroke.
  if(bolt[0].w>.004){ float s=0.; for(int i=0;i<15;i++){ if(i==10) continue; vec4 a=bolt[i],b=bolt[i+1]; vec2 l=b.xy-a.xy,g=q-a.xy; float t=clamp(dot(g,l)/dot(l,l),0.,1.); vec2 r=g-l*t; r+=.012*(vec2(noise(vec3(q*24.,1.)),noise(vec3(q*24.,5.)))-.5); float D=length(r); s+=a.z*(.0016/(D*D+.00006)*.06+.006/(D+.03)); } back+=vec3(.75,.82,1.)*s*bolt[0].w*1.3; }
  vec3 pearl=vec3(bones[15].w,bones[16].w,bones[17].w),heart=spine[${Math.floor(NODES * 0.3)}].xyz; float t=.8+.5*grain(1.),T_=1.; vec3 c=vec3(0); float fwd=pow(max(m,0.),6.);
  for(int i=0;i<46;i++){ float dt=.17+t*.052; vec3 p=e+d*t; if(p.y>9.&&d.y>0.) break; float n=murk(p)*smoothstep(.8,3.5,t);
    if(n>.004){ float s1=murk(p+moon*.7),s2=murk(p+moon*1.9+vec3(0,.4,0)),lit=exp(-(s1*1.5+s2*2.2)),pow_=1.-exp(-n*3.); vec3 l=B*vec3(.62,.82,1.1)*lit*lit*(.007+.3*fwd)+C*(.002+.011*smoothstep(-4.,3.,p.y))+sparks_(p)*(.03+.16*pow_); vec3 g=pearl-p; l+=A*mood.z*.13/(1.+dot(g,g)*1.4); g=heart-p; l+=A*mood.w*.02/(1.+dot(g,g)*.5);
      float a=1.-exp(-n*dt*1.5); float far=exp(-t*.018); c+=T_*a*mix(dome(d)*.8,l,far); T_*=1.-a; if(T_<.015) break; }
    t+=dt; }
  o=vec4(c+back*T_,1.); }`;

/** Scales, horn, hair and pearl. */
export const hide = `
uniform sampler2D dark; uniform vec3 cam[4]; uniform vec4 flash[3],way,mood,bones[18];
in vec3 P,N,Along; in vec4 Q,Fog; flat in vec4 K; out vec4 light;
${weather}${night}
float grain(float k){ return fract(52.9829189*fract(dot(gl_FragCoord.xy+k*17.,vec2(.06711056,.00583715)))+floor(mod(time,600.)*60.)*.61803399+k*.37); }
float reach(vec3 p){ vec3 q=vec3(dot(p,lampX),dot(p,lampY),dot(p,lampZ)); vec2 u=q.xy/15.+.5; float z=.5-q.z/24.,s=0.; mat2 m=rot(grain(2.)*TAU); for(int i=0;i<8;i++){ float a=float(i)*2.3999632,r=sqrt((float(i)+.5)/8.)*.0035; s+=step(z-.0022,texture(dark,u+m*vec2(cos(a),sin(a))*r).r); } return s/8.; }
vec3 around(vec3 d,float r){ vec3 c=dome(d)*2.; c+=B*.3*smoothstep(.93-.5*r,1.,dot(d,moon))/(1.+3.*r); c=mix(C*.1+B*.015,c,smoothstep(-.35-r*.3,.12+r*.3,d.y)); return c+B*.4*smoothstep(.6-.4*r,.95,dot(d,lampZ))/(1.+2.*r); }
void main(){
  vec3 v=normalize(cam[0]-P),n=normalize(N); int m=int(K.x+.5); if(dot(n,v)<0.) n=-n; float z=dot(P-cam[0],cam[3]),rough=.3,ao=1.,hair_=0.; vec3 base=vec3(.02),tint=vec3(.05),lit=vec3(0),gold=vec3(1.,.68,.26),jade=vec3(.0015,.026,.022);
  if(m==0||m==1){
    float x=abs(Q.z),y=Q.y,edge=max(smoothstep(.86,.97,x),smoothstep(.88,.97,y))*smoothstep(.12,.35,y),lines=.5+.5*sin(Q.z*34.+K.y*20.),rootd=smoothstep(.28,.6,y);
    base=mix(jade*.35,jade*mix(.7,1.5,K.y),rootd)*(1.+.25*lines); base=mix(base,vec3(.012,.03,.075),.55*smoothstep(1.4,.2,abs(Q.w))); if(m==1) base=mix(vec3(.03,.014,.005),vec3(.085,.055,.024),y); tint=vec3(.07,.085,.08); rough=.17+.08*lines; n=normalize(n+cross(n,Along)*.05*cos(Q.z*34.+K.y*20.));
    base*=1.-edge; tint=mix(tint,gold*.6,edge*(m==1?.35:.85)); rough=mix(rough,.26,edge); ao=mix(.25,1.,smoothstep(.12,.55,y));
    float g=K.z; vec3 inner=mix(A,vec3(1.,.93,.75),clamp(g*.5,0.,.6)); g=smoothstep(.12,1.,g); inner=mix(vec3(1.,.2,.015)*(.35+A),inner,g*g); lit+=inner*g*(1.9*smoothstep(.85,.15,y)+.1+1.5*edge)*(1.+.2*lines); lit+=A*K.w*K.w*.5*smoothstep(.6,.1,y);
  } else if(m==2){ float e=smoothstep(.55,1.,abs(Q.x)); base=mix(vec3(.08,.012,.006),vec3(.3,.12,.03),Q.y)*.6; tint=mix(vec3(.06),gold*.7,e*.8); rough=.34; lit+=A*(K.z*K.z*.5+K.w*K.w*.25)*(1.-Q.y); ao=.4+.6*Q.y; }
  else if(m==3){ base=vec3(.004); tint=vec3(.02); rough=.7; lit=A*(.03+Q.z*3.+K.w*1.3+mood.w*.12)*(.4+.6*noise(vec3(P*9.))); }
  else if(m==4){ float part=Q.w; int b=int(K.y+.5);
    if(part<1.5){ vec3 q=Q.xyz*(b==0?15.:13.); float a=noise(q*.35)*.8; vec2 g=b==0?vec2(q.x,atan(q.y+.1,abs(q.z)+1.)*5.):vec2(q.y,atan(q.z,q.x)*3.2); g+=a; g.x*=1.1; float row=floor(g.x); g.y+=.5*mod(row,2.); vec2 c=fract(g)-.5; float d=length(c*vec2(.85,1.)),plate_=smoothstep(.52,.36,d); float bare=b==0?smoothstep(.95,1.25,Q.x)*.8:smoothstep(-.75,-.9,Q.y)*.7; plate_=mix(plate_,.75+.25*noise(q*3.),bare);
      n=normalize(n+Along*c.x*.55*(1.-bare)+(vec3(noise(q*2.6),noise(q*2.6+7.),noise(q*2.6+13.))-.5)*.12); base=mix(jade*.25,jade*1.15,plate_); float low=b==0?smoothstep(-.02,-.22,Q.y):0.; base=mix(base,vec3(.06,.034,.013),low*.8); tint=mix(gold*.4,vec3(.055),smoothstep(.25,.7,plate_)); tint=mix(tint,vec3(.05),bare); rough=.3; ao=.45+.55*plate_;
      if(b==0){ float brow=smoothstep(.24,.34,Q.y)*smoothstep(.15,.3,Q.x)*smoothstep(1.05,.8,Q.x)*smoothstep(.12,.2,abs(Q.z)); tint=mix(tint,gold*.8,brow*.8); float throat=smoothstep(.13,.04,abs(Q.z))*smoothstep(-.03,-.1,Q.y)*step(Q.x,1.45); lit+=A*throat*mood.x*mood.x*(.06+1.5*smoothstep(.95,.25,Q.x)); float ring_=length((Q.xy/1.16-vec2(.62,.2))*vec2(1.,1.3)); lit+=A*smoothstep(.17,.07,ring_)*.12*(1.+2.*mood.x); } }
    else if(part<2.5){ float k=clamp(-Q.x*.8+.3,0.,1.); base=mix(vec3(.1,.06,.03),vec3(.42,.33,.2),k)*.55; tint=mix(vec3(.06),gold*.5,.35); rough=.36; n=normalize(n+Along*.12*sin(Q.x*70.)); }
    else if(part<4.5){ base=vec3(.5,.45,.34)*.6; tint=vec3(.06); rough=.18; }
    else if(part<5.5){ vec3 l=normalize(vec3(1.05,.12,0.)),w=normalize(N); vec2 iris=(Q.xy/1.16-vec2(.632,.198))/vec2(.075,.066); float d=length(iris),slit=smoothstep(.1,.2,abs(iris.x)*(1.+1.2*iris.y*iris.y)+.02); lit=mix(A,vec3(1.,.8,.3),.4)*slit*smoothstep(.95,.35,d)*(2.2+3.*mood.x)*(.7+.3*sin(atan(iris.y,iris.x)*24.)); base=vec3(.01); tint=vec3(.06); rough=.05; }
    else if(part<6.5){ base=vec3(.012,.01,.012); tint=vec3(.09,.075,.06); rough=.2; } else { base=vec3(.16,.012,.02); tint=vec3(.05); rough=.25; lit=A*mood.x*.12; } }
  else if(m==5){ base=vec3(.09,.05,.018); tint=gold*.35; rough=.35; lit=A*.02*mood.y; }
  else if(m==6){ float tone_=Q.z; hair_=1.; base=mix(vec3(.13,.005,.004),vec3(.3,.04,.008),tone_*tone_*tone_)*mix(.35,1.,smoothstep(0.,.5,Q.y)); tint=vec3(.22,.13,.07); rough=.4; ao=mix(.3,1.,smoothstep(0.,.45,Q.y)); lit=mix(A,vec3(1.,.3,.06),.5)*pow(Q.y,1.6)*(.008+.13*mood.y*mood.y+.16*K.z*K.z)*(.35+.65*tone_)*K.w; }
  else { float s=.5+.5*fbm(vec3(Q.xyz*3.+T*.4)); float nv=max(dot(n,v),0.); light=vec4((mix(A,vec3(1.,.93,.8),.7*nv*nv)*(.35+1.5*mood.z)*(.12+1.5*s*s*s+.5*nv*nv)+B*.3*pow(1.-nv,3.))*Fog.a+Fog.rgb,z); return; }
  float nv=max(dot(n,v),.001),nl=max(dot(n,lampZ),0.),a=max(rough*rough,.004),sh=reach(P+n*.03),fr=pow(1.-nv,5.); vec3 h=normalize(v+lampZ),r=reflect(-v,n); float nh=max(dot(n,h),0.),dd=nh*nh*(a*a-1.)+1.,D=a*a/(PI*dd*dd); vec3 F=tint+(1.-tint)*fr*(1.-rough);
  vec3 key=(B+.1)*1.15,c; if(hair_>.5){ float th=dot(Along,h),s=pow(max(1.-th*th,0.),40.); c=base*key*(.35+.65*nl)*sh+F*key*s*.5*sh; vec3 hm=normalize(v+moon); th=dot(Along,hm); c+=B*tint*pow(max(1.-th*th,0.),30.)*1.6*(.3+.7*pow(max(dot(-v,moon),0.),2.)); } else c=base*key*nl*sh+F*key*nl*sh*D*.25/max(mix(nl*nv*4.,1.,a),.12);
  c+=F*around(r,rough)*ao+base*(C*.5+B*.03)*(.55+.45*n.y)*ao; float rim=pow(1.-nv,3.)*smoothstep(-.1,.6,dot(n,moon)); c+=B*rim*(tint+.1)*1.1*ao;
  for(int i=0;i<3;i++){ vec3 l=flash[i].xyz-P; float d2=dot(l,l); l/=sqrt(d2); c+=vec3(.62,.72,1.)*flash[i].w*(base*2.+F*(.1+2.4*pow(max(dot(r,l),0.),14.)))*max(dot(n,l)*.8+.2,0.)*14./(6.+d2)*ao; }
  vec3 l=vec3(bones[15].w,bones[16].w,bones[17].w)-P; float d2=dot(l,l); l/=sqrt(d2); c+=mix(A,vec3(1.),.15)*mood.z*(base*3.+F*(.15+2.6*pow(max(dot(r,l),0.),22.)))*max(dot(n,l),0.)*2.6/(.35+d2)*ao;
  c=(c+lit)*Fog.a+Fog.rgb; light=vec4(min(c,40.),z); }`;

/** Focus falls off gently, and only close up. */
export const air = `
uniform sampler2D shot; uniform vec4 way;
float grain(float k){ return fract(52.9829189*fract(dot(gl_FragCoord.xy+k*17.,vec2(.06711056,.00583715)))+floor(mod(time,600.)*60.)*.61803399+k*.37); }
float blur(float z){ return clamp((abs(z-way.z)-.55)/z*.03*smoothstep(8.,3.,way.z),0.,.014); }
vec3 shade(vec2 p){
  vec2 u=gl_FragCoord.xy/res,s=vec2(min(res.x,res.y))/res; vec4 c=texelFetch(shot,ivec2(gl_FragCoord.xy),0); if(way.z>8.) return c.rgb; float mine=blur(c.a),turn=grain(1.)*TAU,n=1.; vec3 sum=c.rgb;
  for(int i=0;i<22;i++){ float a=turn+float(i)*2.3999632,r=sqrt((float(i)+.5)/22.)*.014; vec4 q=texture(shot,u+vec2(cos(a),sin(a))*r*s); float b=blur(q.a); if(q.a>c.a+.1) b=min(b,mine); float w=smoothstep(r-.001,r+.001,b); sum+=q.rgb*w; n+=w; }
  return sum/n; }`;

/** Embers shed by the lit scales, sparks from the pearl, and rain. */
export const embers = `
uniform vec4 spine[${NODES}],crest[${NODES}],memo[${NODES}],way,mood,bones[18]; uniform vec3 cam[4];
void shape(float i){
  vec3 g=h3(i),k=h3(i+7e4),p; aperture=0.; P=vec3(0,0,9.); K=vec3(0); S=1.; float age=fract(T*(.22+.2*k.x)+g.y);
  if(i<5200.){ int j=int(g.x*${f(NODES - 1)}); vec4 e=spine[j],m=memo[j]; float hot=max(max(m.x,m.y),max(m.z,m.w))+crest[j].w*.5; vec3 d=normalize(k-.5); p=e.xyz+d*e.w*1.1+vec3(-2.6,.5,0)*age*(.5+g.z)+d*age*.9+.35*sin(vec3(1.7,2.3,1.9)*(T+g*20.)+p.yzx)*age; K=mix(A,vec3(1.,.45,.12),age)*hot*1.1*(1.-age)*smoothstep(0.,.06,age)*step(.45,g.z); S=1.+k.y; }
  else if(i<6400.){ vec3 o=vec3(bones[15].w,bones[16].w,bones[17].w),d=normalize(k-.5); age=fract(T*(.5+.5*k.x)+g.y); p=o+d*(.24+.5*age*g.z)+vec3(-2.2,.1,0)*age*g.x; K=mix(vec3(1.,.9,.7),A,age)*mood.z*.9*(1.-age)*(1.-age); S=.9+k.y; }
  else { p=(g-.5)*vec3(16.,9.,12.); p.y=mod(p.y-T*7.*(.8+.4*k.x)+4.5,9.)-4.5; p.x=mod(p.x-way.x-T*2.+8.,16.)-8.; K=(B*.5+C)*.05; S=.8; }
  vec3 v=p-cam[0]; float z=dot(v,cam[3]); if(z<.4) return; S*=clamp(6./z,.6,2.6); K*=smoothstep(.4,1.2,z); P=vec3(vec2(dot(v,cam[1]),dot(v,cam[2]))*${f(ZOOM)}/z,0.); }`;
