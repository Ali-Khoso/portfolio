// Footer: big words meet on one line, small squares fill the screen, two figures turn on their chairs.
import { $, $$, clamp, lerp, seg, soft, inOut, reduced } from '../core/motion.js';
import { addScene, view } from '../core/scroll.js';

const VERTEX = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';

// Pass 1 works at one pixel per square: it ray-marches both figures and stores 0 (empty), .5 (body) or 1 (accent).
const FIGURES = `
precision highp float;
uniform vec2 grid; uniform vec4 a; uniform vec4 b; uniform float time; uniform vec2 look;
float cap(vec3 p, vec3 s, vec3 e, float r){ vec3 q=p-s, d=e-s; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r; }
float ell(vec3 p, vec3 r){ float k=length(p/r); return k*(k-1.)/length(p/(r*r)); }
float slab(vec3 p, vec3 h, float r){ vec3 q=abs(p)-h+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float melt(float x, float y, float k){ float h=clamp(.5+.5*(y-x)/k,0.,1.); return mix(y,x,h)-k*h*(1.-h); }
mat2 rot(float t){ float s=sin(t), c=cos(t); return mat2(c,-s,s,c); }
vec2 join(vec2 x, float d, float m){ return d<x.x ? vec2(d,m) : x; }

float chair(vec3 p){
  float d=slab(p-vec3(0.,.47,.02), vec3(.25,.05,.25), .045);
  vec3 q=p-vec3(0.,.86,-.29); q.yz=rot(-.13)*q.yz;
  d=min(d, slab(q, vec3(.22,.27,.04), .035));
  d=min(d, cap(p, vec3(0.,.46,-.18), vec3(0.,.68,-.31), .03));
  d=min(d, cap(p, vec3(0.,.12,0.), vec3(0.,.45,0.), .036));
  vec3 m=vec3(abs(p.x),p.yz);
  d=min(d, cap(m, vec3(.27,.48,-.02), vec3(.29,.68,-.04), .02));
  d=min(d, cap(m, vec3(.29,.69,-.13), vec3(.29,.69,.13), .03));
  float n=1.2566371, t=atan(p.z,p.x); t=mod(t+n*.5,n)-n*.5;
  vec3 s=vec3(cos(t)*length(p.xz), p.y, sin(t)*length(p.xz));
  d=min(d, cap(s, vec3(.02,.135,0.), vec3(.33,.085,0.), .026));
  return min(d, length(s-vec3(.34,.04,0.))-.042);
}
vec2 person(vec3 p){
  vec2 r=vec2(chair(p),.5);
  vec3 m=vec3(abs(p.x),p.yz);
  float body=melt(ell(p-vec3(0.,.72,-.07),vec3(.17,.25,.135)), ell(p-vec3(0.,.97,-.09),vec3(.205,.16,.125)), .09);
  body=min(body, cap(m, vec3(.185,1.02,-.08), vec3(.25,.79,-.02), .058));
  body=melt(body, cap(m, vec3(.09,.58,-.04), vec3(.13,.585,.36), .085), .03);
  body=min(body, cap(m, vec3(.13,.56,.38), vec3(.13,.2,.37), .06));
  r=join(r, body, .5);
  float skin=cap(m, vec3(.25,.78,-.01), vec3(.1,.715,.27), .043);
  skin=min(skin, cap(p, vec3(0.,1.08,-.08), vec3(0.,1.24,-.05), .05));
  skin=min(skin, ell(p-vec3(0.,1.335,-.03), vec3(.098,.135,.115)));
  skin=min(skin, cap(m, vec3(.13,.06,.36), vec3(.145,.05,.52), .055));
  r=join(r, skin, 1.);
  r=join(r, ell(p-vec3(0.,1.385,-.075), vec3(.122,.125,.13)), .5);
  float phones=min(cap(m, vec3(.11,1.33,-.04), vec3(.128,1.33,-.04), .046), abs(length(p.xy-vec2(0.,1.36))-.137)-.012);
  phones=max(phones, min(1., 1.28-p.y));
  r=join(r, max(phones, abs(p.z+.04)-.045), 1.);
  r=join(r, slab(p-vec3(0.,.69,.27), vec3(.17,.012,.115), .01), .5);
  vec3 l=p-vec3(0.,.80,.43); l.yz=rot(-.32)*l.yz;
  return join(r, slab(l, vec3(.17,.115,.01), .01), 1.);
}
vec2 robot(vec3 p){
  vec2 r=vec2(chair(p),.5);
  vec3 m=vec3(abs(p.x),p.yz);
  r=join(r, slab(p-vec3(0.,.83,-.08), vec3(.2,.235,.14), .06), .5);
  r=join(r, slab(p-vec3(0.,.88,.055), vec3(.115,.09,.02), .02), 1.);
  r=join(r, cap(p, vec3(0.,1.04,-.08), vec3(0.,1.16,-.07), .045), 1.);
  vec3 h=p-vec3(0.,1.29,-.05); h.xz=rot(.35*sin(time*.9))*h.xz;
  r=join(r, slab(h, vec3(.185,.135,.135), .055), .5);
  r=join(r, slab(h-vec3(0.,0.,.13), vec3(.135,.08,.02), .02), 1.);
  r=join(r, cap(h, vec3(-.21,0.,0.), vec3(.21,0.,0.), .045), 1.);
  r=join(r, cap(h, vec3(0.,.13,0.), vec3(0.,.24,0.), .016), .5);
  r=join(r, length(h-vec3(0.,.265,0.))-.042, 1.);
  r=join(r, length(m-vec3(.24,.99,-.08))-.075, 1.);
  float wave=.32*sin(time*3.4);
  vec3 elbow=vec3(.36,.86,.02), hand=elbow+vec3(.06+wave*.35,.3,.05);
  r=join(r, min(cap(p, vec3(.24,.99,-.08), elbow, .05), cap(p, elbow, hand, .045)), .5);
  r=join(r, length(p-hand-vec3(0.,.04,0.))-.068, 1.);
  r=join(r, min(cap(p, vec3(-.24,.99,-.08), vec3(-.31,.74,0.), .05), cap(p, vec3(-.31,.74,0.), vec3(-.16,.68,.27), .045)), .5);
  r=join(r, length(p-vec3(-.15,.69,.3))-.062, 1.);
  r=join(r, min(cap(m, vec3(.1,.6,-.02), vec3(.13,.59,.37), .075), cap(m, vec3(.13,.56,.38), vec3(.13,.18,.37), .055)), .5);
  return join(r, slab(m-vec3(.135,.06,.43), vec3(.075,.05,.125), .035), 1.);
}
float draw(vec2 cell, vec4 f, float who){
  vec2 uv=(cell-f.xy)/f.z;
  if(abs(uv.x)>.62||uv.y<-.04||uv.y>1.72) return 0.;
  vec3 ro=vec3(uv.x, uv.y, 3.), rd=vec3(0.,0.,-1.);
  float tilt=.1; ro.yz=vec2(ro.y*cos(tilt)+(ro.z)*sin(tilt), ro.z*cos(tilt)-(ro.y-.7)*sin(tilt)); rd.yz=vec2(-sin(tilt), -cos(tilt)); ro.y-=.0;
  float t=1.6;
  for(int i=0;i<56;i++){
    vec3 p=ro+rd*t; p.xz=rot(f.w)*p.xz;
    vec2 d=who<.5 ? person(p) : robot(p);
    if(d.x<.006) return d.y;
    t+=d.x*.92; if(t>4.6) break;
  }
  return 0.;
}
void main(){
  vec2 cell=gl_FragCoord.xy;
  gl_FragColor=vec4(max(draw(cell,a,0.), draw(cell,b,1.)),0.,0.,1.);
}`;

// Pass 2 paints the pattern: blue checks, plus signs on the figures, and the square-by-square reveal.
const PATTERN = `
precision highp float;
uniform sampler2D figures; uniform vec2 grid; uniform float cell; uniform vec2 size; uniform float fill;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){
  vec2 id=floor(gl_FragCoord.xy/cell), f=fract(gl_FragCoord.xy/cell);
  float level=id.y*cell/size.y;
  if(hash(id+.5) > fill*2.1-level*1.08) discard;
  float kind=texture2D(figures,(id+.5)/grid).r;
  vec2 q=abs(f-.5);
  vec3 colour=mix(vec3(.655,.784,.976), vec3(.741,.847,.988), mod(id.x+id.y,2.));
  if(kind>.75) colour=vec3(.976,.765,.671);
  else if(kind>.25) colour=mix(vec3(.667,.761,.667), vec3(.955,.965,.905), step(min(q.x,q.y),.13)*step(max(q.x,q.y),.37));
  gl_FragColor=vec4(colour,1.);
}`;

function program(gl, fragment) {
  const build = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const handle = gl.createProgram();
  gl.attachShader(handle, build(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(handle, build(gl.FRAGMENT_SHADER, fragment));
  gl.bindAttribLocation(handle, 0, 'p'); gl.linkProgram(handle);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(handle));
  return { handle, at: (name) => gl.getUniformLocation(handle, name) };
}

class Figures {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!gl) throw new Error('WebGL is not available');
    this.one = program(gl, FIGURES); this.two = program(gl, PATTERN);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.texture = gl.createTexture(); this.buffer = gl.createFramebuffer();
  }

  measure() {
    const { gl, canvas } = this, ratio = Math.min(devicePixelRatio || 1, 2), small = view.vw < 700, tall = small || (view.vw < 1100 && view.vh > view.vw);
    canvas.width = Math.round(canvas.clientWidth * ratio); canvas.height = Math.round(canvas.clientHeight * ratio);
    this.cell = Math.max(5, Math.round((small ? 6.5 : clamp(view.vw / 160, 6, 13)) * ratio));
    this.cols = Math.ceil(canvas.width / this.cell); this.rows = Math.ceil(canvas.height / this.cell);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.cols, this.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([key, value]) => gl.texParameteri(gl.TEXTURE_2D, key, value));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const { cols, rows } = this;
    // x, y (feet) and height of each figure, in squares.
    this.left = tall ? [cols * .27, rows * .545, rows * .205] : [cols * .134, rows * .12, Math.min(rows * .52, cols * .225)];
    this.right = tall ? [cols * .73, rows * .545, rows * .205] : [cols * .864, rows * .12, Math.min(rows * .52, cols * .225)];
  }

  draw(time, fill, turn) {
    const { gl, one, two, cols, rows, canvas } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.buffer);
    gl.viewport(0, 0, cols, rows);
    gl.useProgram(one.handle);
    gl.uniform2f(one.at('grid'), cols, rows); gl.uniform1f(one.at('time'), time);
    gl.uniform4f(one.at('a'), ...this.left, turn); gl.uniform4f(one.at('b'), ...this.right, -turn * .8 + .5);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(two.handle);
    gl.bindTexture(gl.TEXTURE_2D, this.texture); gl.uniform1i(two.at('figures'), 0);
    gl.uniform2f(two.at('grid'), cols, rows); gl.uniform2f(two.at('size'), canvas.width, canvas.height);
    gl.uniform1f(two.at('cell'), this.cell); gl.uniform1f(two.at('fill'), fill);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

export function initOutro() {
  const words = $$('#outroWords span'), line = $('#outroWords');
  const main = $('.outro-main'), foot = $('.outro-foot');
  const rise = [.62, .4, .78, .3];
  let figures = null;
  try { figures = new Figures($('#outroCanvas')); } catch (error) { console.info('Footer figures are off:', error.message); $('#outro').classList.add('plain'); }
  $('#year').textContent = new Date().getFullYear();
  addScene($('#outro'), {
    margin: .02,
    measure() { figures?.measure(); },
    update({ y, scene, vh, time }) {
      const q = (y - scene.top) / vh;
      const away = soft(seg(q, .84, 1.4));
      words.forEach((word, i) => { word.style.transform = `translateY(${rise[i] * vh * (1 - soft(seg(q, -.75, .42 + i * .04)))}px)`; });
      line.style.transform = `translateY(${-away * vh * .8}px)`;
      line.style.visibility = away >= 1 ? 'hidden' : '';
      const fill = seg(q, -.18, .95);
      if (fill > 0) figures?.draw(time, fill, reduced() ? .5 : time * .85 + q * .8);
      const open = inOut(seg(q, .94, 1.56)), under = inOut(seg(q, 1.46, 1.9));
      main.style.clipPath = `inset(0 0 ${(1 - open) * 100}% 0 round 1.6rem)`;
      main.style.visibility = open > 0 ? '' : 'hidden';
      foot.style.transform = `translateY(${(1 - under) * -40}%)`;
      foot.style.opacity = under; foot.style.visibility = under > 0 ? '' : 'hidden';
    },
  });
}
