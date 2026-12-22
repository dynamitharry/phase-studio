// Both worlds share atmospheric perspective. Everything closer than the
// skyline is projected in world units, including the point-light pass.
const atmosphere = `
float line(float x,float w,float aa){return 1.-smoothstep(w,w+aa,abs(x));}
vec3 sky(vec2 p,float t){
  float y=max(p.y,0.);
  vec3 mist=mix(B,C,.52);
  vec3 col=mix(A*.009,mist*(city?.37:.56),exp(-3.9*y));
  if(!city){
    vec2 m=p-vec2(.55+.03*sin(.07*t),.425);
    float d=length(m);
    float cloud=noise(vec3(p*vec2(2.,16.)+vec2(.009*t,0),3.));
    cloud+=.38*noise(vec3(p*vec2(7.,46.)+vec2(.023*t,0),7.));
    col+=B*(.37*exp(-3.5*d)+.46*exp(-9.*d));
    if(d<.226){
      float rock=noise(vec3(m*18.,1.))+.38*noise(vec3(m*54.,2.));
      col+=mix(B,vec3(1),.47)*(1.75-rock)*(1.-smoothstep(.22,.226,d));
    }
    col+=stars(p,86.)*smoothstep(.23,.27,d)*.58;
    col*=1.-.81*smoothstep(.55,1.19,cloud);
    float ridge=.11+.06*sin(5.*p.x)+.16*noise(vec3(p.x*4.,1.,0.))+.034*noise(vec3(p.x*33.,3.,1.));
    if(y<ridge)col=mix(col,mist*.075,.81);
  }
  for(int j=0;j<3;j++){
    float layer=float(j),x=p.x*(25.-layer*6.)+layer*7.+t*.046;
    float id=floor(x);
    float r=hash(vec3(id,layer,12.));
    float top=(.032+(.18-.046*layer)*r*r)*(city?3.:1.);
    if(y<top){
      vec2 uv=vec2(fract(x)*7.,y*164.);
      vec2 cell=fract(uv);
      float win=step(.51,cell.x)*step(.6,cell.y)*step(.6,hash(vec3(floor(uv),id)));
      col=mist*(.16-.069*layer)+mix(B,C,r)*win*(.23+.46*air);
    }
    if(r>.79&&y>=top&&y<top+.044){
      float a=abs(fract(x)-.5);
      if(a<.018)col*=.24;
      col+=C*exp(-a*44.-abs(y-top-.041)*500.)*3.;
    }
  }
  return col;
}
`;

// Shared by lamp geometry and body silhouettes, so tail lights never slide.
const vehicles = `
float carDepth(float row,float side){
  return mod(row*14.+4.+h1(375.+row)*5.-T*4.4*(side<0.?1.54:.29),98.)+1.;
}
float lane(float row,float side){return side*(3.55+.24*sin(row*7.));}
`;

const bridge =
  vehicles +
  `
vec3 traffic(vec2 p,vec3 col){
  float side=sign(p.x);
  // Only test rays inside the traffic lanes.
  if(p.y>0.||abs(p.x)<.024||-p.y>abs(p.x)*.59)return col;
  float nearest=100.;
  for(int j=0;j<7;j++){
    float row=float(j),z=carDepth(row,side);
    if(z>nearest||z<1.6)continue;
    vec2 q=vec2(abs(p.x*z-lane(row,side)),p.y*z+1.38);
    float h=.99+.22*h1(row+93.);
    float width=.89-.35*max(0.,q.y-.68);
    if(q.x>width||q.y>h||q.y<.11&&q.x<.61||q.y<.0)continue;
    nearest=z;
    vec3 lamp=side<0.?vec3(.69,.85,1.):mix(C,vec3(1.,.04,.015),.56);
    vec3 body=A*(.005+.023*step(.69,q.y));
    if(q.y>.76&&q.y<h-.045&&q.x<width-.078)body*=.18;
    float rim=max(line(q.x-width,.019,.016),line(q.y-h,.011,.018));
    body+=mix(A,lamp,.34)*(.14*rim+.095*line(q.y-.68,.014,.026));
    body+=lamp*step(.43,q.x)*step(q.x,.81)*line(q.y-.53,.041,.018)*1.8;
    if(side>0.)body+=lamp*(.56*line(q.y-.53,.009,.01)+.92*step(q.x,.24)*line(q.y-h+.07,.018,.012));
    if(q.x<.17&&abs(q.y-.31)<.054)body+=vec3(.15);
    col=mix(body,A*.15,1.-exp(-.027*z));
  }
  return col;
}

vec3 shade(vec2 p){
  float travel=T*4.4;
  p.y+=.072;
  float px=2./min(res.x,res.y);
  float z=1.38/max(.001,-p.y),x=abs(p.x)*z;
  float edge=6.7/max(.001,abs(p.x)), y=1.38+p.y*edge;
  float station=edge+travel;
  float u=fract((station+4.)/78.)-.5;
  float cable=3.4+64.*u*u;
  vec3 tint=p.x<0.?B:C;
  float grit=hash(vec3(floor(p*vec2(172.,780.)),0.));
  bool deck=p.y<0.&&x<6.7;
  vec3 col=vec3(0);
  if(!deck){
    col=sky(vec2(p.x,abs(p.y)),T);
    if(p.y<0.)col*=.08+.25*grit;
    float aa=px*edge;
    if(edge<200.){
      // Vertical suspenders and a pair of curving main cables.
      float hang=abs(fract(station/2.)-.5)*2.;
      if(y<cable && y>.72){
        col*=1.-.86*line(hang,.029,aa/max(.1,abs(p.x)));
        col+=tint*.045*line(hang,.007,aa);
      }
      float dist=abs(y-cable);
      col*=1.-.95*line(dist,.19,aa);
      col+=tint*line(dist-.13,.018,aa)*.64;
      if(y<.83&&y>-.5){
        col=A*(.009+.046*step(.91,fract(y*5.)));
        col+=tint*(line(y-.79,.017,aa)+.33*line(y-.19,.022,aa));
        col+=vec3(1.7)*line(hang,.046,aa)*line(y-.49,.04,aa);
      }
    }
    // Nearest portal plus the following two spans.
    for(int k=2;k>=0;k--){
      float depth=mod(74.-travel,78.)+78.*float(k);
      vec2 q=vec2(abs(p.x),p.y)*depth+vec2(0,1.38);
      float leg=6.94-.047*q.y;
      float d=abs(q.x-leg);
      if(depth<edge+2.&&q.y<21.&&q.y>-.6){
        float beam=min(abs(q.y-13.),abs(q.y-18.7));
        if(d<.74||(beam<.54&&q.x<leg)){
          float rib=step(.5,fract(q.x*4.));
          col=A*(.009+.034*rib)+tint*.095*step(.51,d)*step(.55,beam);
          col+=tint*(line(q.x-leg+.68,.024,px*depth)+line(beam-.48,.02,px*depth)*.45);
          col=mix(col,A*.18,1.-exp(-depth*.005));
        }
      }
    }
  }else{
    float along=z+travel;
    float aa=px*z;
    float tar=.48+.52*grit;
    col=(A*.011+B*.004)*tar;
    float dash=smoothstep(.41,.44,fract(along/7.));
    float paint=line(x-5.92,.048,aa)+line(x-1.96,.053,aa)*dash;
    paint+=.45*line(x-6.16,.038,aa);
    col+=mix(A,vec3(1),.55)*paint*tar*smoothstep(.004,.075,-p.y);
    col+=tint*.2*exp(-abs(x-5.2)*.94)*pow(.5+.5*cos(along*.6283),3.)*tar;
    col+=B*.105*grit*exp(-abs(p.x-.55)*7.-abs(p.y+.42)*3.);
    col+=A*.055*exp(-abs(p.y)*12.);
  }
  return traffic(p,col)+mix(B,C,.45)*.24*exp(-length(p*vec2(1.,2.))*7.)*(.6+bass);
}
`;

const district = `
// Intersect each city block's front and street-facing planes, nearest first.
vec3 shade(vec2 p){
  float travel=T*2.9;
  p.y-=.135;
  p.x+=.055*sin(T*.24);
  float sx=max(.0001,abs(p.x)), side=sign(p.x);
  float dist=180., height=0., face=0., id=0.;
  vec2 wall=vec2(0.);
  float block=floor(travel/9.);
  for(int k=0;k<12;k++){
    float b=block+float(k);
    vec3 r=h3(1337.+b*2.+side*.5+.5);
    float start=b*9.-travel;
    float nearX=4.8+4.4*r.y;
    float depth=max(start,nearX/sx);
    float roof=3.+r.x*r.x*29.;
    float y=depth*p.y+9.;
    // A lower tower can intersect the ray from above before its facade.
    if(roof<9. && p.y<0. && y>roof){
      float topZ=(roof-9.)/p.y;
      if(topZ<start+7.7){
        dist=topZ; face=2.; id=b*2.+side*.5+.5;
        wall=vec2(topZ*sx-nearX,topZ-start);
        break;
      }
    }
    if(depth>start+7.7 || y>roof || y<0.)continue;
    dist=depth; height=roof; id=b*2.+side*.5+.5;
    face=step(nearX/sx,start);
    wall=vec2(face>.5?depth*sx-nearX:depth-start,y);
    break;
  }
  vec3 mist=mix(B,C,.54)*(.044+.28*exp(-abs(p.y)*3.));
  vec3 col;
  if(dist<179.){
    vec3 r=h3(id+192.);
    vec3 neon=mix(B,C,step(.49,r.x));
    vec2 uv=wall*vec2(1.7+r.z,1.13);
    vec2 cell=fract(uv);
    float lit=hash(vec3(floor(uv),id));
    float row=hash(vec3(floor(uv.y),id,2.));
    float windows=step(.12,cell.x)*step(.22,cell.y)*step(cell.y,.87);
    float blinds=.45+.55*step(.32,fract(uv.y*8.));
    float dark=step(.48,lit*.63+row*.52);
    col=A*(.007+.014*face+.012*row);
    col+=mix(neon,vec3(1),.24)*windows*blinds*dark*(.034+.36*pow(lit,6.))*(.62+air);
    float trim=abs(fract(uv.y*.2)-.5);
    if(trim<.03)col*=.12;
    if(r.z>.5)col+=neon*line(trim,.003,.004)*.54;
    float top=height-wall.y;
    col+=neon*line(top-.13,.026,.07)*2.;
    col+=neon*line(wall.x-.15,.016,.028)*(.16+mid);
    // One large light box per facade, mounted above the rail line.
    vec2 uvSign=(wall-vec2(.5,6.+r.y*3.))/vec2(1.16+r.z,5.7);
    if(min(uvSign.x,uvSign.y)>0.&&max(uvSign.x,uvSign.y)<1.&&r.x>.15){
      vec2 a=uvSign*2.-1.;
      float frame=max(abs(a.x),abs(a.y));
      vec2 tile=vec2(a.x,fract(uvSign.y*4.)*2.-1.);
      float angle=floor(uvSign.y*4.)+floor(id);
      tile=rot(angle*PI*.25)*tile;
      float symbol=min(abs(length(tile)-.53),abs(tile.x));
      float channel=band(.12+.75*r.z);
      if(r.y<.34){
        // A light bank like a vertical spectrum equalizer.
        vec2 led=uvSign*vec2(8.,34.);
        float signal=band(.06+.88*floor(led.y)/34.);
        symbol=max(abs(fract(led.y)-.5)*.24,abs(a.x)-.77*signal);
      }else if(r.y<.69){
        symbol=min(abs(abs(tile.x)+abs(tile.y)-.62),abs(tile.y+.2));
      }else if(face>.5){
        float pulse=.34+.14*sin(7.*a.y-T*1.5);
        symbol=abs(length(vec2(a.x,a.y*3.))-pulse);
        symbol=min(symbol,abs(abs(a.y)-.61)+.024*floor(abs(a.x)*8.));
      }
      col=neon*(.048+2.*line(frame-.94,.014,.028)+(.67+channel*1.5)*line(symbol,.055,.055));
      col*=.78+.22*sin(wall.y*86.);
    }
    if(face>1.5){
      vec2 edge=min(wall,vec2(100.,7.7)-wall);
      vec2 panel=fract(wall*1.8);
      col=neon*(.026+.054*step(.06,min(panel.x,panel.y)));
      col+=neon*line(min(edge.x,edge.y)-.075,.035,.035);
    }
    col=mix(mist,col,exp(-dist*.036));
  }else if(p.y<0.){
    float z=-9./p.y,x=sx*z;
    float grit=hash(vec3(floor(p*vec2(210.,680.)),0.));
    col=mix(B,C,step(0.,p.x))*(.012+grit*.088)*exp(-abs(x-4.)*.43);
    col+=A*(.16*line(x-3.85,.04,.05)+.05*line(x-.11,.035,.04));
    col=mix(col,mist,1.-exp(-z*.018));
  }else col=mix(mist,sky(p,T),smoothstep(.0,.49,p.y));
  // Comms cables sag between the two sides of the street.
  float wireZ=mod(21.-travel,28.);
  if(wireZ<dist && wireZ>0.){
    vec2 q=p*wireZ;
    float sag=q.y-3.8-.026*q.x*q.x;
    float aa=wireZ*1.7/min(res.x,res.y);
    col*=1.-.77*line(min(abs(sag),abs(sag-.17)),.015,aa);
  }
  // Elevated crossing with a train moving across the gap.
  float bridgeZ=mod(33.-travel,54.);
  if(bridgeZ<dist && bridgeZ>0.){
    vec2 q=p*bridgeZ;
    if(q.y>1.8&&q.y<2.35){
      col=A*.018+B*line(q.y-1.88,.022,.03)*.9+C*line(q.y-2.27,.022,.03)*.46;
      if(fract(q.x*.64)<.1)col*=.22;
    }
    float car=q.x+T*4.;
    if(q.y>=2.35&&q.y<3.96&&fract(car/46.)<.75){
      col=A*.047+A*.14*line(q.y-3.9,.024,.016);
      if(fract(car/7.)>.025){
        col+=C*line(q.y-2.56,.042,.024)*1.5;
        if(q.y>2.91&&q.y<3.69&&fract(car*1.4)>.18)col+=mix(B,vec3(1),.35)*(.44+.42*mid)*(.21+.79*step(.35,fract(car/3.5)));
      }
    }
  }
  vec2 rain=vec2(p.x*211.+p.y*24.,p.y*3.+T*7.);
  float seed=hash(vec3(floor(rain),32.));
  col+=A*step(.89,seed)*line(fract(rain.x)-.5,.04,.14)*pow(fract(rain.y),5.)*(.14+.32*air);
  return col;
}
`;
export function street(city: boolean) {
  return (
    "const bool city=" + city + ";\n" + atmosphere + (city ? district : bridge)
  );
}
export function lights(city: boolean) {
  if (city)
    return `
void shape(float i){
  vec3 h=h3(i),g=h3(i+53000.);
  float side=h.x<.5?-1.:1., t=T*2.9;
  float row=floor(g.x*24.);
  float lane=side*(1.12+1.66*step(.5,h1(289.+row+side*25.)));
  float z=mod(row*6.+8.*h1(row+97.)-t*(side<0.?2.2:.49)+side*h.y*h.y*3.,144.)+1.;
  float x=lane+sign(g.z-.5)*.4;
  float y=.52;
  K=(side<0.?mix(B,vec3(1),.47):C)*(.28+bass)*pow(1.-h.y,2.);
  if(h.z<.3){y=-h.z*4.; x+=.44*(g.z-.5); K*=.12;}
  if(i<11000.){
    z=mod(row*5.5-t,132.)+.3;
    x=side*4.25;
    y=3.6;
    K=(side<0.?B:C)*(.37+air);
    if(h.y<.5){y*=-h.z;x+=g.z-.5;K*=.09;}
  }
  P=vec3(x/z-.055*sin(T*.24),(y-9.)/z+.135,0.);
  S=clamp(35./z,1.,6.);
  K*=exp(-z*.032);
}`;
  return (
    vehicles +
    `
void shape(float i){
  vec3 h=h3(i),g=h3(i+68000.);
  float side=h.x<.5?-1.:1.;
  float t=T*4.4, z,x,y;
  float wet=0.;
  if(i<9500.){
    z=mod(floor(g.x*108.)*1.44-t,155.52)+.1;
    x=side*6.7;
    float u=fract((z+t+4.)/78.)-.5;
    y=3.4+64.*u*u;
    float surge=hist(.09,min(z*.48,110.));
    K=(side<0.?B:C)*(.13+.44*air+1.6*surge*surge);
  }else if(i<33000.){
    float row=floor(g.x*12.);
    z=mod(row*10.-t,120.)+.3;
    x=side*5.94;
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
    z=carDepth(row,side);
    x=lane(row,side)+sign(h.z-.5)*.62;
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
  P=vec3(x/z,(y-1.38)/z-.072,0.);
  S=clamp(23./z,1.,8.);
  K*=smoothstep(1.,6.,z)*exp(-z*.04);
}`
  );
}
