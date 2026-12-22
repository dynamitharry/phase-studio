(function(){"use strict";function W(D){const m={SIM_RESOLUTION:96,DYE_RESOLUTION:384,DENSITY_DISSIPATION:1.15,VELOCITY_DISSIPATION:.52,PRESSURE:.78,PRESSURE_ITERATIONS:12,CURL:28,SPLAT_RADIUS:.17},{gl:e,ext:v}=I(D);if(!v.formatRGBA||!v.formatRG||!v.formatR)throw Error("Half float textures unavailable");function I(r){const i={alpha:!0,depth:!1,stencil:!1,antialias:!1,preserveDrawingBuffer:!1};let t=r.getContext("webgl2",i);const o=!!t;o||(t=r.getContext("webgl",i)||r.getContext("experimental-webgl",i));let f,s;o?(t.getExtension("EXT_color_buffer_float"),s=t.getExtension("OES_texture_float_linear")):(f=t.getExtension("OES_texture_half_float"),s=t.getExtension("OES_texture_half_float_linear")),t.clearColor(0,0,0,1);const n=o?t.HALF_FLOAT:f.HALF_FLOAT_OES;let c,l,x;return o?(c=d(t,t.RGBA16F,t.RGBA,n),l=d(t,t.RG16F,t.RG,n),x=d(t,t.R16F,t.RED,n)):(c=d(t,t.RGBA,t.RGBA,n),l=d(t,t.RGBA,t.RGBA,n),x=d(t,t.RGBA,t.RGBA,n)),{gl:t,ext:{formatRGBA:c,formatRG:l,formatR:x,halfFloatTexType:n,supportLinearFiltering:s}}}function d(r,i,t,o){if(!z(r,i,t,o))switch(i){case r.R16F:return d(r,r.RG16F,r.RG,o);case r.RG16F:return d(r,r.RGBA16F,r.RGBA,o);default:return null}return{internalFormat:i,format:t}}function z(r,i,t,o){let f=r.createTexture();r.bindTexture(r.TEXTURE_2D,f),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_MIN_FILTER,r.NEAREST),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_MAG_FILTER,r.NEAREST),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_WRAP_S,r.CLAMP_TO_EDGE),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_WRAP_T,r.CLAMP_TO_EDGE),r.texImage2D(r.TEXTURE_2D,0,i,4,4,0,t,o,null);let s=r.createFramebuffer();return r.bindFramebuffer(r.FRAMEBUFFER,s),r.framebufferTexture2D(r.FRAMEBUFFER,r.COLOR_ATTACHMENT0,r.TEXTURE_2D,f,0),r.checkFramebufferStatus(r.FRAMEBUFFER)==r.FRAMEBUFFER_COMPLETE}class R{constructor(i,t){this.uniforms={},this.program=j(i,t),this.uniforms=k(this.program)}bind(){e.useProgram(this.program)}}function j(r,i){let t=e.createProgram();if(e.attachShader(t,r),e.attachShader(t,i),e.linkProgram(t),!e.getProgramParameter(t,e.LINK_STATUS))throw new Error(e.getProgramInfoLog(t));return t}function k(r){let i=Object.create(null),t=e.getProgramParameter(r,e.ACTIVE_UNIFORMS);for(let o=0;o<t;o++){let f=e.getActiveUniform(r,o).name;i[f]=e.getUniformLocation(r,f)}return i}function T(r,i,t){i=K(i,t);const o=e.createShader(r);if(e.shaderSource(o,i),e.compileShader(o),!e.getShaderParameter(o,e.COMPILE_STATUS))throw new Error(e.getShaderInfoLog(o));return o}function K(r,i){if(i==null)return r;let t="";return i.forEach(o=>{t+="#define "+o+`
`}),t+r}const E=T(e.VERTEX_SHADER,`
    precision highp float;

    attribute vec2 aPosition;
    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform vec2 texelSize;

    void main () {
        vUv = aPosition * 0.5 + 0.5;
        vL = vUv - vec2(texelSize.x, 0.0);
        vR = vUv + vec2(texelSize.x, 0.0);
        vT = vUv + vec2(0.0, texelSize.y);
        vB = vUv - vec2(0.0, texelSize.y);
        gl_Position = vec4(aPosition, 0.0, 1.0);
    }
`),q=T(e.FRAGMENT_SHADER,`
    precision mediump float;
    precision mediump sampler2D;

    varying highp vec2 vUv;
    uniform sampler2D uTexture;
    uniform float value;

    void main () {
        gl_FragColor = value * texture2D(uTexture, vUv);
    }
`),J=`
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform sampler2D uTexture;
    uniform sampler2D uBloom;
    uniform sampler2D uSunrays;
    uniform sampler2D uDithering;
    uniform vec2 ditherScale;
    uniform vec2 texelSize;

    vec3 linearToGamma (vec3 color) {
        color = max(color, vec3(0));
        return max(1.055 * pow(color, vec3(0.416666667)) - 0.055, vec3(0));
    }

    void main () {
        vec3 c = texture2D(uTexture, vUv).rgb;

    #ifdef SHADING
        vec3 lc = texture2D(uTexture, vL).rgb;
        vec3 rc = texture2D(uTexture, vR).rgb;
        vec3 tc = texture2D(uTexture, vT).rgb;
        vec3 bc = texture2D(uTexture, vB).rgb;

        float dx = length(rc) - length(lc);
        float dy = length(tc) - length(bc);

        vec3 n = normalize(vec3(dx, dy, length(texelSize)));
        vec3 l = vec3(0.0, 0.0, 1.0);

        float diffuse = clamp(dot(n, l) + 0.7, 0.7, 1.0);
        c *= diffuse;
    #endif
        c=pow(1.0-exp(-2.7*max(c,vec3(0.0))),vec3(0.70));
        gl_FragColor=vec4(c,1.0);
    }
`,Q=T(e.FRAGMENT_SHADER,`
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uTarget;
    uniform float aspectRatio;
    uniform vec3 color;
    uniform vec2 point;
    uniform float radius;

    void main () {
        vec2 p = vUv - point.xy;
        p.x *= aspectRatio;
        vec3 splat = exp(-dot(p, p) / radius) * color;
        vec3 base = texture2D(uTarget, vUv).xyz;
        gl_FragColor = vec4(base + splat, 1.0);
    }
`),Z=T(e.FRAGMENT_SHADER,`
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uVelocity;
    uniform sampler2D uSource;
    uniform vec2 texelSize;
    uniform vec2 dyeTexelSize;
    uniform float dt;
    uniform float dissipation;

    vec4 bilerp (sampler2D sam, vec2 uv, vec2 tsize) {
        vec2 st = uv / tsize - 0.5;

        vec2 iuv = floor(st);
        vec2 fuv = fract(st);

        vec4 a = texture2D(sam, (iuv + vec2(0.5, 0.5)) * tsize);
        vec4 b = texture2D(sam, (iuv + vec2(1.5, 0.5)) * tsize);
        vec4 c = texture2D(sam, (iuv + vec2(0.5, 1.5)) * tsize);
        vec4 d = texture2D(sam, (iuv + vec2(1.5, 1.5)) * tsize);

        return mix(mix(a, b, fuv.x), mix(c, d, fuv.x), fuv.y);
    }

    void main () {
    #ifdef MANUAL_FILTERING
        vec2 coord = vUv - dt * bilerp(uVelocity, vUv, texelSize).xy * texelSize;
        vec4 result = bilerp(uSource, coord, dyeTexelSize);
    #else
        vec2 coord = vUv - dt * texture2D(uVelocity, vUv).xy * texelSize;
        vec4 result = texture2D(uSource, coord);
    #endif
        float decay = 1.0 + dissipation * dt;
        gl_FragColor = result / decay;
    }`,v.supportLinearFiltering?null:["MANUAL_FILTERING"]),$=T(e.FRAGMENT_SHADER,`
    precision mediump float;
    precision mediump sampler2D;

    varying highp vec2 vUv;
    varying highp vec2 vL;
    varying highp vec2 vR;
    varying highp vec2 vT;
    varying highp vec2 vB;
    uniform sampler2D uVelocity;

    void main () {
        float L = texture2D(uVelocity, vL).x;
        float R = texture2D(uVelocity, vR).x;
        float T = texture2D(uVelocity, vT).y;
        float B = texture2D(uVelocity, vB).y;

        vec2 C = texture2D(uVelocity, vUv).xy;
        if (vL.x < 0.0) { L = -C.x; }
        if (vR.x > 1.0) { R = -C.x; }
        if (vT.y > 1.0) { T = -C.y; }
        if (vB.y < 0.0) { B = -C.y; }

        float div = 0.5 * (R - L + T - B);
        gl_FragColor = vec4(div, 0.0, 0.0, 1.0);
    }
`),ee=T(e.FRAGMENT_SHADER,`
    precision mediump float;
    precision mediump sampler2D;

    varying highp vec2 vUv;
    varying highp vec2 vL;
    varying highp vec2 vR;
    varying highp vec2 vT;
    varying highp vec2 vB;
    uniform sampler2D uVelocity;

    void main () {
        float L = texture2D(uVelocity, vL).y;
        float R = texture2D(uVelocity, vR).y;
        float T = texture2D(uVelocity, vT).x;
        float B = texture2D(uVelocity, vB).x;
        float vorticity = R - L - T + B;
        gl_FragColor = vec4(0.5 * vorticity, 0.0, 0.0, 1.0);
    }
`),re=T(e.FRAGMENT_SHADER,`
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform sampler2D uVelocity;
    uniform sampler2D uCurl;
    uniform float curl;
    uniform float dt;

    void main () {
        float L = texture2D(uCurl, vL).x;
        float R = texture2D(uCurl, vR).x;
        float T = texture2D(uCurl, vT).x;
        float B = texture2D(uCurl, vB).x;
        float C = texture2D(uCurl, vUv).x;

        vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
        force /= length(force) + 0.0001;
        force *= curl * C;
        force.y *= -1.0;

        vec2 velocity = texture2D(uVelocity, vUv).xy;
        velocity += force * dt;
        velocity = min(max(velocity, -1000.0), 1000.0);
        gl_FragColor = vec4(velocity, 0.0, 1.0);
    }
`),te=T(e.FRAGMENT_SHADER,`
    precision mediump float;
    precision mediump sampler2D;

    varying highp vec2 vUv;
    varying highp vec2 vL;
    varying highp vec2 vR;
    varying highp vec2 vT;
    varying highp vec2 vB;
    uniform sampler2D uPressure;
    uniform sampler2D uDivergence;

    void main () {
        float L = texture2D(uPressure, vL).x;
        float R = texture2D(uPressure, vR).x;
        float T = texture2D(uPressure, vT).x;
        float B = texture2D(uPressure, vB).x;
        float C = texture2D(uPressure, vUv).x;
        float divergence = texture2D(uDivergence, vUv).x;
        float pressure = (L + R + B + T - divergence) * 0.25;
        gl_FragColor = vec4(pressure, 0.0, 0.0, 1.0);
    }
`),ie=T(e.FRAGMENT_SHADER,`
    precision mediump float;
    precision mediump sampler2D;

    varying highp vec2 vUv;
    varying highp vec2 vL;
    varying highp vec2 vR;
    varying highp vec2 vT;
    varying highp vec2 vB;
    uniform sampler2D uPressure;
    uniform sampler2D uVelocity;

    void main () {
        float L = texture2D(uPressure, vL).x;
        float R = texture2D(uPressure, vR).x;
        float T = texture2D(uPressure, vT).x;
        float B = texture2D(uPressure, vB).x;
        vec2 velocity = texture2D(uVelocity, vUv).xy;
        velocity.xy -= vec2(R - L, T - B);
        gl_FragColor = vec4(velocity, 0.0, 1.0);
    }
`),h=(e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,-1,1,1,1,1,-1]),e.STATIC_DRAW),e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ELEMENT_ARRAY_BUFFER,new Uint16Array([0,1,2,0,2,3]),e.STATIC_DRAW),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0),e.enableVertexAttribArray(0),(r,i=!1)=>{r==null?(e.viewport(0,0,e.drawingBufferWidth,e.drawingBufferHeight),e.bindFramebuffer(e.FRAMEBUFFER,null)):(e.viewport(0,0,r.width,r.height),e.bindFramebuffer(e.FRAMEBUFFER,r.fbo)),i&&(e.clearColor(0,0,0,1),e.clear(e.COLOR_BUFFER_BIT)),e.drawElements(e.TRIANGLES,6,e.UNSIGNED_SHORT,0)});let u,a,U,b,p;const C=new R(E,q),y=new R(E,Q),g=new R(E,Z),M=new R(E,$),N=new R(E,ee),_=new R(E,re),w=new R(E,te),L=new R(E,ie),G=new R(E,T(e.FRAGMENT_SHADER,J,["SHADING"])),B=new R(E,T(e.FRAGMENT_SHADER,`
    precision highp float;
    precision highp sampler2D;
    varying vec2 vUv;
    uniform sampler2D source;
    uniform vec2 crop;
    uniform float gain;
    void main () {
      vec2 uv = (vUv - 0.5) * crop + 0.5;
      if (any(lessThan(uv,vec2(0.0))) || any(greaterThan(uv,vec2(1.0)))) {
        gl_FragColor = vec4(0.0);
        return;
      }
      gl_FragColor = texture2D(source, uv) * gain;
    }
  `));function X(r,i,t){const o=Math.min(i.width,i.height)/Math.min(r.width,r.height);B.bind(),e.uniform2f(B.uniforms.crop,i.width/(r.width*o),i.height/(r.height*o)),e.uniform1f(B.uniforms.gain,t?o:1),e.uniform1i(B.uniforms.source,r.read.attach(0)),h(i.read)}function V(){const r=Math.min(D.width,D.height);let i=H(Math.min(m.SIM_RESOLUTION,Math.max(48,Math.round(r*.42)))),t=H(Math.min(m.DYE_RESOLUTION,Math.max(96,r)));if(a?.width===i.width&&a.height===i.height&&u.width===t.width&&u.height===t.height)return;const o=u,f=a,s=u?[u.read,u.write,a.read,a.write,p.read,p.write,U,b]:[],n=v.halfFloatTexType,c=v.formatRGBA,l=v.formatRG,x=v.formatR,A=v.supportLinearFiltering?e.LINEAR:e.NEAREST;if(u=O(t.width,t.height,c.internalFormat,c.format,n,A),a=O(i.width,i.height,l.internalFormat,l.format,n,A),U=P(i.width,i.height,x.internalFormat,x.format,n,e.NEAREST),b=P(i.width,i.height,x.internalFormat,x.format,n,e.NEAREST),p=O(i.width,i.height,x.internalFormat,x.format,n,e.NEAREST),o){X(o,u,!1),X(f,a,!0);for(const Y of s)e.deleteFramebuffer(Y.fbo),e.deleteTexture(Y.texture)}}function P(r,i,t,o,f,s){e.activeTexture(e.TEXTURE0);let n=e.createTexture();e.bindTexture(e.TEXTURE_2D,n),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,s),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,s),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texImage2D(e.TEXTURE_2D,0,t,r,i,0,o,f,null);let c=e.createFramebuffer();e.bindFramebuffer(e.FRAMEBUFFER,c),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,n,0),e.viewport(0,0,r,i),e.clear(e.COLOR_BUFFER_BIT);let l=1/r,x=1/i;return{texture:n,fbo:c,width:r,height:i,texelSizeX:l,texelSizeY:x,attach(A){return e.activeTexture(e.TEXTURE0+A),e.bindTexture(e.TEXTURE_2D,n),A}}}function O(r,i,t,o,f,s){let n=P(r,i,t,o,f,s),c=P(r,i,t,o,f,s);return{width:r,height:i,texelSizeX:n.texelSizeX,texelSizeY:n.texelSizeY,get read(){return n},set read(l){n=l},get write(){return c},set write(l){c=l},swap(){let l=n;n=c,c=l}}}function oe(r){e.disable(e.BLEND),N.bind(),e.uniform2f(N.uniforms.texelSize,a.texelSizeX,a.texelSizeY),e.uniform1i(N.uniforms.uVelocity,a.read.attach(0)),h(b),_.bind(),e.uniform2f(_.uniforms.texelSize,a.texelSizeX,a.texelSizeY),e.uniform1i(_.uniforms.uVelocity,a.read.attach(0)),e.uniform1i(_.uniforms.uCurl,b.attach(1)),e.uniform1f(_.uniforms.curl,m.CURL),e.uniform1f(_.uniforms.dt,r),h(a.write),a.swap(),M.bind(),e.uniform2f(M.uniforms.texelSize,a.texelSizeX,a.texelSizeY),e.uniform1i(M.uniforms.uVelocity,a.read.attach(0)),h(U),C.bind(),e.uniform1i(C.uniforms.uTexture,p.read.attach(0)),e.uniform1f(C.uniforms.value,m.PRESSURE),h(p.write),p.swap(),w.bind(),e.uniform2f(w.uniforms.texelSize,a.texelSizeX,a.texelSizeY),e.uniform1i(w.uniforms.uDivergence,U.attach(0));for(let t=0;t<m.PRESSURE_ITERATIONS;t++)e.uniform1i(w.uniforms.uPressure,p.read.attach(1)),h(p.write),p.swap();L.bind(),e.uniform2f(L.uniforms.texelSize,a.texelSizeX,a.texelSizeY),e.uniform1i(L.uniforms.uPressure,p.read.attach(0)),e.uniform1i(L.uniforms.uVelocity,a.read.attach(1)),h(a.write),a.swap(),g.bind(),e.uniform2f(g.uniforms.texelSize,a.texelSizeX,a.texelSizeY),v.supportLinearFiltering||e.uniform2f(g.uniforms.dyeTexelSize,a.texelSizeX,a.texelSizeY);let i=a.read.attach(0);e.uniform1i(g.uniforms.uVelocity,i),e.uniform1i(g.uniforms.uSource,i),e.uniform1f(g.uniforms.dt,r),e.uniform1f(g.uniforms.dissipation,m.VELOCITY_DISSIPATION),h(a.write),a.swap(),v.supportLinearFiltering||e.uniform2f(g.uniforms.dyeTexelSize,u.texelSizeX,u.texelSizeY),e.uniform1i(g.uniforms.uVelocity,a.read.attach(0)),e.uniform1i(g.uniforms.uSource,u.read.attach(1)),e.uniform1f(g.uniforms.dissipation,m.DENSITY_DISSIPATION),h(u.write),u.swap()}function ae(r,i,t,o,f){y.bind(),e.uniform1i(y.uniforms.uTarget,a.read.attach(0)),e.uniform1f(y.uniforms.aspectRatio,D.width/D.height),e.uniform2f(y.uniforms.point,r,i),e.uniform3f(y.uniforms.color,t,o,0),e.uniform1f(y.uniforms.radius,ne(m.SPLAT_RADIUS/100)),h(a.write),a.swap(),e.uniform1i(y.uniforms.uTarget,u.read.attach(0)),e.uniform3f(y.uniforms.color,f.r,f.g,f.b),h(u.write),u.swap()}function ne(r){let i=D.width/D.height;return i>1&&(r*=i),r}function H(r){let i=e.drawingBufferWidth/e.drawingBufferHeight;i<1&&(i=1/i),r=Math.min(r,960/i);let t=Math.round(r),o=Math.round(r*i);return e.drawingBufferWidth>e.drawingBufferHeight?{width:o,height:t}:{width:t,height:o}}return V(),{splat:ae,resize:V,advance(r){r>0&&oe(r),G.bind(),e.uniform2f(G.uniforms.texelSize,1/u.width,1/u.height),e.uniform1i(G.uniforms.uTexture,u.read.attach(0)),h(null)},dispose(){e.getExtension("WEBGL_lose_context")?.loseContext()}}}let S,F;self.onmessage=({data:D})=>{try{const{width:m,height:e,dt:v,jets:I}=D;S?(S.width!==m||S.height!==e)&&(S.width=m,S.height=e,F.resize()):(S=new OffscreenCanvas(m,e),F=W(S),S.addEventListener("webglcontextlost",()=>self.postMessage(null)));for(const z of I)F.splat(...z);F.advance(v);const d=S.transferToImageBitmap();self.postMessage(d,{transfer:[d]})}catch{self.postMessage(null)}}})();
