(() => {
  const hero = document.querySelector('.hero');
  const box = hero.querySelector('.black-hole') || hero;
  const old = document.getElementById('binary-hole');
  if (old) old.style.display = 'none';
  const oldTitle = hero.querySelector('.hero-center');
  if (oldTitle) oldTitle.style.opacity = '0';
  box.style.filter = 'none';

  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  box.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const TILT = 0.16;
  const TIMES = {gather:3, star:4.2, boom:5.5, settle:9.5};
  const LAYERS = [
    {disk:900, halo:600, r:[1.15,1.9], h:[1.08,1.3], speed:[0.10,0.12]},
    {disk:550, halo:300, r:[1.9,2.8], h:[1.3,1.55], speed:[0.15,0.50]},
    {disk:300, halo:120, r:[2.8,3.8], h:[1.55,1.85], speed:[0.65,0.80]}
  ];

  const rand = (a,b) => a + Math.random()*(b-a);
  const clamp = v => Math.max(0, Math.min(1, v));
  const ease = k => k<.5 ? 4*k*k*k : 1-Math.pow(-2*k+2,3)/2;
  let W, H, R, glyphs, particles = [];

  function makeGlyph(ch, size, dpr){
    const g = document.createElement('canvas');
    g.width = g.height = Math.ceil(size*1.4*dpr);
    const x = g.getContext('2d');
    x.scale(dpr,dpr);
    x.fillStyle = '#fff';
    x.font = `${size}px "Courier New", monospace`;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(ch, size*.7, size*.7);
    return g;
  }

  function resize(){
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = document.querySelector('.hero').clientWidth;
    H = document.querySelector('.hero').clientHeight;
    canvas.width = W*dpr; canvas.height = H*dpr;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    R = Math.min(W/8, H/6.5);
    const size = Math.max(7, R*.11);
    glyphs = {size:size*1.4, img:[makeGlyph('0',size,dpr), makeGlyph('1',size,dpr)]};
  }

  function build(){
    const density = innerWidth < 700 ? .8 : 1.35;
    particles = [];
    LAYERS.forEach(L => ['disk','halo'].forEach(type => {
      for(let i=0; i<L[type]*density; i++){
        const range = type==='disk' ? L.r : L.h;
        particles.push({
          type,
          r: rand(...range),
          a: rand(0, Math.PI*2),
          speed: rand(...L.speed),
          alpha: rand(.35,1),
          flip: rand(1,4), phase: rand(0,2),
          sx: rand(-.5,.5), sy: rand(-.5,.5),
          sa: rand(0,Math.PI*2), sr: Math.sqrt(Math.random()),
          burst: rand(2,6)
        });
      }
    }));
  }

  function orbit(p, t){
    const a = p.a + t*p.speed;
    const s = Math.sin(a), c = Math.cos(a);
    if(p.type === 'disk')
      return {x:c*p.r*R, y:s*p.r*R*TILT, front:s>0, alpha:p.alpha};
    const r = s<0 ? p.r : 1.03 + (p.r-1.03)*.35;
    return {x:c*r*R, y:s*r*R, front:false, alpha:p.alpha*(s<0 ? 1 : .55)};
  }

  function position(p, t){
    const starA = p.sa + t*1.2;
    const star = {x:Math.cos(starA)*p.sr*R*.9, y:Math.sin(starA)*p.sr*R*.9};
    if(t < TIMES.gather){
      const k = ease(t/TIMES.gather);
      return {x:p.sx*W*(1-k)+star.x*k, y:p.sy*H*(1-k)+star.y*k, alpha:p.alpha};
    }
    if(t < TIMES.star){
      const pulse = 1 + .12*Math.sin((t-TIMES.gather)*14);
      return {x:star.x*pulse, y:star.y*pulse, alpha:1};
    }
    const bx = Math.cos(p.sa)*p.burst*R, by = Math.sin(p.sa)*p.burst*R;
    if(t < TIMES.boom){
      const k = 1 - Math.pow(1-(t-TIMES.star)/(TIMES.boom-TIMES.star), 3);
      const s0 = 1 + .12*Math.sin((TIMES.star-TIMES.gather)*14);
      return {x:star.x*s0*(1-k)+bx*k, y:star.y*s0*(1-k)+by*k, alpha:p.alpha};
    }
    const o = orbit(p, t);
    if(t >= TIMES.settle) return o;
    const k = ease((t-TIMES.boom)/(TIMES.settle-TIMES.boom));
    const turn = 2.5, cb = Math.cos(-turn), sb = Math.sin(-turn);
    const x = (bx*cb - by*sb)*(1-k) + o.x*k;
    const y = (bx*sb + by*cb)*(1-k) + o.y*k;
    const ct = Math.cos(turn*(1-k)), st = Math.sin(turn*(1-k));
    return {x:x*ct-y*st, y:x*st+y*ct, front:o.front, alpha:o.alpha};
  }

  function draw(p, q, t){
    const bit = Math.floor(t*p.flip + p.phase) & 1;
    ctx.globalAlpha = q.alpha;
    ctx.drawImage(glyphs.img[bit], W/2+q.x-glyphs.size/2, H/2+q.y-glyphs.size/2, glyphs.size, glyphs.size);
  }

  const skipIntro = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let start = null;

  function frame(now){
    if(start === null) start = now - (skipIntro ? TIMES.settle*1000 : 0);
    const t = (now - start)/1000;

    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,.4)';
    ctx.fillRect(0,0,W,H);

    const front = [];
    for(const p of particles){
      const q = position(p, t);
      if(q.front) front.push([p,q]); else draw(p,q,t);
    }

    const hole = ease(clamp((t-TIMES.boom)/2.5));
    if(hole > 0){
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.arc(W/2, H/2, R*hole, 0, Math.PI*2); ctx.fill();
    }
    for(const [p,q] of front) draw(p,q,t);

    const flash = t >= TIMES.star ? 1-(t-TIMES.star)/.6 : 0;
    if(flash > 0){
      const g = ctx.createRadialGradient(W/2,H/2,0,W/2,H/2,R*4);
      g.addColorStop(0, `rgba(255,255,255,${flash})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
    }
    requestAnimationFrame(frame);
  }

  addEventListener('resize', resize);
  resize(); build();
  requestAnimationFrame(frame);
})();

(() => {
  const TITLE = 'ob_xesión';
  const TOP = 0.15;
  const BEGIN = 5.5, DONE = 9.5;

  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5';
  cv.setAttribute('role','img'); cv.setAttribute('aria-label', TITLE);
  const hero = document.querySelector('.hero');
  (hero.querySelector('.black-hole') || hero).appendChild(cv);
  const c = cv.getContext('2d');
  const rand = (a,b) => a + Math.random()*(b-a);
  const clamp = v => Math.max(0, Math.min(1, v));
  let W, H, R, step, dots, fall, join, feed, solid, digits;

  function build(){
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = document.querySelector('.hero').clientWidth;
    H = document.querySelector('.hero').clientHeight;
    R = Math.min(W/8, H/6.5);
    cv.width = W*dpr; cv.height = H*dpr; c.setTransform(dpr,0,0,dpr,0,0);

    let lines = [TITLE];
    const words = TITLE.split(' ');
    if(W < 700 && words.length > 1 && TITLE.length > 10){
      const m = Math.ceil(words.length/2);
      lines = [words.slice(0,m).join(' '), words.slice(m).join(' ')];
    }

    solid = document.createElement('canvas'); solid.width = W; solid.height = H;
    const s = solid.getContext('2d', {willReadFrequently:true});
    const font = n => `900 ${n}px "Arial Black", Arial, sans-serif`;
    s.font = font(100);
    const widest = Math.max(...lines.map(l => s.measureText(l).width));
    const size = Math.min(100*W*.92/widest, H*.11, 140);
    s.font = font(size); s.textAlign = 'center'; s.textBaseline = 'middle'; s.fillStyle = '#fff';
    lines.forEach((l,i) => s.fillText(l, W/2, H*TOP + i*size*1.1));

    step = Math.max(3, Math.round(size/21));
    const px = s.getImageData(0,0,W,H).data;
    dots = [];
    for(let y=0; y<H; y+=step) for(let x=0; x<W; x+=step)
      if(px[(y*W+x)*4+3] > 128) dots.push({x, y, delay:rand(0,.45), a:rand(0,7), p:rand(0,2)});

    const pick = () => dots[Math.floor(Math.random()*dots.length)] || {x:W/2, y:H*TOP};
    const stream = n => Array.from({length:n}, () =>
      ({d:pick(), phase:Math.random(), speed:rand(.12,.3), a:rand(0,7), far:rand(.35,.7), p:rand(0,2)}));
    const more = W < 700 ? .6 : 1;
    fall = stream(350*more);
    join = stream(350*more);
    feed = stream(450*more);

    digits = ['0','1'].map(ch => {
      const g = document.createElement('canvas'), n = step*2;
      g.width = g.height = n*dpr;
      const x = g.getContext('2d'); x.scale(dpr,dpr);
      x.font = `bold ${step*1.7}px monospace`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = '#fff'; x.fillText(ch, step, step);
      return g;
    });
  }

  function put(x, y, alpha, t, p){
    c.globalAlpha = alpha;
    c.drawImage(digits[Math.floor(t*2+p)&1], x-step, y-step, step*2, step*2);
  }

  function spiral(x, y, k){
    const dx = x-W/2, dy = y-H/2;
    const r = Math.hypot(dx,dy)*(1-k) + R*k;
    const a = Math.atan2(dy,dx) + k*k*2.5;
    return [W/2 + Math.cos(a)*r, H/2 + Math.sin(a)*r];
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let start = null;
  function frame(now){
    if(start === null) start = now - (still ? DONE*1000 : 0);
    const t = (now-start)/1000;
    c.clearRect(0,0,W,H);
    const all = clamp((t-BEGIN)/(DONE-BEGIN));

    if(t > BEGIN){
      for(const d of dots){
        const k = clamp((all-d.delay)/.55), e = 1-Math.pow(1-k,3);
        const sx = W/2 + Math.cos(d.a)*R*1.4, sy = H/2 + Math.sin(d.a)*R*.5;
        const swirl = Math.sin(k*Math.PI)*R;
        put(sx+(d.x-sx)*e + Math.cos(d.a+t)*swirl,
            sy+(d.y-sy)*e + Math.sin(d.a+t)*swirl, k ? .95 : 0, t, d.p);
      }
      c.globalAlpha = .22*clamp((all-.7)/.3);
      c.drawImage(solid, 0, 0);
    }

    const fade = clamp((t-DONE+1)/2);
    if(fade > 0) for(let i=0; i<fall.length+join.length+feed.length; i++){
      const type = i < fall.length ? 0 : i < fall.length+join.length ? 1 : 2;
      const q = type===0 ? fall[i] : type===1 ? join[i-fall.length] : feed[i-fall.length-join.length];
      const k = (t*q.speed + q.phase) % 1;
      const alpha = Math.sin(k*Math.PI)*fade*.8;
      const fx = Math.cos(q.a)*Math.max(W,H)*q.far, fy = Math.sin(q.a)*Math.max(W,H)*q.far;
      let x, y;
      if(type===0) [x,y] = spiral(q.d.x, q.d.y, k*k);
      else if(type===1){
        const e = 1-(1-k)*(1-k);
        x = q.d.x + fx*.4*(1-e); y = q.d.y + fy*.4*(1-e);
      } else [x,y] = spiral(W/2+fx, H/2+fy, k);
      put(x, y, alpha, t, q.p);
    }
    requestAnimationFrame(frame);
  }

  addEventListener('resize', build);
  build();
  requestAnimationFrame(frame);
})();
