import { HALF, LAMP, TAPS, ZOOM } from "./regina";
// Metal, chitin and a circuit board, seen through a macro lens.
const f = (n: number) => n.toFixed(4);

/** Copper lanes run along the board and step sideways together. */
export const tracks = `
float hop(float n){ return floor(fract(sin(mod(n,${f((HALF * 2) / 3)})*78.233+1.7)*43758.5453)*4.)*.33-.5; }
float jog(float x){ float n=floor(x/3.),a=hop(n),d=hop(n+1.)-a; return a+sign(d)*clamp(x-n*3.-1.,0.,abs(d)); }
`;

export const metal = `
${tracks}
uniform sampler2D dark; uniform vec3 cam[4],lamp[4]; uniform vec4 cores[2],runs[${TAPS}],walk;
in vec3 P,N,Along; in vec4 Q; flat in vec4 K; out vec4 light;
float grain(float k){ return fract(52.9829189*fract(dot(gl_FragCoord.xy+k*17.,vec2(.06711056,.00583715)))+floor(mod(time,600.)*60.)*.61803399+k*.37); }
float depth_(vec2 u){ float z=texture(dark,u).r*2.-1.; return 2.*.12*60./(60.12-z*59.88); }
float reach(vec3 p){
  vec3 v=p-lamp[0]; float z=dot(v,lamp[3]); vec2 u=vec2(dot(v,lamp[1]),dot(v,lamp[2]))*${f(LAMP)}/z*.5+.5; if(abs(u.x-.5)>.495||abs(u.y-.5)>.495) return 1.;
  mat2 m=rot(grain(3.)*TAU); float n=0.,sum=0.,lit=0.; for(int i=0;i<5;i++){ float a=float(i)*2.3999632,r=sqrt((float(i)+.5)/5.); float d=depth_(u+m*vec2(cos(a),sin(a))*r*.022); if(d<z-.02){ sum+=d; n+=1.; } } if(n<.5) return 1.;
  float blur=clamp((z-sum/n)*.02,.0006,.03); for(int i=0;i<9;i++){ float a=float(i)*2.3999632+.7,r=sqrt((float(i)+.5)/9.); lit+=step(z-.012-blur*r*1.6,depth_(u+m*vec2(cos(a),sin(a))*r*blur)); } return lit/9.; }
// The studio around her: a long soft light above, a cool strip behind, darkness between.
vec3 studio(vec3 d,float r){
  float b=.03+r*.55; vec3 c=mix(vec3(.004,.006,.008),C*.05,smoothstep(-.2,.9,d.y)); vec3 q=d/max(abs(d.y),.05);
  float top=smoothstep(.75+b,.75-b,abs(q.z+.55))*smoothstep(2.6+b*2.,2.6-b*2.,abs(q.x))*smoothstep(0.,.2,d.y); c+=B*top*1.5/(1.+r*1.8);
  float strip=smoothstep(.09+b*.6,.09-b*.4,abs(d.y-.24))*smoothstep(.1,.7,-d.z); c+=C*strip*1.7/(1.+r*2.);
  float edge=smoothstep(.13+b*.6,.13-b*.4,abs(d.y-.5+d.x*.2))*smoothstep(.55,.9,d.x); c+=B*edge*.8/(1.+r*2.);
  return c+A*.05*smoothstep(.1,-.8,d.y)*(.5+swell); }
float hexes(vec2 p,out vec2 cell){ p*=vec2(1.,1.1547); vec2 r=vec2(1.,1.732),h=r*.5,a=mod(p,r)-h,b=mod(p-h,r)-h; vec2 g=dot(a,a)<dot(b,b)?a:b; cell=p-g; g=abs(g); return .5-max(dot(g,normalize(r)),g.x); }
// Lines and vents engraved in each plate, given in metres so that all are the same size.
float engrave(vec2 q,vec2 size,float seed,out float rivet){
  vec2 e=min(q,size-q); float edge=min(e.x,e.y),k=fract(seed*.6180339); float w=.0035,g=smoothstep(w,0.,abs(edge-.02)); if(min(size.x,size.y)<.07) g=0.;
  if(k<.35) g=max(g,smoothstep(w,0.,abs(q.x-size.x*(.3+.4*fract(seed*.37))))*step(.02,edge)); else if(k<.55){ float v=fract(q.x/.022)-.5; g=max(g,smoothstep(.2,.32,abs(v))*step(size.y*.3,q.y)*step(q.y,size.y*.7)*step(size.x*.45,q.x)*step(.03,size.x-q.x)); }
  vec2 c=min(abs(q-.034),abs(q-size+.034)); rivet=min(size.x,size.y)<.1?0.:smoothstep(.0085,.006,length(c)); return g; }
void main(){
  vec3 v=normalize(cam[0]-P),n=normalize(N); float z=dot(P-cam[0],cam[3]); int m=int(K.x+.5); if(m!=7&&dot(n,v)<0.) n=-n; if(m==7) n=vec3(0,1,0);
  float open=K.z,seed=K.y,rough=.3,gloss=0.,ao=1.; vec3 tint=vec3(.04),base=vec3(.01),lit=vec3(0); vec2 cell;
  if(m==0||m==1||m==2){
    vec2 size=vec2(Q.w,K.w),q=Q.xy*size; float rivet=0.,g=0.; if(m!=1||K.w<9.) g=engrave(q,size,seed,rivet); float wear=noise(P*vec3(7.)+seed)*.6+.4*noise(vec3(q*90.,seed)); float rim=smoothstep(2.,1.,Q.z);
    n=normalize(n+(vec3(noise(vec3(q*55.,seed)),noise(vec3(q*55.,seed+7.)),noise(vec3(q*55.,seed+3.)))-.5)*.035);
    if(m==0){ tint=vec3(.06,.065,.075); base=vec3(.0035,.0038,.0045); rough=.2+.16*wear; gloss=1.; tint=mix(tint,vec3(.62,.44,.24),max(rim*.55*smoothstep(.35,.7,wear),rivet*.9)); }
    else if(m==1){ tint=vec3(.36,.38,.41)*(.75+.35*wear); base=vec3(0); rough=.24+.2*wear; }
    else { tint=vec3(.95,.56,.2)*(.7+.35*wear); base=vec3(0); rough=.2+.2*wear; }
    ao*=1.-.8*g; rough+=.3*g; if(Q.z<1.) ao*=mix(.25,1.,Q.z); lit+=A*g*open*1.3*step(.5,fract(seed*.731));
  } else if(m==3){ float beat_=.55+.45*noise(vec3(P.xy*9.,time*2.)); lit=mix(A,vec3(1.,.85,.6),.35)*(1.2+3.2*open+1.5*bass)*beat_; tint=vec3(.02); }
  else if(m==4){ vec2 u=vec2(Q.x*13.,Q.y*30.); float h=hexes(u,cell); float wall_=smoothstep(.0,.09,h); n=normalize(n+.5*(vec3(hash(vec3(cell,1.)),hash(vec3(cell,2.)),hash(vec3(cell,3.)))-.5)*.35); tint=vec3(.05); rough=.07; gloss=.6; base=vec3(.004); float see=pow(max(dot(n,v),0.),2.5); lit=A*(.07+.5*see*see)*wall_*(.35+.9*open+.6*mid)*(.5+hash(vec3(cell,floor(walk.y*2.)))); ao=.4+.6*wall_; }
  else if(m==5){ tint=vec3(.03); base=vec3(.006); rough=.55; }
  else if(m==6){ if(hash(vec3(gl_FragCoord.xy,floor(mod(time,60.)*60.)))>.62+.38*smoothstep(1.6,.9,Q.z)) discard; vec2 q=Q.xy*vec2(Q.w,K.w); float vein=smoothstep(.006,.0,abs(fract(q.x*7.+.35*sin(q.y*22.+seed))-.5)*.1); tint=mix(vec3(.12),vec3(.95,.6,.25),max(vein,step(Q.z,1.5)*.8)); rough=.12; gloss=1.; base=vec3(.002); lit=A*(vein*.5+.035)*(.25+gates_()*1.); }
  else if(m==8){ float top=step(.7,n.y); base=vec3(.008,.008,.009)*(.8+.4*noise(P*60.)); tint=vec3(.035); rough=.5; vec2 q=(Q.xy-.5)*vec2(Q.w,K.w); if(top>.5&&Q.w>.5){ float dot_=smoothstep(.035,.03,length(q-vec2(-Q.w*.5+.1,K.w*.5-.1))); base*=1.-.7*dot_; vec2 c=floor(q*vec2(26.,14.)),r=fract(q*vec2(26.,14.)); float ink=step(.42,hash(vec3(c+seed,2.)))*step(.2,r.x)*step(.25,r.y)*step(abs(q.x),Q.w*.3)*step(abs(q.y+.02),.075); base+=.06*ink; } }
  else if(m==9){ vec2 q=Q.xy*vec2(Q.w,K.w)*22.; vec2 c=floor(q),r=fract(q)-.5; float h=hash(vec3(c,seed)); tint=vec3(.25,.25,.27)*(.4+h); rough=.4; float b=max(abs(r.x),abs(r.y)); ao=.35+.65*smoothstep(.5,.4,b); n=normalize(n+Along*(h-.5)*.5); lit=A*step(.86,h)*smoothstep(.45,.2,b)*(.25+3.*open+2.*bass)+A*.25*smoothstep(.44,.5,b)*(.2+gates_()); }
  else if(m==10){ tint=vec3(.1,.09,.085); base=vec3(.005); rough=.22; gloss=1.; }
  else if(m==11){ float cap=step(.9,abs(n.y)); tint=cap>.5?vec3(.5):vec3(.05,.07,.09); base=cap>.5?vec3(0):vec3(.004,.008,.012); rough=cap>.5?.3:.28; if(cap<.5){ float s=step(.42,Q.y)*step(Q.y,.58); tint=mix(tint,vec3(.35),s*.8); } else { vec2 q=vec2(P.x,P.z); ao=.6+.4*smoothstep(.0,.012,min(abs(fract(Q.y*3.)-.5)*.3,.1)); } }
  else { // the board
    vec2 g=vec2(P.x+walk.x,P.z); float aa=clamp(z*.0011,.0015,.05),j=g.y-jog(g.x),lane=floor(j/.11),l=(fract(j/.11)-.5)*.11,seg=floor((g.x+hash(vec3(lane,1.,1.))*5.)/2.6),fx=fract((g.x+hash(vec3(lane,1.,1.))*5.)/2.6)*2.6; float main_=step(abs(mod(lane+.5,4.)-.5),.01);
    float on=max(main_,step(.45,hash(vec3(lane,mod(seg,97.),3.)))),track=on*smoothstep(.017+aa,.017-aa,abs(l)); float via=(1.-main_)*smoothstep(.036+aa,.036-aa,length(vec2(min(fx,2.6-fx),l))),hole=smoothstep(.016+aa,.016-aa,length(vec2(min(fx,2.6-fx),l)))*(1.-main_);
    float near=smoothstep(14.,3.,z); vec2 w=g*3.1; float cloth_=.5+.5*sin(g.x*160.)*sin(g.y*160.); base=mix(vec3(.0012,.0028,.0034),vec3(.002,.005,.0058),noise(vec3(g*1.7,1.)))*(1.+.25*cloth_*near); tint=vec3(.05); rough=.24+.12*noise(vec3(g*5.,2.)); gloss=.5;
    float gold_=max(track,via); tint=mix(tint,vec3(.52,.3,.1),gold_*.85); base*=1.-gold_; n=normalize(n+vec3(0,0,sign(l))*track*(smoothstep(.006,.017,abs(l)))*.35); tint*=1.-hole; base*=1.-hole;
    float mark=step(.93,hash(vec3(floor(g*1.1),5.)))*smoothstep(.006+aa,.006-aa,abs(max(abs(fract(g.x*1.1)-.5),abs(fract(g.y*1.1)-.5))-.36)); base+=.05*mark*(1.-gold_);
    // A note runs out along the copper, away from her.
    for(int k=0;k<${TAPS};k++){ vec4 r=runs[k]; if(r.y>4.) continue; float far=abs(P.x-r.x)-r.y*4.6,mine=exp(-pow((lane-r.w)*.32,2.)),tail=smoothstep(-2.2,0.,far)*smoothstep(.06,0.,far); lit+=mix(A,B,.1)*track*tail*mine*r.z*2.6*exp(-r.y*.6); lit+=A*tail*mine*r.z*.05*exp(-r.y*.6); }
    lit+=mix(A,C,step(.5,hash(vec3(lane,9.,1.))))*track*.05*pow(.5+.5*sin(g.x*2.2+hash(vec3(lane,2.,2.))*30.-T*3.),8.)*near;
    float under=exp(-dot(vec2(P.x+.5,P.z)*vec2(.55,1.5),vec2(P.x+.5,P.z)*vec2(.55,1.5))); ao*=1.-.55*under; }
  float nv=max(dot(n,v),.001); vec3 l=normalize(lamp[0]-P),h=normalize(v+l),r=reflect(-v,n); float nl=max(dot(n,l),0.),nh=max(dot(n,h),0.),a=max(rough*rough,.004),dd=nh*nh*(a*a-1.)+1.,D=a*a/(PI*dd*dd);
  float sh=nl>0.?reach(P+n*.012):0.; float fr=pow(1.-nv,5.);
  // Chitin has a clear, oily skin: its colour turns with the angle.
  vec3 oil=.5+.5*cos(TAU*(vec3(0.,.33,.67)+nv*1.35+noise(P*2.3+seed)*.35+.1)); vec3 F=tint+(1.-tint)*fr*(1.-rough*.7); if(gloss>.9) F+=oil*vec3(.28,.2,.16)*(.25+.75*fr)*.55;
  vec3 key=B*3.6; if(m==7) base*=.6; vec3 c=base*key*nl*sh*3.+F*key*nl*sh*D*.25/max(mix(nl*nv*4.,1.,a),.12); float up=.5+.5*n.y; vec3 env=studio(r,rough); if(m==7){ env*=.22; key*=.4; } else env*=mix(.35,1.,smoothstep(-.35,.25,r.y));
  c+=F*env*ao*mix(.55,1.,sh)+base*(C*.5+B*.4)*up*ao;
  for(int k=0;k<2;k++){ vec3 u=cores[k].xyz-P; float d2=dot(u,u); u/=sqrt(d2); float w=max(dot(n,u),0.); c+=A*cores[k].w*(base*2.+F*(.12+.9*pow(max(dot(r,u),0.),18.)))*w/(.12+d2)*(m==7?.55:.5); }
  c=c*mix(ao,1.,.4)+lit; c=mix(c,C*.012+A*.004,1.-exp(-max(z-5.,0.)*.085)); light=vec4(min(c,40.),z); }`.replace(/gates_\(\)/g, "K.z");

/** The lens. Everything away from the point of focus melts into discs of light. */
export const macro = `
uniform sampler2D shot; uniform vec4 walk;
float grain(float k){ return fract(52.9829189*fract(dot(gl_FragCoord.xy+k*17.,vec2(.06711056,.00583715)))+floor(mod(time,600.)*60.)*.61803399+k*.37); }
float blur(float z){ return clamp(abs(z-walk.z)/z*.03*clamp(3.6/walk.z,.6,1.7)-.0015,0.,.026); }
vec3 shade(vec2 p){
  vec2 u=gl_FragCoord.xy/res,s=vec2(min(res.x,res.y))/res; vec4 c=texelFetch(shot,ivec2(gl_FragCoord.xy),0); float mine=blur(c.a),turn=grain(1.)*TAU,most=.026; vec3 sum=c.rgb; float n=1.;
  // Look a little first: only blur widely where something nearby is out of focus.
  float wide=mine; for(int i=0;i<8;i++){ float a=turn+float(i)*2.3999632,r=sqrt((float(i)+.5)/8.)*most; vec4 q=texture(shot,u+vec2(cos(a),sin(a))*r*s); float b=blur(q.a); if(b>r*.8&&q.a<c.a+.1) wide=max(wide,b); }
  if(wide>.0014) for(int i=0;i<46;i++){ float a=turn+float(i)*2.3999632,r=sqrt((float(i)+.5)/46.)*wide; vec4 q=texture(shot,u+vec2(cos(a),sin(a))*r*s); float b=blur(q.a); if(q.a>c.a+.05) b=min(b,mine*1.6); float w=smoothstep(r-.0012,r+.0012,b)*(1.+.6*smoothstep(1.,6.,dot(q.rgb,vec3(.33)))); sum+=q.rgb*w; n+=w; }
  return sum/n; }`;

/** Sparks from her joints and dust in the light. */
export const sparks = `
uniform vec4 joints[120],taps[${TAPS}],walk; uniform vec3 cam[4];
void shape(float i){
  vec3 g=h3(i),k=h3(i+7e4),p; aperture=0.; P=vec3(0,0,9.); K=vec3(0); S=1.;
  if(i<6400.){ // struck from the plates that lift
    int t=int(mod(i,${f(TAPS)})); vec4 e=taps[t]; if(e.w>1.5||e.x<-.5||g.z>e.z) return; int b=e.x<.5?0:e.x<1.5?1:e.x<2.5?3:4+int(k.z*18.); float size_=e.x<.5?.78:e.x<1.5?1.2:e.x<2.5?2.1:1.,r=e.x<.5?.3:e.x<1.5?.38:e.x<2.5?.62:.08;
    float a=(g.x-.5)*4.2,q=pow(max(sin(PI*clamp(e.y+.08*(g.y-.5),.02,.98)),0.),.6); vec3 o=vec3(size_*(e.y+.08*(g.y-.5)),cos(a)*r*q,sin(a)*r*q),d=vec3((k.x-.5)*.8,cos(a),sin(a))*(.5+2.1*k.y*k.y); float age=max(e.w-.035*fract(g.z*31.),0.);
    vec4 X=joints[b*3],Y=joints[b*3+1],Z=joints[b*3+2]; p=vec3(X.w,Y.w,Z.w)+X.xyz*o.x+Y.xyz*o.y+Z.xyz*o.z; vec3 f_=X.xyz*d.x+Y.xyz*d.y+Z.xyz*d.z; p+=f_*(1.-exp(-age*3.))/3.+vec3(-.62*.4,0,0)*age-vec3(0,1.6,0)*age*age; float hit=step(p.y,0.); p.y=abs(p.y)*mix(1.,.35,hit);
    K=mix(A,vec3(1.,.85,.6),exp(-age*4.))*.8*exp(-age*(2.2+3.*k.x))*step(.72,fract(k.z*13.)); S=1.1+k.y;
  } else { p=(g-vec3(.5,0.,.5))*vec3(11.,3.4,9.); p.x=mod(p.x-walk.x*.8+T*.1+5.5,11.)-5.5; p+=.12*sin(T*.5*(1.+k)+g.yzx*40.); K=mix(B,A,step(.8,k.x))*(.01+.06*pow(k.y,5.))*(.6+.8*air); S=1.; }
  vec3 v=p-cam[0]; float z=dot(v,cam[3]); if(z<.25) return; float b=clamp(abs(z-walk.z)/z*.03*clamp(3.6/walk.z,.6,1.7),0.,.026)*540.; S*=clamp(4./z,.5,3.); float s=S; S=sqrt(S*S+b*b*.4); K*=s*s/(S*S)*smoothstep(.25,.8,z); if(i>=6400.) K*=1.+b*.5;
  P=vec3(vec2(dot(v,cam[1]),dot(v,cam[2]))*${f(ZOOM)}/z,0.); }`;
