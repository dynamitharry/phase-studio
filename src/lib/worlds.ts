// Fixed horizon. Project the road and walls analytically, then shade the
// reflected view through a second, rippled ray below the water line.
export function street(city: boolean) {
  return `
const bool city=${city ? "true" : "false"};
float stripe(float d,float w){return 1.-smoothstep(w,w+max(.001,fwidth(d)),abs(d));}
vec3 sky(vec2 p,float t){
  float y=max(p.y,0.);
  vec3 fog=mix(B,C,.48);
  vec3 col=fog*.55*exp(-5.*y)+A*.024;
  vec2 moon=p-vec2((city?.04:.31)+.035*sin(t*.022),city?.56:.41);
  float d=length(moon);
  col+=B*(.13*exp(-5.*d)+.055*exp(-17.*d));
  col+=mix(B,vec3(1),.6)*(.85+.5*y)*(1.-smoothstep(.119,.123,d));
  col+=stars(p,95.)*smoothstep(.13,.25,d);
  col*=.56+.64*noise(vec3(p*vec2(2.,13.)+vec2(.013*t,0),3.));
  for(int j=0;j<3;j++){
    float layer=float(j),x=p.x*(14.-layer*3.)+layer*7.+t*.024;
    float id=floor(x);
    float r=hash(vec3(id,layer,12.));
    float top=.038+(.24-.045*layer)*r*r+.045*cos(id*.43);
    if(y<top){
      vec2 uv=vec2(fract(x)*9.,y*105.);
      vec2 cell=fract(uv);
      float win=step(.49,cell.x)*step(.6,cell.y)*step(.68,hash(vec3(floor(uv),id)));
      col=fog*(.14-.058*layer)+mix(B,C,r)*win*(.16+.42*air);
    }
    if(r>.79&&y>=top&&y<top+.044){
      float a=abs(fract(x)-.5);
      if(a<.018)col*=.24;
      col+=C*exp(-a*44.-abs(y-top-.041)*500.)*3.;
    }
  }
  return col;
}
vec3 facade(vec2 p,float travel,vec3 bg){
  float side=sign(p.x),x=max(.001,abs(p.x));
  float z=5./x;
  float q=(z+travel)/5.;
  float id=floor(q);
  vec3 r=h3(10000.+id*2.+side);
  float height=4.+r.x*r.x*24.;
  float y=p.y*z+1.25;
  if(y>height || z>124.)return bg;
  vec2 uv=vec2(fract(q)*10.,y*1.1);
  vec2 f=fract(uv);
  float lit=hash(vec3(floor(uv),id+side*.37));
  vec3 light=mix(A,mix(B,C,r.z),.75);
  vec3 wall=light*(.009+.02*r.y);
  float windowMask=step(.15,f.x)*step(.23,f.y)*step(f.y,.84);
  wall+=light*windowMask*step(.61,lit)*lit*lit*(.14+.7*air);
  wall*=.55+.45*step(.12,fract(q));
  if(y<2.8)wall+=light*(.03+.26*windowMask)*(.5+r.z);
  // Light boxes, ribs and illuminated cornices.
  vec3 neon=r.z>.48?C:B;
  float box=abs(fract(q)-.36);
  float h0=2.1+r.y*2.;
  if(box<.112&&y>h0&&y<h0+3.6){
    vec2 g=fract(vec2(uv.x*3.,y*6.));
    float glyph=step(.35,hash(vec3(floor(vec2(uv.x*3.,y*6.)),id)));
    wall=neon*(.18+glyph*step(.12,g.x)*step(.1,g.y)*1.6);
    if(box>.094||y<h0+.09||y>h0+3.51)wall=neon*3.;
  }
  wall+=neon*(stripe(y-2.8,.025)+stripe(y-height+.1,.036))*(1.2+mid);
  wall+=A*stripe(fract(q)-.94,.004)*step(.42,r.x)*1.45;
  vec3 mist=mix(B,C,.48)*(.035+.22*exp(-abs(p.y)*6.));
  return mix(mist,wall,exp(-.013*z));
}
vec3 shade(vec2 p){
  float t=T,travel=t*(city?2.3:6.);
  p.y+=city?.105:.015;
  float ground=max(.001,-p.y),z=min(250.,1.25/ground);
  float x=p.x*z;
  float grit=hash(vec3(floor(p*vec2(132.,640.)),floor(travel*9.)));
  bool road=p.y<0. && (!city || abs(x)<5.);
  vec2 ray=p;
  if(road){
    ray.y=-ray.y;
    ray.x+=(grit-.5)*(.009+.032*ground);
    ray.y*=.77+grit*.38;
  }
  vec3 col=sky(ray,t);
  if(city)col=facade(ray,travel,col);
  if(road){
    col*=.10+.23*grit*grit;
    float paint=stripe(abs(x)-(city?4.7:5.8),.049);
    if(!city){
      paint+=stripe(abs(x)-1.9,.05)*step(.57,fract((z+travel)/7.));
      paint+=.5*stripe(abs(x)-6.14,.056);
      col+=A*.023*exp(-abs(x)*.25);
    }else paint+=stripe(abs(x)-.105,.025)*.5;
    col+=mix(A,vec3(1),.36)*paint*(.3+.38*grit)*smoothstep(.006,.09,ground);
  }
  if(city){
    // Slanted streaks scroll at two depths past the windshield.
    vec2 rain=vec2(p.x*195.+p.y*19.,p.y*4.+t*5.);
    float seed=hash(vec3(floor(rain),32.));
    col+=mix(B,C,seed)*step(.91,seed)*stripe(fract(rain.x)-.5,.018)
      *pow(fract(rain.y),6.)*(.09+.14*air);
  }
  return col+mix(B,C,.4)*.26*exp(-length(p*vec2(1.,2.))*6.)*(.6+bass);
}
`;
}

// Perspective lamp pairs, rails and traffic. Light streaks below each
// emitter are sampled in the same pass, with a rough wet-road spread.
export function lights(city: boolean) {
  return `
void shape(float i){
  vec3 h=h3(i),g=h3(i+68000.);
  float side=h.x<.5?-1.:1.;
  float t=T*${city ? "2.3" : "6."}, z,x,y;
  float wet=0.;
  if(i<33000.){
    float row=floor(g.x*12.);
    z=mod(row*10.-t,120.)+.3;
    x=side*${city ? "4.44" : "5.94"};
    y=3.1;
    K=side<0.?B:C;
    if(h.y<.3){y*=g.y; K*=.022;}
    else if(h.y<.54){x-=side*g.y*.85; K*=.046;}
    else{
      x-=side*(.83+g.y*.42);
      wet=step(.71,h.y);
      K=mix(K,vec3(1.),.43)*(.65+.38*mid);
    }
  }else{
    float row=floor(g.x*7.);
    z=mod(row*14.+4.-t*(side<0.?1.54:.29),98.)+1.;
    x=side*(${city ? "1.8" : "3.55"}+.27*sin(row*7.))+sign(h.z-.5)*.62;
    y=.53;
    K=(side<0.?vec3(.69,.85,1.):mix(C,vec3(1.,.04,.015),.56))*(1.+bass);
    wet=step(.29,h.y);
    x+=(g.y-.5)*.25;
  }
  if(wet>.5){
    y=-y*(.25+g.z*1.23);
    x+=(h.z-.5)*.58;
    K*=.075*(.35+g.y);
  }
  P=vec3(x/z,(y-1.25)/z-${city ? ".105" : ".015"},0.);
  S=clamp(23./z,1.,8.);
  K*=smoothstep(1.,6.,z)*exp(-z*.04);
}`;
}
