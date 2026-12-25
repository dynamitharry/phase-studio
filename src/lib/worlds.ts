// Two night journeys behind the same machine. Everything is real geometry in
// metres: x right, y up, z along the road. The machine stays near the origin
// and the world rolls past it, so reflections and perspective always agree.
const machine = `
float px;
// Spread each pixel over the frame's exposure, so passing structure blurs smoothly.
float dither(float k){ return fract(52.9829189*fract(dot(gl_FragCoord.xy+k*17.,vec2(.06711056,.00583715)))+floor(mod(time,600.)*60.)*.61803399+k*.37)-.5; }
float blur;
float cover(float x,float w,float a){ a=max(a,1e-4); return clamp((w-abs(x))/a+.5,0.,1.)*min(1.,2.*w/a); }
float smax(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
vec2 slab(vec3 o,vec3 d,vec3 b){ vec3 m=1./d,n=m*o,k=abs(m)*b,a=-n-k,c=-n+k; return vec2(max(max(a.x,a.y),a.z),min(min(c.x,c.y),c.z)); }
float cabin(vec3 q){
  float d=dot(vec2(q.z-.2,q.y-1.17),vec2(.332,.943));
  d=smax(d,q.y-1.165,.08); d=smax(d,dot(vec2(q.z+.5,q.y-1.16),vec2(-.183,.983)),.1);
  d=smax(d,(abs(q.x)-.8+(q.y-.86)*.8)*.78,.07); return max(d,max(.62-q.y,-1.95-q.z));
}
float hull(vec3 q){
  float x=abs(q.x),d=smax(q.y-.92+.024*(q.z+2.2),dot(vec2(q.z-.6,q.y-.86),vec2(.207,.978)),.12);
  d=smax(d,(q.z-2.25)*.96+(q.y-.4)*.28,.1); d=smax(d,-(q.z+2.22)*.98-(q.y-.6)*.2,.05);
  d=smax(d,dot(vec2(q.z+2.2,q.y-.45),vec2(-.46,-.89)),.04); d=smax(d,.22-q.y,.04);
  return smax(d,(x-.97+.13*smoothstep(.4,2.3,q.z)+.3*max(q.y-.62,0.)+.3*max(.5-q.y,0.))*.94,.06);
}
float body(vec3 q){
  float x=abs(q.x),d=hull(q); d=min(d,cabin(q)); vec2 w=vec2(abs(q.z)-1.36,q.y-.34);
  if(city){ // hover pods instead of wheels
    vec3 e=abs(vec3(x-.98,q.y-.42,abs(q.z)-1.3))-vec3(.13,.1,.46); return min(d,length(max(e,0.))+min(max(e.x,max(e.y,e.z)),0.)-.07); }
  float r=length(w); d=max(d,-max(r-.41,.6-x)); return min(d,max(r-.34,abs(x-.83)-.12));
}
float strike(vec3 o,vec3 d,int steps){ // distance to the machine, or -1
  vec2 b=slab(o-vec3(0,.6,0),d,vec3(1.22,.66,2.4)); if(b.x>b.y||b.y<0.) return -1.;
  float t=max(b.x,0.); for(int i=0;i<steps;i++){ float s=body(o+d*t); if(s<.0015+px*t*.4) return t; t+=s*.92; if(t>b.y) break; } return -1.;
}
vec3 facing(vec3 q){ vec2 e=vec2(.007,-.007); return normalize(e.xyy*body(q+e.xyy)+e.yyx*body(q+e.yyx)+e.yxy*body(q+e.yxy)+e.xxx*body(q+e.xxx)); }
vec3 ember(){ return mix(C,vec3(1.,.05,.03),.55); }
vec3 beam(){ return mix(B,vec3(1),.72); }
// Lacquer, glass and lamps. "sky" is what the surface mirrors.
vec3 finish(vec3 q,vec3 n,vec3 d,vec3 sky,float brake,vec3 tone){
  float x=abs(q.x),f=pow(1.-max(dot(n,-d),0.),5.); bool glass=cabin(q)<hull(q)&&q.y>.9&&q.y<1.145;
  float tyre=length(vec2(abs(q.z)-1.36,q.y-.34));
  if(!city&&tyre<.42&&x>.6&&hull(q)>-.36){
    float a=atan(q.y-.34,abs(q.z)-1.36),rim=smoothstep(.255,.245,tyre)*step(.7,x);
    return vec3(.004)+rim*(sky*.5+tone*.05)*(.35+.65*smoothstep(.2,.5,abs(sin(a*2.5+T*9.))))+tone*.6*brake*cover(tyre-.262,.006,.012)*step(.9,x);
  }
  vec3 c=glass?vec3(.002)+sky*(.1+.9*f):tone*.014+tone*.018*max(n.y,0.)+sky*mix(tone,vec3(1),.55)*(.2+.8*f);
  if(!glass){
    c*=1.-.8*cover(q.z-.98,.006,.008)*step(.84,x)*step(q.y,.86); c*=1.-.8*cover(q.z+.42,.006,.008)*step(.84,x);
    c+=tone*1.5*cover(q.y-.3,.012,.01)*step(.8,x)*step(abs(q.z),city?2.:.9); }
  else if(q.z<-.55) c*=.35+.65*step(.3,fract(q.z*7.5)); // louvres
  if(n.z<-.45&&q.y<.95){ // tail: one unbroken blade of light
    float in_=step(.45,q.y)*step(q.y,.83)*step(x,.88); c=mix(c,vec3(.003),in_*.9);
    c+=ember()*(1.1+2.4*brake)*(cover(q.y-.725,.028,.012)*step(x,.86)*2.6+cover(q.y-.64,.006,.01)*step(x,.86)*.6*step(.25,fract(q.x*14.)));
    c+=tone*.1*cover(fract(q.y*26.)-.5,.12,.2)*in_*step(q.y,.6)*step(.24,x);
    c+=vec3(.4,.36,.3)*.22*step(x,.21)*step(.49,q.y)*step(q.y,.59);
    c+=mix(B,vec3(1),.3)*(.15+2.*kick)*smoothstep(.075,.03,length(vec2(x-.5,q.y-.38))); }
  if(n.z>.2&&q.y<.72&&q.z>1.7) c+=beam()*5.*cover(q.y-.52-.12*(x-.6),.022,.012)*step(.42,x)*step(x,.82);
  if(city&&n.y<-.4) c+=mix(A,B,.5)*(1.1+2.*bass)*step(.8,x);
  return c;
}
// A lit filament of half length "len" lying along z.
float filament(vec3 o,vec3 d,vec3 at,float len,float size,float far){
  vec3 w=o-at; float k=1.-d.z*d.z,s=clamp((w.z-d.z*dot(d,w))/max(k,1e-4),-len,len); w.z-=s; float t=-dot(w,d);
  if(t<.05||t>far) return 0.; vec3 g=w+d*t; float r=dot(g,g),z=size*size+px*px*t*t*1.5; return z/(z+r*r/z*.18+r)*size*size/z;
}
// Endless lamps on a line along z. Only the one nearest the ray is lit.
float lamps(vec3 o,vec3 d,vec2 at,float gap,float shift,float len,float size,float far){
  vec2 w=at-o.xy; float t=clamp(dot(w,d.xy)/max(dot(d.xy,d.xy),1e-5),0.,far),z=o.z+d.z*t-shift;
  return filament(o,d,vec3(at,floor(z/gap+.5)*gap+shift),len,size,far);
}
`;

const bridge = `
const float SPAN=120., SIDE=9.;
float travel,hx; vec3 tint(float s){ return s<0.?B:C; }
const vec3 LUNA=vec3(.10,.185,.977);
vec3 heaven(vec3 d,bool full){
  float y=max(d.y,0.),az=atan(d.x,d.z); vec3 mist=mix(B,C,smoothstep(-.9,.9,az)*.8+.1);
  float near=length(d-LUNA); vec3 c=mix(A*.004,mist*.13,exp(-y*7.))+mix(A,B,.4)*.035*exp(-y*2.2);
  c+=mix(B,vec3(1.,.8,.6),.3)*(.34*exp(-near*6.)+.05*exp(-near*1.8));
  if(full&&y>.012){
    vec2 q=d.xz/(y+.09); float n=fbm(vec3(q*vec2(.5,.9)+vec2(T*.02,T*.05),1.)),m=fbm(vec3(q*vec2(1.3,2.2)+n*1.5+vec2(T*.03,0),4.));
    float veil=smoothstep(.4,.75,n*.6+m*.5)*smoothstep(0.,.1,y);
    float moon=smoothstep(.1125,.1105,near); vec2 k=(d.xy-LUNA.xy)*14.; float rock=fbm(vec3(k,2.)),sea=smoothstep(.42,.62,fbm(vec3(k*.6+5.,6.)));
    c+=vec3(stars(d.xy/(.3+d.z)*1.4,60.)+.6*stars(d.xy/(.3+d.z)*1.4+3.,95.))*(1.-veil)*(1.-moon)*smoothstep(.03,.2,y);
    c=mix(c,mix(mix(B,vec3(1.,.93,.84),.72),mist,.3*smoothstep(.1,-.1,d.y-LUNA.y))*(1.25-.62*sea)*(.72+.6*rock),moon*(1.-.72*veil));
    c+=veil*(mist*.045+mix(B,vec3(1),.35)*.42*exp(-near*5.5)*m);
  }
  // The skyline doubles as a slow spectrum: loud bands fill their towers.
  for(int j=0;j<3;j++){
    float l=float(j),x=az*(74.-l*17.)+l*37.,id=floor(x),u=fract(x),r=hash(vec3(id,l,3.)),s=hash(vec3(id,l,8.));
    float top=(.02+.075*r*r*exp(-az*az*1.4)+.012*(2.-l))*(1.-.18*l)*(u<.18+.3*s||u>.96?.72:1.); float a=px*1.5;
    float in_=smoothstep(top+a,top-a,d.y); if(in_<=0.) continue;
    vec2 g=vec2(u*5.,d.y*250.); float lit=step(.5,hash(vec3(floor(g),id+l*91.))),pane=step(.3,fract(g.x))*step(.35,fract(g.y));
    float level=hist(clamp(abs(az)*1.3+.03*s,0.,1.),2.+l*4.),fill=smoothstep(level*top*1.15+.004,level*top*1.15-.004,d.y);
    vec3 win=mix(mist,mix(B,vec3(1.,.8,.5),.6),s)*(full?pane*lit:.16)*(.05+.42*fill*level);
    c=mix(c,mist*(.05-.012*l)+win*(.5+.25*l),in_);
    if(r>.8) c+=ember()*exp(-pow(length(vec2((u-.55)*.013,d.y-top-.002)),2.)*4e5)*(.6+.6*sin(time*1.7+id));
  }
  return c;
}
vec3 span(vec3 o,vec3 d,bool full){
  float far=d.y<0.?(o.y+26.)/-d.y:1e4; vec3 c;
  if(d.y<0.){ // open water far below
    vec3 w=o+d*far; float r=noise(vec3(w.xz*vec2(.12,.05)+T*.2,T*.4))-.5; vec3 m=normalize(vec3(d.x+r*.06,abs(d.y)*(.6+r*1.1)+.004,d.z));
    c=heaven(m,false)*(.35+.5*exp(d.y*8.)); }
  else c=heaven(d,full);
  // Portals, far to near.
  if(d.z>.02) for(int k=2;k>=0;k--){
    float z=SPAN*(float(k)+1.)-mod(travel,SPAN)+(o.z>0.&&k<0?1.:0.),t=(z-o.z)/d.z; if(t<0.) continue; vec3 q=o+d*t; float a=px*t,x=abs(q.x);
    float leg=cover(x-SIDE-.9+q.y*.012,.75,a)*step(q.y,38.5),bar=max(cover(q.y-12.6,.9,a),max(cover(q.y-24.5,.6,a),cover(q.y-37.,1.1,a)))*step(x,SIDE+1.);
    float haze=exp(-t*.0045); vec3 s=tint(q.x),edge=s*(cover(x-SIDE-.2+q.y*.012,.06,a)*step(q.y,38.)*(.5+2.2*pow(hist(.05,q.y*.7),2.)));
    edge+=mix(B,C,smoothstep(-SIDE,SIDE,q.x))*step(x,SIDE)*(cover(q.y-11.7,.07,a)*(1.2+2.5*kick)+cover(q.y-35.9,.06,a));
    float solid=max(leg,bar); c=mix(c,(mix(A,s,.5)*(.012+.05*exp(-q.y*.12))*(.7+.3*step(.12,fract(q.y*.4))))*haze+heaven(vec3(d.x,.02,d.z),false)*(1.-haze)*.5,solid); c+=edge*haze*1.3; }
  // Cables, hangers and the parapet live on two long planes.
  float s=sign(d.x),t=(s*SIDE-o.x)/d.x; if(t>0.&&t<900.){
    vec3 q=o+d*t; float w=q.z+travel,u=fract(w/SPAN)-.5,rope=2.6+138.*u*u,slope=276.*u/SPAN,a=px*t,ax=a/max(abs(d.x),.02),haze=exp(-t*.006); vec3 k=tint(s);
    float down=step(q.y,rope)*step(1.,q.y),hang=cover((fract(w/5.)-.5)*5.,.035,ax)*down; c=mix(c,k*.02,hang); c+=k*.09*hang*haze;
    float ds=(q.y-rope)/sqrt(1.+slope*slope),run=hist(.05,abs(q.z)*.42),as=mix(a,ax,abs(slope)/(1.+abs(slope)));
    c=mix(c,vec3(.004),cover(ds,.2,as)); c+=k*haze*(cover(ds-.12,.035,as)*(.35+3.6*run*run)+exp(-abs(ds)*1.6)*.05*(.3+2.*run*run));
    if(q.y<1.25&&q.y>-1.4){ float bars=cover(fract(w/2.5)*2.5-1.25,.05,ax);
      float wall=q.y<.55?1.:max(bars,cover(q.y-.95,.05,a)); c=mix(c,mix(A,k,.6)*(.012+.018*smoothstep(-.6,.5,q.y)),wall);
      float wave=hist(.05,abs(q.z)*.42); c+=k*haze*cover(q.y-.5,.03,a)*(.7+4.*wave*wave); } }
  return c;
}
vec3 lampsOver(vec3 o,vec3 d,float far){
  vec3 c=vec3(0); for(int i=0;i<2;i++){ float s=float(i)*2.-1.;
    c+=mix(tint(s),vec3(1.,.9,.75),.55)*lamps(o,d,vec2(s*7.6,8.4),40.,20.-mod(travel,40.),.5,.17,far)*3.; }
  return c;
}
// Other cars: 0–2 come towards us, 3–4 are overtaken.
vec4 other(int i){ float f=float(i); return i<3?vec4(-2.9-3.4*mod(f,2.),mod(f*67.+20.*h1(f+3.)-T*40.-blur*.6,200.)-24.,-1.,f):vec4(6.7,mod(f*83.-T*9.-blur*.14,166.)-20.,1.,f); }
vec3 local(vec3 p,vec4 k){ p-=vec3(k.x,0,k.y); p.xz*=k.z; return p; }
vec3 traffic(vec3 o,vec3 d,inout float t,inout vec3 c,vec4 me,int steps){
  vec3 glow=vec3(0);
  for(int i=-1;i<5;i++){
    vec4 k=i<0?me:other(i); vec3 a=local(o,k),b=vec3(d.x*k.z,d.y,d.z*k.z); if(i<0){ float y=me.w; a.xz=rot(y)*a.xz; b.xz=rot(y)*b.xz; }
    float s=strike(a,b,steps); if(s>0.&&s<t){ t=s; vec3 q=a+b*s,n=facing(q),r=reflect(b,n); if(i<0) { n.xz=n.xz*rot(me.w); r.xz=r.xz*rot(me.w); } 
      vec3 wr=vec3(r.x*k.z,r.y,r.z*k.z),wp=o+d*s,sky=wr.y>-.02?span(wp,wr,false)+lampsOver(wp,wr,1e3):A*.008+tint(wr.x)*.03*exp(wr.y*4.);
      c=finish(q,facing(q),b,sky,i<0?kick:.2,i<0?A:mix(A,vec3(.5),.6)); c=mix(c,heaven(vec3(d.x,.03,d.z),false),1.-exp(-s*.004)); }
  }
  for(int i=0;i<5;i++){ vec4 k=other(i); float z=k.y-2.3,v=smoothstep(-22.,-6.,k.y)*exp(-max(k.y,0.)*.006);
    for(int j=0;j<2;j++){ float x=k.x+(float(j)-.5)*1.3; float g=filament(o,d,vec3(x,i<3?.55:.72,z),i<3?.5:.1,i<3?.12:.09,t+.6); glow+=(i<3?beam()*4.:ember()*2.4)*g*v; } }
  return glow;
}
vec3 shade(vec2 p){
  px=2./min(res.x,res.y)/1.65; blur=dither(0.); travel=T*26.+blur*.36; hx=2.6+1.5*sin(T*.13); float lean=1.5*.13*cos(T*.13)*.22; vec4 me=vec4(hx,0,1.,-lean);
  float yaw=.62*sin(T*.071)+.2*sin(T*.163+1.),up=1.55+.85*sin(T*.053-.6),back=7.4+1.1*sin(T*.047+2.)-.35*heave*kick;
  vec3 at=vec3(hx*.93,1.12+.1*up,1.2),o=at+vec3(-sin(yaw)*back,up-.55,-cos(yaw)*back); o.x=clamp(o.x,-7.6,8.2); o.y+=.012*noise(vec3(T*9.,1.,1.));
  vec3 f=normalize(at-o),r_=normalize(cross(vec3(0,1,0),f)),u=cross(f,r_),d=normalize(f*1.65+r_*p.x+u*(p.y+.2));
  float t=1e4; vec3 c=vec3(0); float ground=d.y<0.?o.y/-d.y:1e5; vec3 g=o+d*ground; bool road=d.y<0.&&abs(g.x)<SIDE; if(road) t=ground;
  float full=t; vec3 glow=traffic(o,d,t,c,me,64);
  if(t<full) return c+glow+lampsOver(o,d,t);
  if(!road) return span(o,d,true)+glow+lampsOver(o,d,1e4);
  // Wet asphalt. Puddles mirror cleanly and the coarse parts smear upwards.
  float w=g.z+travel,a=px*t/max(-d.y,.01),grit=hash(vec3(floor(vec2(g.x,w)*38.),1.)),pool=smoothstep(.44,.62,fbm(vec3(g.x*.5,w*.16,2.)));
  float fine=exp(-t*.05); vec2 j=vec2(dither(1.),dither(2.));
  float rough=mix(.085,.008,pool); vec3 n=normalize(vec3(j.x*rough*.6+(noise(vec3(g.x*3.,w*3.,T))-.5)*.02*fine,1.,j.y*rough*2.2)),r=reflect(d,n); r.y=abs(r.y)+.001;
  float t2=1e4; vec3 m=vec3(0),far=vec3(g.x,.002,g.z),halo=traffic(far,r,t2,m,me,30); if(t2>9e3) m=span(far,r,true); m+=halo+lampsOver(far,r,t2);
  float fres=.05+.95*pow(1.-max(-d.y,0.),5.); c=A*.0035*(.5+grit*fine)*(1.-.6*pool);
  float x=abs(g.x),dash=smoothstep(.0,.02,fract(w/12.)-.6),paint=cover(x-8.1,.07,px*t)+cover(x-4.6,.06,px*t)*dash+cover(abs(g.x)-.14,.05,px*t);
  c+=mix(A,vec3(1),.7)*paint*(.05+.05*grit)*(.4+exp(-abs(g.z-14.)*.05));
  // Light thrown on the road by our own lamps.
  vec2 q=vec2(g.x-hx,g.z); float cone=smoothstep(2.,5.,q.y)*exp(-pow((abs(q.x)-.5)/(.35+q.y*.13),2.))*exp(-q.y*.045);
  c+=beam()*cone*(.05+.09*grit+.5*paint)*1.3; c+=ember()*exp(-pow(length(vec2(q.x*.75,q.y+3.3)),2.)*.42)*(.03+.05*grit)*(1.+2.5*kick);
  float under=length(max(abs(q)-vec2(.75,1.9),0.)); c+=A*exp(-under*under*7.)*(.05+.25*bass)*(.4+grit); c*=under<=0.?.3:1.;
  for(int i=0;i<2;i++){ float s=float(i)*2.-1.; c+=mix(tint(s),vec3(1.,.9,.75),.5)*(.012+.012*grit)*exp(-pow(g.x-s*6.,2.)*.05)*pow(.5+.5*cos((w-20.)*TAU/40.),3.); }
  c+=m*mix(vec3(1),A,.15)*fres*mix(.62,1.05,pool); c=mix(c,heaven(vec3(d.x,.01,d.z),false)*.8,1.-exp(-t*.0035));
  return c+glow+lampsOver(o,d,t);
}
`;

const district = `
const float CELL=27.; float travel;
vec3 smog(vec3 d,float y){ vec3 c=mix(B,C,.5+.5*sin(d.x*2.4+.4)); return mix(A,c,.75)*(.02+.13*exp(-max(d.y+.12,0.)*3.6)+.06*exp(-max(y,0.)*.03)); }
vec3 heaven(vec3 d){
  float y=max(d.y,0.); vec3 c=smog(d,40.); vec2 q=d.xz/(y+.2); float n=fbm(vec3(q*.8+vec2(T*.01,T*.05),2.)),m=fbm(vec3(q*2.+n*2.,5.));
  return c*(.45+1.1*n*m*2.)+mix(C,B,n)*pow(m,3.)*.12*exp(-y*2.);
}
float glyph(vec2 u,float seed){ vec2 g=floor(u*vec2(5.,6.)),f=fract(u*vec2(5.,6.)); g.x=min(g.x,4.-g.x); float in_=step(.0,u.x)*step(u.x,1.);
  return step(.46,hash(vec3(g,seed)))*smoothstep(.0,.14,min(min(f.x,1.-f.x),min(f.y,1.-f.y)))*in_*step(g.y,4.5); }
vec3 facade(vec3 q,vec3 n,vec2 half_,float base,float top,float id,float t,vec3 d){
  vec3 r=h3(id*7.+3.),s=h3(id*7.+5.); vec3 neon=r.x<.5?B:(r.x<.8?C:A); float a=px*t;
  if(n.y>.5){ vec2 e=half_-abs(q.xz); return A*.004+neon*cover(min(e.x,e.y)-.3,.12,a/max(-d.y,.05))*.6; }
  bool ax=abs(n.x)>.5; float u=ax?q.z:q.x,w=ax?half_.y:half_.x,v=q.y,au=a/max(abs(dot(n,d)),.05);
  vec2 size=r.y<.4?vec2(1.5,3.6):r.y<.7?vec2(4.5,3.6):vec2(2.4,4.2),g=vec2(u,v)/size,cell=floor(g),f=fract(g); vec2 aa=vec2(au,a)/size;
  float lit=hash(vec3(cell,id)),storey=hash(vec3(cell.y,id,4.)),on=step(.63,lit*.6+storey*.5); vec3 warm=mix(vec3(1.,.72,.42),mix(B,vec3(1),.4),step(.55,s.z));
  float pane=smoothstep(.08,.08+aa.x+.02,f.x)*smoothstep(.95,.95-aa.x-.02,f.x)*smoothstep(.26,.26+aa.y+.02,f.y)*smoothstep(.93,.93-aa.y-.02,f.y);
  float inside=(.45+.55*noise(vec3(u*1.7,v*1.1,id)))*mix(.35,1.35,f.y)*(1.-.75*step(1.-.6*fract(lit*37.),f.y)*step(.25,fract(v*7.))*(1.-smoothstep(.02,.1,a)))*(1.-.6*cover(fract(f.x*2.)-.5,.03,aa.x*2.)),blur=smoothstep(.35,1.3,max(aa.x,aa.y));
  vec3 c=A*.0035+warm*mix(pane*on*inside*(.1+.6*pow(lit,5.)),.075*step(.45,storey),blur)*(.75+.5*air);
  // Glass picks up the glow of the street below.
  c+=mix(B,C,.5+.5*sin(id))*pane*(1.-on)*(.004+.03*pow(1.-abs(dot(n,d)),4.));
  c+=neon*.05*exp(-v*.055)*(.5+.5*storey);
  // Bass climbs the corners as rings of light.
  float climb=hist(.05,abs(v-20.)*.55); climb*=climb;
  if(s.x>.45) c+=neon*cover(w-abs(u)-.35,.1,au)*(.35+4.*climb);
  if(s.y>.6) c+=neon*cover(top-v-1.2,.22,a)*(1.+1.5*mid);
  if(s.y<.35){ float k=fract(v/14.4)*14.4; c+=neon*cover(k-.4,.09,a)*(.2+2.2*climb); }
  // Tall signs face the avenue.
  if(ax){ vec2 z=vec2(4.2+5.*r.z,13.+16.*s.z),e=vec2(u*-n.x+(s.x-.5)*8.,v-(14.+44.*r.z)); vec2 k=abs(e)-z*.5;
    if(max(k.x,k.y)<0.&&r.y>.22){ vec2 b=e/z+.5; vec3 one=r.x<.5?C:B,two=r.x<.5?mix(B,vec3(1),.3):mix(C,vec3(1),.25); float kind=fract(s.y*7.),ink=0.; vec3 fill=one*.03;
      if(kind<.4){ float rows_=floor(z.y/z.x+.5); vec2 h=vec2(b.x*1.3-.15,fract(b.y*rows_)*1.12-.06); ink=glyph(h,floor(b.y*rows_)+id+floor(T*.11+s.x*9.)*13.); }
      else if(kind<.7){ float y=floor(b.y*26.)/26.,l=band(.05+.9*y); ink=step(abs(b.x-.5)*2.,.08+.9*l)*step(.28,fract(b.y*26.)); fill=mix(one,two,y)*.05; one=mix(one,two,y); }
      else { vec2 h=(b-.5)*z/z.x*2.; float rr=length(h-vec2(0,.5*sin(T*.4+id))),q_=rr*5.-T*1.6; ink=smoothstep(.35,.0,abs(fract(q_)-.5)-.12)*exp(-rr*.55)*(.35+hist(.1,rr*9.)); fill=two*.05; }
      float scan=.75+.25*sin(v*18.)*smoothstep(.2,.05,a); c=fill*(1.+swell)+one*ink*scan*(.9+1.5*band(.1+.8*r.z)); c+=two*cover(max(k.x,k.y)+.18,.07,a)*1.1; } }
  return c;
}
// Walk the blocks along the ray. The avenue and the cross streets stay open.
vec3 town(vec3 o,vec3 d,int steps,out float t){
  vec3 w=o+vec3(0,0,travel); vec2 g=floor(w.xz/CELL+.5),s=sign(d.xz),m=1./max(abs(d.xz),vec2(1e-5)),e=((g+.5*s)*CELL-w.xz)*s*m;
  t=1e4; vec3 c=vec3(0);
  for(int i=0;i<steps;i++){
    float leave=min(e.x,e.y);
    if(g.x!=0.&&mod(g.y,5.)!=0.){
      float id=mod(g.x*131.+g.y*17.,9973.)+1e4; vec3 r=h3(id); float tall=22.+115.*r.x*r.x*(abs(g.x)<1.5?.8:1.15); vec2 mid_=g*CELL,half_=vec2(CELL*.5)-vec2(1.2+2.2*r.y,1.2+3.*r.z);
      for(int k=0;k<2;k++){
        float top=k==0?tall*(.45+.25*r.z):tall,low=0.; vec2 hf=k==0?half_:half_*(.6+.2*r.y); vec3 a=w-vec3(mid_.x,top*.5,mid_.y); vec2 b=slab(a,d,vec3(hf.x,top*.5,hf.y));
        if(b.x<b.y&&b.x>0.&&b.x<t){ t=b.x; vec3 q=a+d*t,z=abs(q)/vec3(hf.x,top*.5,hf.y),n=z.x>z.y&&z.x>z.z?vec3(sign(q.x),0,0):z.y>z.z?vec3(0,sign(q.y),0):vec3(0,0,sign(q.z)); q.y+=top*.5;
          c=facade(q,n,hf,low,top,id+float(k)*3.,t,d); c=mix(smog(d,q.y),c,exp(-t*.0052-max(0.,20.-q.y)*.012)); } }
      if(t<leave) return c; }
    if(leave>560.) break;
    if(e.x<e.y){ e.x+=CELL*m.x; g.x+=s.x; } else { e.y+=CELL*m.y; g.y+=s.y; }
  }
  if(d.y<0.){ // the street itself, wet and far below
    float k=o.y/-d.y; vec3 q=w+d*k; t=k; float x=abs(q.x),pool=noise(vec3(q.xz*.12,1.)); c=smog(d,0.)*.6;
    vec3 side=q.x<0.?B:C; c+=side*(.05+.14*pool)*exp(-abs(x-10.)*.22);
    for(int j=0;j<3;j++){ float l=2.2+float(j)*2.8,dir=q.x<0.?1.:-1.,z=q.z+dir*T*(14.+5.*float(j)),y=fract(z/19.+h1(float(j)+7.)); c+=(q.x<0.?beam():ember())*exp(-pow((x-l)/.55,2.))*(exp(-y*5.)+.06)*.9; }
    return mix(smog(d,0.),c,exp(-k*.006)); }
  return heaven(d);
}
// Flying traffic keeps to stacked lanes above the avenue and the crossings.
vec3 lanes(vec3 o,vec3 d,float far){
  vec3 c=vec3(0);
  for(int i=0;i<8;i++){ float f=float(i); bool in_=mod(f,2.)<.5; vec2 at=vec2(in_?-6.5-1.7*mod(f,3.):6.8+1.5*mod(f,3.),24.+f*7.2);
    float gap=26.+7.*mod(f*3.,5.),go=(in_?-1.:1.)*T*(in_?34.:8.)+f*9.; float g=lamps(o,d,at,gap,go-floor(go/gap)*gap,in_?1.5:1.1,.16,far)+lamps(o,d,at+vec2(1.3,0),gap,go-floor(go/gap)*gap,in_?1.5:1.1,.16,far); c+=(in_?beam()*2.6:ember()*2.4)*g; }
  float z0=floor((travel+o.z)/CELL/5.)*CELL*5.-travel;
  for(int i=1;i<4;i++) for(int j=0;j<2;j++){ float z=z0+CELL*5.*float(i)+(float(j)-.5)*9.,y=34.+13.*float(j)+6.*float(i%2); vec3 a=vec3(-(o.z-z),o.y,o.x),b=vec3(-d.z,d.y,d.x);
    float go=(float(j)*2.-1.)*T*19.; c+=(j==0?beam():ember())*lamps(a,b,vec2(0,y),21.,go-floor(go/21.)*21.,1.6,.17,far)*2.*exp(-float(i)*.2); }
  return c;
}
vec3 shade(vec2 p){
  px=2./min(res.x,res.y)/1.5; blur=dither(0.); travel=T*17.+blur*.24; float high=43.+5.*sin(T*.06); vec3 me=vec3(1.9*sin(T*.17),high,0.); float roll=.3*sin(T*.17+.3),nose=-.03*cos(T*.06);
  float yaw=.55*sin(T*.067+.5)+.22*sin(T*.141),back=8.6+1.5*sin(T*.05)-.4*heave*kick,up=1.+1.2*sin(T*.043+1.);
  vec3 at=me+vec3(-.25*me.x,.55,3.),o=at+vec3(-sin(yaw)*back,up,-cos(yaw)*back); o.x=clamp(o.x,-9.5,9.5);
  vec3 f=normalize(at-o),r_=normalize(cross(vec3(0,1,0),f)),u=cross(f,r_); p=rot(-.1*sin(T*.17+.3))*p; vec3 d=normalize(f*1.5+r_*p.x+u*(p.y+.3));
  vec3 a=o-me,b=d; a.xy=rot(roll)*a.xy; b.xy=rot(roll)*b.xy; a.yz=rot(nose)*a.yz; b.yz=rot(nose)*b.yz; a.y+=.6; float s=strike(a,b,64),t; vec3 c;
  if(s>0.){ vec3 q=a+b*s,n=facing(q),r=reflect(b,n); r.yz=r.yz*rot(nose); r.xy=r.xy*rot(roll); float k; c=town(o+d*s,r,16,k)*1.6+lanes(o+d*s,r,k); c=finish(q,n,b,c,.25+kick,A); t=s; }
  else c=town(o,d,34,t);
  c+=lanes(o,d,t);
  // Thruster light under the pods, and the wash it leaves in the rain.
  for(int i=0;i<4;i++){ float x=float(i%2)*2.-1.,z=float(i/2)*2.-1.; vec3 l=vec3(x*.98,.16,z*1.3); c+=mix(A,B,.55)*filament(a,b,l,.35,.07,s>0.?s+.05:t)*(1.2+3.*bass+2.*kick); }
  for(int i=0;i<2;i++) c+=ember()*filament(a,b,vec3((float(i)-.5)*1.5,.72,-2.5),.12,.05,s>0.?s+.4:t)*(1.+2.*kick);
  for(int i=0;i<3;i++){ float l=float(i),z=9.+l*8.; vec2 q=p*z+vec2(p.y*1.3+l*7.,T*(26.-l*3.)*1.2); vec2 h=floor(q*vec2(2.2,.22)); float v=hash(vec3(h,l)); vec2 e=fract(q*vec2(2.2,.22));
    c+=mix(A,B,v)*step(.8,v)*exp(-pow((e.x-.5)*z*.55,2.)*2.)*smoothstep(0.,.5,e.y)*smoothstep(1.,.6,e.y)*(.02+.03*air)/(1.+l*.5); }
  return c;
}
`;
export const street = (city: boolean) =>
  `const bool city=${city};\n${machine}${city ? district : bridge}`;
