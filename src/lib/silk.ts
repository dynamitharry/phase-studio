import { LAMP, ZOOM } from "./dancer";
// How the silk and the room around it are lit: one hard lamp, a great deal of
// darkness, and a shadow that dances on the wall.
const f = (n: number) => n.toFixed(4);
const NEAR = "1.5",
  FAR = "16.";

const lamplight = `
uniform sampler2D dark; uniform vec3 lamp[4],cam[4],heart; uniform vec4 touch;
float grain(float k){ return fract(52.9829189*fract(dot(gl_FragCoord.xy+k*17.,vec2(.06711056,.00583715)))+floor(mod(time,600.)*60.)*.61803399+k*.37); }
float depth_(vec2 u){ float z=texture(dark,u).r*2.-1.; return 2.*${NEAR}*${FAR}/(${FAR}+${NEAR}-z*(${FAR}-${NEAR})); }
vec3 seen(vec3 p){ vec3 v=p-lamp[0]; float z=dot(v,lamp[3]); return vec3(vec2(dot(v,lamp[1]),dot(v,lamp[2]))*${f(LAMP)}/z*.5+.5,z); }
// The lamp has a size, so shadows soften with the distance to what casts them.
float reach(vec3 p,float bias,float size){
  vec3 s=seen(p); if(abs(s.x-.5)>.499||abs(s.y-.5)>.499) return 1.;
  float turn=grain(3.)*TAU,wide=size*${f(LAMP)}*.5/s.z,sum=0.,n=0.; mat2 m=rot(turn);
  for(int i=0;i<7;i++){ float a=float(i)*2.3999632,r=sqrt((float(i)+.5)/7.); float d=depth_(s.xy+m*vec2(cos(a),sin(a))*r*wide*.35); if(d<s.z-bias){ sum+=d; n+=1.; } }
  if(n<.5) return 1.; float blur=clamp(wide*(s.z-sum/n)/(sum/n)*1.2,.0007,.05),lit=0.;
  for(int i=0;i<12;i++){ float a=float(i)*2.3999632+.7,r=sqrt((float(i)+.5)/12.); lit+=step(s.z-bias-blur*r*1.5,depth_(s.xy+m*vec2(cos(a),sin(a))*r*blur)); }
  return lit/12.; }
float cone(vec3 p){ vec3 v=normalize(p-lamp[0]); return smoothstep(.9,.985,dot(v,lamp[3])); }
`;

export const silk = `${lamplight}
in vec3 P,warp; in vec2 uv; in vec4 N; uniform float flip; out vec4 light;
float gloss(vec3 n,vec3 t,vec3 b,vec3 v,vec3 l,float ax,float ay){ vec3 h=normalize(v+l); float nh=max(dot(n,h),0.),x=dot(t,h)/ax,y=dot(b,h)/ay,d=x*x+y*y+nh*nh;
  float nv=max(dot(n,v),.02),nl=max(dot(n,l),0.),fr=.05+.95*pow(1.-max(dot(v,h),0.),5.); float g=.5/(mix(2.*nl*nv,nl+nv,.45)+.02); return fr*g*nl/(PI*ax*ay*d*d); }
void main(){
  vec4 g=N; vec3 v=normalize(cam[0]*vec3(1,flip,1)-P),n=normalize(g.xyz); float side=dot(n,v)<0.?-1.:1.; n*=side; float fold=g.w*side;
  vec3 t=normalize(warp-n*dot(warp,n)),b=cross(n,t),l=normalize(lamp[0]-P); float nl=dot(n,l),nv=max(dot(n,v),0.);
  float crease=clamp(1.-fold*.55,.25,1.15)*mix(.55,1.,smoothstep(0.,.5,P.y));
  vec3 key=B*15.*cone(P)/(1.+.02*dot(P-lamp[0],P-lamp[0])); float lit=reach(P+n*.012,.028,.42);
  // Two threads of different colour, so the silk turns from one to the other.
  float shot=pow(1.-nv,1.6); vec3 dye=mix(A,mix(A,vec3(1.,.32,.08),.4),shot*.6);
  vec3 c=dye*.115*key*lit*max(nl,0.)*crease;
  c+=key*lit*mix(dye,vec3(1.,.72,.56),.5)*(gloss(n,t,b,v,l,.6,.2)*.34)+key*lit*vec3(1.,.8,.68)*gloss(n,t,b,v,l,.3,.085)*.2;
  // A single layer lets the lamp through.
  c+=A*(.6+.4*A)*key*lit*pow(max(-nl,0.),.8)*.085;
  vec3 back=normalize(cam[1]*.75+vec3(0,.55,0)+cam[3]*.62); c+=C*(gloss(n,t,b,v,back,.4,.12)*.75+.004)*crease; c+=dye*.03*(.55+.45*n.y)*crease;
  float spark=step(.9985,hash(floor(vec3(uv*820.,floor(time*9.))))); c+=B*spark*touch.y*(.25+lit*3.)*pow(max(dot(n,normalize(v+l)),0.),4.);
  light=vec4(c*(.8+.35*loud),1); }`;

/** The room: floor and wall in one sweep, haze in the lamplight, and the cloth on top. */
export const room = `${lamplight}
uniform sampler2D cloth,mirrored;
const float R=4.6;
vec3 surface(vec3 p,vec3 n,vec3 d,float wall){
  vec3 q=wall>.5?vec3(atan(p.x,p.z)*R,p.y,0.):vec3(p.xz,4.); float rough=fbm(q*.55),fine=noise(q*vec3(1.4,42.,1.)); vec3 l=lamp[0]-p; float r2=dot(l,l); l/=sqrt(r2);
  float lit=reach(p+n*.01,.05,.5); vec3 base=(wall>.5?vec3(.03,.021,.016):vec3(.02,.0145,.012)*(.9+.14*fine))*(.75+.5*rough);
  vec3 glow_=B*26.*cone(p)/(1.+.1*r2)*max(dot(n,l),0.)*mix(vec3(.09,.012,.012)*A.r,vec3(1),lit); vec3 h=normalize(l-d); if(wall<.5) glow_*=1.+1.6*pow(max(dot(n,h),0.),30.);
  return base*(glow_*.5+C*.05+A*.03*exp(-dot(p-heart,p-heart)*.35)*(.4+swell)); }
vec3 shade(vec2 p){
  vec3 o=cam[0],d=normalize(cam[1]*p.x+cam[2]*p.y+cam[3]*${f(ZOOM)}); float down=d.y<-.001?-o.y/d.y:1e3;
  float a=dot(d.xz,d.xz),b=dot(o.xz,d.xz),q=b*b-a*(dot(o.xz,o.xz)-R*R),side=q>0.?(-b+sqrt(q))/a:1e3; vec3 w=o+d*side,g=o+d*down; vec3 c; float t;
  if(down<side){ t=down; float edge=smoothstep(R-1.4,R,length(g.xz)); vec3 n=normalize(mix(vec3(0,1,0),vec3(-normalize(g.xz).x,.8,-normalize(g.xz).y),edge)); c=surface(g,n,d,0.);
    // Polished floor: a reflection that blurs with the height of what it shows.
    vec2 u=gl_FragCoord.xy/res; float turn=grain(5.)*TAU,far=clamp((heart.y-.2)*.012,.0,.02); vec4 m=vec4(0); for(int i=0;i<6;i++){ float a_=turn+float(i)*2.4,r=sqrt((float(i)+.5)/6.); m+=texture(mirrored,u+vec2(cos(a_),sin(a_)*1.9)*r*far*vec2(res.y/res.x,1.)*.6); } m/=6.;
    float fr=(.16+.84*pow(1.-max(-d.y,0.),4.))*(1.-edge)*.75; c=c*(1.-fr*m.a)+m.rgb*fr; }
  else { t=side; vec3 n=normalize(vec3(-normalize(w.xz).x,.8*smoothstep(.9,0.,w.y),-normalize(w.xz).y)); c=surface(w,n,d,1.); }
  vec4 s=texelFetch(cloth,ivec2(gl_FragCoord.xy),0); c=c*(1.-s.a)+s.rgb;
  float stop=mix(t,min(t,distance(o,heart)),s.a),step_=stop/18.,sum=0.;
  for(int i=0;i<18;i++){ vec3 x=o+d*step_*(float(i)+grain(9.)); vec3 k=seen(x); float open=step(k.z,depth_(k.xy)+.02)*cone(x); vec3 u=x-lamp[0]; sum+=open/(1.+.12*dot(u,u))*(.55+.9*noise(x*1.6+vec3(T*.13,-T*.05,0.))); }
  c+=B*sum*step_*.009*(.75+.6*swell);
  return c; }`;

/** Dust that drifts through the lamplight. */
export const dust = `
uniform vec3 cam[4],lamp[4]; uniform vec4 wind,touch;
void shape(float i){
  vec3 g=h3(i),k=h3(i+9e4); aperture=0.; P=vec3(0,0,9.); K=vec3(0); S=1.;
  vec3 p=(g-vec3(.5,0.,.5))*vec3(6.,3.4,6.); p+=T*vec3(.06,.03,-.04)*(k-.3)+.25*sin(T*.21*(1.+k)+g.yzx*30.); p.y=mod(p.y,3.4); p.xz=mod(p.xz+3.,6.)-3.;
  vec3 u=p-lamp[0]; float on=smoothstep(.93,.975,dot(normalize(u),lamp[3])); vec3 v=p-cam[0]; float z=dot(v,cam[3]); if(z<.5||on<=0.) return;
  float big=pow(k.x,14.); K=B*on*(.008+.03*k.y*k.y+.1*big)*(.55+.45*sin(T*(1.+3.*k.z)+k.y*40.))*(.5+1.4*touch.y+.5*swell); S=.7+2.2*big; S*=clamp(5./z,.6,3.);
  P=vec3(vec2(dot(v,cam[1]),dot(v,cam[2]))*${f(ZOOM)}/z,0.); }`;
