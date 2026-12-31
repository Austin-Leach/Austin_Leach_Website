// Shared flower-only botanical animation & masking helpers.
// Strictly preserves original Austin Leach animations: NO fireflies, NO glows, NO halos, NO sparks, NO extra effects.
// Only draws the 5 illustrated purple/gold flowers + 2 dual-tone leaves and their natural separate falling petals.
window.BOTANICAL_FX = (() => {
  const D = window.BOTANICAL_DATA;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ss = (a, b, v) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); };
  const easeOutCubic = u => 1 - Math.pow(1 - clamp(u), 3);
  const easeOutBackSoft = u => {
    const t = clamp(u) - 1;
    return 1 + 1.45 * t * t * t + 0.45 * t * t;
  };

  let assetsPromise = null;
  let assets = null;

  function loadImg(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  function warm() {
    if (assets) return Promise.resolve(assets);
    if (!assetsPromise) {
      assetsPromise = Promise.all([
        loadImg(D.petalAtlas),
        loadImg(D.thornsMask),
        ...D.items.map(it => loadImg(it.src)),
      ]).then(([atlas, thornsMask, ...sprites]) => {
        // Pre-build a tight offscreen canvas for intact stem restoration (773x384 -> 1546x768)
        const mc = document.createElement('canvas');
        mc.width = thornsMask.width; mc.height = thornsMask.height;
        const mctx = mc.getContext('2d', { willReadFrequently: true });
        mctx.drawImage(thornsMask, 0, 0);
        const maskData = mctx.getImageData(0, 0, mc.width, mc.height);
        // Pre-compute per-flower working canvas for smooth petal-shedding masks during decay
        const work = sprites.map((img, i) => {
          const c = document.createElement('canvas');
          c.width = img.width; c.height = img.height;
          return { c, ctx: c.getContext('2d'), img, item: D.items[i] };
        });
        // Pre-build tinted "dried" petal atlas copy for natural drying on the dune
        const dried = document.createElement('canvas');
        dried.width = atlas.width; dried.height = atlas.height;
        const dctx = dried.getContext('2d');
        dctx.drawImage(atlas, 0, 0);
        const dd = dctx.getImageData(0, 0, dried.width, dried.height);
        for (let i = 0; i < dd.data.length; i += 4) {
          if (dd.data[i + 3] < 10) continue;
          const lum = 0.299 * dd.data[i] + 0.587 * dd.data[i + 1] + 0.114 * dd.data[i + 2];
          // Shift gently toward dried muted parchment/ash while preserving dark ink outlines
          dd.data[i] = Math.round(dd.data[i] * 0.45 + Math.min(185, lum * 0.92 + 12) * 0.55);
          dd.data[i + 1] = Math.round(dd.data[i + 1] * 0.45 + Math.min(172, lum * 0.85 + 8) * 0.55);
          dd.data[i + 2] = Math.round(dd.data[i + 2] * 0.45 + Math.min(148, lum * 0.72 + 6) * 0.55);
        }
        dctx.putImageData(dd, 0, 0);

        assets = {
          atlas, driedAtlas: dried, thornsMask, maskPixels: maskData.data,
          maskW: mc.width, maskH: mc.height, sprites, work,
        };
        return assets;
      });
    }
    return assetsPromise;
  }

  // Kick off background decode immediately so first frame is instant
  warm().catch(() => {});

  // Check if a logo-space coordinate (0..1546, 0..768) lies on an intact published black stem pixel
  function stemAlphaAtLogo(lx, ly) {
    if (!assets) return 0;
    const x = Math.round(lx * assets.maskW / D.width);
    const y = Math.round(ly * assets.maskH / D.height);
    if (x < 0 || y < 0 || x >= assets.maskW || y >= assets.maskH) return 0;
    return assets.maskPixels[(y * assets.maskW + x) * 4 + 3];
  }

  // Draw a single flower or leaf sprite anchored at its exact stem pivot with natural unfurl motion.
  // logoX, logoY: top-left of the 1546x768 artwork in ctx units; kX, kY: scale factors (artwork px -> ctx units).
  function drawUnfurlItem(ctx, item, img, t, logoX, logoY, kX, kY) {
    const start = item.openAt - (item.type === 'leaf' ? 0.14 : 0.12);
    const dur = item.type === 'leaf' ? 1.05 : 0.92;
    const raw = (t - start) / dur;
    if (raw <= 0) return;

    const px = logoX + item.pivotX * kX;
    const py = logoY + item.pivotY * kY;
    const ox = (item.x - item.pivotX) * kX;
    const oy = (item.y - item.pivotY) * kY;
    const dw = item.w * kX;
    const dh = item.h * kY;

    if (raw >= 1) {
      ctx.drawImage(img, px + ox, py + oy, dw, dh);
      return;
    }

    const u = clamp(raw);
    const ease = easeOutCubic(u);
    const settle = easeOutBackSoft(clamp((u - 0.15) / 0.85));

    ctx.save();
    ctx.translate(px, py);

    if (item.type === 'leaf') {
      // Natural leaf unfurl: starts furled/drooping near the stem petiole, extends smoothly along its axis and flattens out
      const side = item.name.includes('left') ? 1 : -1;
      const rot = side * -0.48 * (1 - ease) + Math.sin(u * Math.PI) * side * 0.06;
      const sx = 0.08 + 0.92 * ease;
      const sy = 0.28 + 0.72 * Math.pow(ease, 0.78);
      ctx.rotate(rot);
      ctx.scale(sx, sy);
      // Clip reveal sweeping outward from petiole to leaf tip
      const reveal = Math.min(1, 0.18 + ease * 0.95);
      if (side > 0) {
        ctx.beginPath();
        ctx.rect(ox - 2, oy - 2, (dw + 4) * reveal, dh + 4);
        ctx.clip();
      } else {
        const wVis = (dw + 4) * reveal;
        ctx.beginPath();
        ctx.rect(ox + dw + 2 - wVis, oy - 2, wVis, dh + 4);
        ctx.clip();
      }
      ctx.globalAlpha = ss(0, 0.2, u);
      ctx.drawImage(img, ox, oy, dw, dh);
    } else if (item.shape === 'lily') {
      // Lily unfurl: rises softly from its stem throat, gently opening from slightly closed angle
      const side = item.name.includes('left') ? 1 : -1;
      const rot = side * 0.26 * (1 - ease) + Math.sin(u * Math.PI) * side * 0.04;
      const lengthScale = 0.12 + 0.88 * (0.65 * ease + 0.35 * settle);
      const widthScale = 0.22 + 0.78 * Math.pow(ease, 0.72);
      ctx.rotate(rot);
      ctx.scale(lengthScale, widthScale);
      ctx.globalAlpha = ss(0, 0.16, u);
      ctx.drawImage(img, ox, oy, dw, dh);
    } else {
      // Rosette unfurl: emerges cleanly from center bud with soft natural rotation settle (no rubbery bounce)
      const rot = -0.32 * (1 - ease);
      const s = 0.10 + 0.90 * (0.68 * ease + 0.32 * settle);
      ctx.rotate(rot);
      ctx.scale(s, s);
      ctx.globalAlpha = ss(0, 0.16, u);
      ctx.drawImage(img, ox, oy, dw, dh);
    }

    ctx.restore();
  }

  const violetInk = ['#c281ff', '#af65f4', '#e2baff', '#ba88fa'];
  // Each tuft gathers into a growing petal or scatters from its release point.
  function petalDust(ctx, x, y, age, seed, falling) {
    if (age < 0 || age > 1.23) return;
    const opacity = ctx.globalAlpha;
    for (let j = 0; j < (falling ? 11 : 9); j++) {
      const u = (age - ((j * 7 + seed) % 11) * .019) /
        (falling ? .79 + .06 * (j % 5) : .57 + .052 * (j % 4));
      if (u <= 0 || u >= 1) continue;
      const angle = j * 2.4 + seed * 1.79 + .48 * u;
      const radius = (falling ? 6 + 32 * (1 - (1-u)**2) : 4 + 57 * (1-u)**1.5)
        * (.57 + .12 * ((seed + j) % 5));
      ctx.globalAlpha = opacity * ss(0,.15,u) * (1-ss(.54,1,u));
      ctx.fillStyle = violetInk[(seed+j) % 4];
      ctx.beginPath();
      ctx.arc(x + Math.cos(angle)*radius,
        y + Math.sin(angle)*radius*.82 + (falling ? 69*u*u : -13*(1-u)),
        (1.65 + .58 * (j % 3)) * (1-.33*u), 0, Math.PI*2);
      ctx.fill();
    }
    ctx.globalAlpha = opacity;
  }

  // Forward bloom pass (used by desktop WebGL overlay, recorded forward.webm fallback, and portrait phone)
  function drawForward(ctx, t, logoX, logoY, kX, kY, violet = false) {
    if (!assets) return;
    if (t < 4.25) return;
    for (let i = 0; i < D.items.length; i++) {
      drawUnfurlItem(ctx, D.items[i], assets.sprites[i], t, logoX, logoY, kX, kY);
      const flower = D.items[i];
      if (!violet || flower.type !== 'flower') continue;
      const age = t - flower.openAt + .21;
      if (age < 0 || age > 1.23) continue;
      ctx.save();
      ctx.translate(logoX + flower.cx * kX, logoY + flower.cy * kY);
      ctx.scale(kX, kY);
      const spread = easeOutCubic((age-.09)/.92);
      for (const [n,p] of flower.petals.entries()) {
        petalDust(ctx, (flower.x+p.sx*flower.w-flower.cx)*spread,
          (flower.y+p.sy*flower.h-flower.cy)*spread, age-n*.045, i*5+n, false);
      }
      ctx.restore();
    }
  }

  // Progressive petal-shedding sprite draw during reverse decay:
  // Keeps the intact flower attached to its stem and cleanly fades out each petal sector as its separate petal falls!
  function drawSheddingFlower(ctx, work, t, logoX, logoY, kX, kY, desktop) {
    const it=work.item
    const item=desktop?{...it,x:Math.round(it.x),y:Math.round(it.y),w:Math.round(it.w),h:Math.round(it.h)}:it
    const { c, ctx: wctx, img } = work;
    const W = c.width, H = c.height;

    // Fade the entire remaining center/calyx right as the stem turns to ash and breaks off
    const calyxAlpha = 1 - ss(item.ashAt - 0.15, item.ashAt + 0.75, t);
    if (calyxAlpha <= 0.005) return;

    const firstFall = item.petals[0]?.fallsAt ?? item.decayStart;
    const dx = logoX + item.x * kX;
    const dy = logoY + item.y * kY;
    const dw = item.w * kX;
    const dh = item.h * kY;

    // Intact before first petal detaches — fast direct blit!
    if (t < firstFall - 0.02) {
      ctx.drawImage(img, dx, dy, dw, dh);
      return;
    }

    // Check how many petals are still attached
    let anyGone = false, allGone = true;
    for (const p of item.petals) {
      const gone = clamp((t - (p.fallsAt - 0.04)) / 0.14);
      if (gone > 0) anyGone = true;
      if (gone < 1) allGone = false;
    }

    wctx.globalCompositeOperation = 'source-over';
    wctx.clearRect(0, 0, W, H);
    wctx.drawImage(img, 0, 0);

    if (anyGone) {
      wctx.globalCompositeOperation = 'destination-out';
      // Punch out each detached petal region smoothly (preserving dark central throat/pistil until stem turns to ash)
      const cx = item.shape === 'lily'
        ? (item.name.includes('left') ? W * 0.62 : W * 0.38)
        : W * 0.50;
      const cy = item.shape === 'lily' ? H * 0.54 : H * 0.49;

      for (const p of item.petals) {
        const gone = ss(p.fallsAt - 0.04, p.fallsAt + 0.10, t);
        if (gone <= 0) continue;
        const px = p.sx * W;
        const py = p.sy * H;
        const rad = (item.shape === 'lily' ? W * 0.25 : W * 0.27) * (0.65 + 0.45 * gone);
        // Push outward slightly from center so the dark center hub stays attached until calyx fades
        const vx = px - cx, vy = py - cy;
        const vl = Math.hypot(vx, vy) || 1;
        const ex = px + (vx / vl) * (item.shape === 'lily' ? W * 0.06 : W * 0.05);
        const ey = py + (vy / vl) * (item.shape === 'lily' ? H * 0.06 : H * 0.05);
        const grad = wctx.createRadialGradient(ex, ey, rad * 0.35, ex, ey, rad * 1.15);
        grad.addColorStop(0, `rgba(0,0,0,${gone})`);
        grad.addColorStop(0.75, `rgba(0,0,0,${gone})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        wctx.fillStyle = grad;
        wctx.beginPath();
        wctx.arc(ex, ey, rad * 1.15, 0, Math.PI * 2);
        wctx.fill();
      }
      wctx.globalCompositeOperation = 'source-over';
    }

    // Once all petals have fallen, shrink/fade the remaining dark calyx smoothly so it vanishes with the ash stem
    ctx.save();
    ctx.globalAlpha = allGone ? calyxAlpha * 0.85 : calyxAlpha;
    ctx.drawImage(c, dx, dy, dw, dh);
    ctx.restore();
  }

  // Natural deterministic falling petal physics (gravity + drag terminal velocity + gentle side sway + 3D flutter + dune landing + fade/crumble)
  function evalPetalPhysics(startX, startY, groundY, age, opts) {
    const { drift, phase, rot0, isLeaf, sizeScale } = opts;
    const vt = isLeaf ? 165 : 225 + Math.abs(drift) * 45;     // terminal fall speed (px/s in 1920x1080 space)
    const grav = isLeaf ? 310 : 440;                           // gravity accel
    const tTerm = vt / grav;
    // Smooth acceleration into terminal velocity (integrates exact velocity curve!)
    const baseFallY = grav * tTerm * age - grav * tTerm * tTerm * (1 - Math.exp(-age / tTerm));
    const swayAmp = (isLeaf ? 44 : 26 + Math.abs(drift) * 20) * Math.min(1, age * 1.3);
    const omega = isLeaf ? 2.6 : 3.2 + Math.abs(drift) * 1.1;
    const xRaw = startX + drift * (isLeaf ? 68 : 42) * age + Math.sin(omega * age + phase) * swayAmp;
    // Slight flutter bobbing slows vertical descent during wide horizontal sweeps (real papery petal feel!)
    const bob = isLeaf ? -10 * Math.abs(Math.sin(omega * age + phase)) : -5 * Math.abs(Math.cos(omega * age + phase));
    const yRaw = startY + baseFallY * sizeScale + bob * Math.min(1, age * 2);

    const maxY = groundY - (isLeaf ? 8 : 5) * sizeScale;
    const landed = yRaw >= maxY;

    // Solve approximate landing age cleanly (monotonic search with 5 iterations, deterministic per petal)
    let landAge = age;
    if (landed) {
      let lo = 0, hi = age;
      for (let k = 0; k < 6; k++) {
        const mid = (lo + hi) * 0.5;
        const fy = startY + (grav * tTerm * mid - grav * tTerm * tTerm * (1 - Math.exp(-mid / tTerm))) * sizeScale;
        if (fy >= maxY) hi = mid; else lo = mid;
      }
      landAge = hi;
    }

    const activeAge = Math.min(age, landAge);
    const restAge = Math.max(0, age - landAge);

    const x = landed
      ? startX + drift * (isLeaf ? 68 : 42) * landAge + Math.sin(omega * landAge + phase) * (isLeaf ? 44 : 26 + Math.abs(drift) * 20) * Math.min(1, landAge * 1.3)
      : xRaw;
    const y = landed ? maxY : yRaw;

    // Gentle turning while falling; slows smoothly to rest when landed
    const tilt = Math.sin(omega * 0.92 * activeAge + phase * 1.3) * (isLeaf ? 0.55 : 0.78);
    const rot = rot0 + activeAge * (drift * (isLeaf ? 0.95 : 1.55)) + Math.sin(omega * activeAge + phase) * (isLeaf ? 0.36 : 0.42);
    // Paper-thin 3D turn foreshortening (never collapses to invisible zero line!)
    const flipY = landed
      ? (0.42 + 0.14 * (1 - ss(0, 0.35, restAge)))
      : (0.28 + 0.72 * Math.abs(Math.cos(tilt * 1.15)));
    const dry = landed ? ss(0.15, 0.95, restAge) : 0;
    const fade = landed ? 1 - ss(0.55, 1.45, restAge) : 1;

    return { x, y, rot, flipY, dry, fade, landed };
  }

  // Solve first contact on the clip clock, independent of playback speed and seek order.
  const contacts = new WeakMap();
  function desktopPetal(p, x, y, age, ground, scale, width) {
    const height = ground(0, 0);
    let hit = contacts.get(p);
    const opts = { ...p, rot0:p.rot, isLeaf:false, sizeScale:scale };
    const flight = s => evalPetalPhysics(x, y, Infinity, s, opts);
    if (!hit || hit.width !== width || hit.height !== height) {
      const touches = s => {
        const pos = flight(s);
        return pos.y + 5*scale >= ground(clamp(pos.x,10,width-10), p.fallsAt+s);
      };
      let hi = 0;
      while (hi < 10 && !touches(hi)) hi += 1/30;
      let lo = Math.max(0,hi-1/30);
      for (let i=0; i<14; i++) {
        const mid=(lo+hi)/2;
        if (touches(mid)) hi=mid; else lo=mid;
      }
      hit = {width,height,at:hi,pose:flight(hi)};
      contacts.set(p,hit);
    }
    if (age < hit.at) return flight(age);
    const rest=age-hit.at, pose=hit.pose;
    const burial=pose.y + 5*scale - ground(clamp(pose.x,10,width-10));
    return {...pose,landed:true,
      flipY:pose.flipY+(.42-pose.flipY)*ss(0,.25,rest),
      dry:ss(.15,.95,rest),
      fade:(1-ss(.55,1.45,rest))*(1-ss(2*scale,13*scale,burial))};
  }

  // Desktop only. Pin the base to its stem, then shed fine grains from the tip inward.
  function wilt(ctx, work, t, left, top, k, ky, ground) {
    const {item,img,c,ctx:tile}=work, W=c.width,H=c.height
    const age=t-item.decayStart
    if(age>4.8)return
    const px=left+item.pivotX*k, py=top+item.pivotY*ky
    const ox=(Math.round(item.x)-item.pivotX)*k, oy=(Math.round(item.y)-item.pivotY)*ky
    const dw=Math.round(item.w)*k,dh=Math.round(item.h)*ky
    const sign=item.name.includes('left')?1:-1
    if(!work.grit){
      tile.drawImage(img,0,0)
      const src=tile.getImageData(0,0,W,H)
      const pixels=[],grains=[]
      let seed=813+item.id
      const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
      for(let j=0;j<W*H;j++){
        const a=src.data[4*j+3]
        if(!a)continue
        const x=(j%W+.5)/W,y=((j/W|0)+.5)/H
        const along=sign>0?x:1-x
        const dist=clamp(.76*along+.40*y-.13)
        const at=.42+1.04*(1-dist)+.28*rand()+.06*Math.sin(33*x+12*y)
        pixels.push({j:4*j+3,a,at})
        if(a>90&&rand()<.12)grains.push({x,y,at,s:rand(),wind:rand()-.5,tint:rand()})
      }
      work.grit={src,pixels,grains}
    }
    const {src,pixels,grains}=work.grit
    const angle=s=>sign*.53*ss(0,1.55,s)
    if(age<2.05){
      if(age>.34){
        for(const p of pixels)src.data[p.j]=p.a*(1-ss(p.at-.06,p.at+.06,age))
        tile.putImageData(src,0,0)
      }
      ctx.save();ctx.translate(px,py);ctx.rotate(angle(age))
      ctx.drawImage(age>.34?c:img,ox,oy,dw,dh);ctx.restore()
    }
    if(age<.34)return
    ctx.save()
    for(const p of grains){
      const dt=age-p.at
      if(dt<0||dt>3)continue
      const r=angle(p.at),co=Math.cos(r),si=Math.sin(r)
      const x0=ox+p.x*dw,y0=oy+p.y*dh
      const x=px+co*x0-si*y0+k*dt*(p.wind*41+5*Math.sin(4*dt+p.s*9))
      const y=py+si*x0+co*y0+k*(35*dt+(170+95*p.s)*dt*dt)
      const floor=ground(x)
      if(y>=floor)continue
      const size=k*(.6+1.25*p.s)
      ctx.globalAlpha=.78*(1-ss(floor-26*k,floor,y))*(1-ss(2.3,3,dt))
      ctx.fillStyle=dt<.22&&p.tint>.45?'#a48848':p.tint<.5?'#77746c':'#b0aaa0'
      ctx.fillRect(x,y,size,size)
    }
    ctx.restore()
  }

  // Reverse decay pass (works identically for desktop 1920x1080 decay.mp4 AND portrait phone!)
  // groundYAt(x) returns the live dune top Y in ctx units at horizontal position x.
  // speedScale scales vertical physics units relative to 1920x1080 (e.g. 1.0 on decay.mp4, H/1080 on phone).
  function drawDecay(ctx, t, logoX, logoY, kX, kY, groundYAt, speedScale = 1, clipW = 1920, isClipClock = true) {
    if (!assets) return;
    const petalCell = D.petalSize; // 44

    // 1. Draw attached shedding flowers & still-attached leaves
    for (let i = 0; i < assets.work.length; i++) {
      const work = assets.work[i];
      const item = work.item;
      if (item.type === 'leaf') {
        if(isClipClock){wilt(ctx,work,t,logoX,logoY,kX,kY,groundYAt);continue}
        const detachAt = item.decayStart;
        if (t < detachAt) {
          // Attached leaf trembles very subtly right before detaching
          const pre = ss(detachAt - 0.35, detachAt, t);
          const px = logoX + item.pivotX * kX, py = logoY + item.pivotY * kY;
          const ox = (item.x - item.pivotX) * kX, oy = (item.y - item.pivotY) * kY;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate((item.name.includes('left') ? 1 : -1) * Math.sin(pre * Math.PI * 2) * 0.04 * pre + (item.name.includes('left') ? 0.08 : -0.08) * pre);
          ctx.drawImage(work.img, ox, oy, item.w * kX, item.h * kY);
          ctx.restore();
        }
      } else {
        drawSheddingFlower(ctx, work, t, logoX, logoY, kX, kY, isClipClock);
      }
    }

    // 2. Draw detached falling leaves (whole illustrated dual-tone leaves with natural flutter & turning!)
    for (let i = 0; i < assets.work.length; i++) {
      const work = assets.work[i];
      const item = work.item;
      if (isClipClock || item.type !== 'leaf') continue;
      const age = t - item.decayStart;
      if (age <= 0) continue;

      const startX = logoX + item.cx * kX;
      const startY = logoY + item.cy * kY;
      const dir = item.name.includes('left') ? 1 : -1;
      const phys = evalPetalPhysics(startX, startY, groundYAt(startX), age, {
        drift: dir * 0.48,
        phase: i * 1.7 + 0.4,
        rot0: 0,
        isLeaf: true,
        sizeScale: speedScale,
      });
      if (phys.fade <= 0.005) continue;

      ctx.save();
      ctx.globalAlpha = phys.fade;
      ctx.translate(Math.max(16, Math.min(clipW - 16, phys.x)), phys.y);
      ctx.rotate(phys.rot);
      ctx.scale(1 - phys.dry * 0.08, phys.flipY);
      const dw = item.w * kX, dh = item.h * kY;
      ctx.drawImage(work.img, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    }

    // 3. Draw detached separate falling petals (matching each flower's purple/gold color & ink outline!)
    for (let i = 0; i < D.items.length; i++) {
      const item = D.items[i];
      if (item.type !== 'flower') continue;
      for (const p of item.petals) {
        const age = t - p.fallsAt;
        if (age <= 0) continue;

        const startX = logoX + (item.x + p.sx * item.w) * kX;
        const startY = logoY + (item.y + p.sy * item.h) * kY;
        if (isClipClock && age < 1.23) {
          ctx.save();
          ctx.translate(startX, startY);
          ctx.scale(kX, kY);
          petalDust(ctx, 0, 0, age, i*5+item.petals.indexOf(p), true);
          ctx.restore();
        }
        const groundY = groundYAt(startX);
        const phys = isClipClock
          ? desktopPetal(p,startX,startY,age,groundYAt,speedScale,clipW)
          : evalPetalPhysics(startX, startY, groundY, age, {
          drift: p.drift,
          phase: p.phase,
          rot0: p.rot,
          isLeaf: false,
          sizeScale: speedScale,
        });
        if (phys.fade <= 0.005) continue;

        const col = p.sprite % D.petalCols;
        const row = (p.sprite / D.petalCols) | 0;
        const sz = (isClipClock ? 36 : 38) * p.size * kX * (1 - phys.dry * 0.10);
        const drawX = Math.max(10, Math.min(clipW - 10, phys.x));

        ctx.save();
        ctx.translate(drawX, phys.y);
        ctx.rotate(phys.rot);
        ctx.scale(1, phys.flipY);
        if (phys.dry < 1) {
          ctx.globalAlpha = phys.fade * (1 - phys.dry);
          ctx.drawImage(assets.atlas, col * petalCell, row * petalCell, petalCell, petalCell, -sz / 2, -sz / 2, sz, sz);
        }
        if (phys.dry > 0.01) {
          ctx.globalAlpha = phys.fade * phys.dry;
          ctx.drawImage(assets.driedAtlas, col * petalCell, row * petalCell, petalCell, petalCell, -sz / 2, -sz / 2, sz, sz);
        }
        ctx.restore();
      }
    }
  }

  // Mask out the 9 old white daisies + ALL old falling white/beige petals from a 1920x1080 decay.mp4 canvas!
  // Keeps ALL non-floral motion (black lettering, roots, ash, falling dust, dune, haze) completely intact!
  const OLD_ASH_START = [4.522, 2.834, 3.879, 5.193, 3.236, 2.351, 4.549, 5.782, 3.209];
  const OLD_DISC_END  = [7.80,  5.80,  7.20,  8.10,  5.90,  5.10,  7.30,  8.20,  5.90];
  let scanCanvas = null, scanCtx = null;
  function cleanDecayFrame(reel, w, h, t, groundYAt) {
    if (!assets) return;
    const SW = 640, SH = 360;
    const scaleX = w / 1920, scaleY = h / 1080;
    const sx = SW / 1920, sy = SH / 1080;

    // 1. Scan downsampled frame for ALL bright white/beige old petal blobs (connected components)
    if (!scanCanvas) {
      scanCanvas = document.createElement('canvas');
      scanCanvas.width = SW; scanCanvas.height = SH;
      scanCtx = scanCanvas.getContext('2d', { willReadFrequently: true });
    }
    scanCtx.drawImage(reel.canvas, 0, 0, w, h, 0, 0, SW, SH);
    let img;
    try { img = scanCtx.getImageData(0, 0, SW, SH); } catch { return; }
    const d = img.data;
    // Sample exact decoded background RGB from clean top-left corner so masked patches are completely invisible!
    const bgP = (4 * SW + 4) * 4;
    const bgR = d[bgP], bgG = d[bgP + 1], bgB = d[bgP + 2];
    const bgHex = `rgb(${bgR},${bgG},${bgB})`;

    // Helper: pick clean non-petal dune grey near a coordinate (never samples adjacent white petal!)
    function sampleDuneGrey(sx0, sy0, sx1, sy1) {
      let sr = 0, sg = 0, sb = 0, cnt = 0;
      const yMid = Math.min(SH - 1, Math.max(0, Math.round((sy0 + sy1) * 0.5)));
      for (let off = 2; off <= 14; off += 2) {
        for (const px of [sx0 - off, sx1 + off]) {
          if (px < 0 || px >= SW) continue;
          const p = (yMid * SW + px) * 4;
          const r = d[p], g = d[p + 1], b = d[p + 2];
          // Must be neutral grey dune pixel (not green bg, not bright white/beige petal!)
          if (Math.abs(r - g) < 12 && Math.abs(r - b) < 16 && r > 55 && r < 162) {
            sr += r; sg += g; sb += b; cnt++;
          }
        }
      }
      if (cnt > 0) return `rgb(${Math.round(sr / cnt)},${Math.round(sg / cnt)},${Math.round(sb / cnt)})`;
      return 'rgb(112,110,105)';
    }

    // Mark candidate petal core pixels:
    //  - white/cream falling petals (including edge-on flat petals!)
    //  - orange/yellow old daisy centers
    //  - dried beige petals on/near the ground (warm tan: r > 148, g > 128, r-b > 16)
    const cand = new Uint8Array(SW * SH);
    for (let i = 0; i < SW * SH; i++) {
      const p = i * 4;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
      const isWhitePetal = mn >= 165 && (mx - mn) <= 44;
      const isYellowCenter = r >= 180 && g >= 115 && b <= 115 && (r - b) >= 70;
      const isDriedPetal = r >= 148 && g >= 128 && b <= 172 && (r - b) >= 16 && (r - g) >= 4;
      if (isWhitePetal || isYellowCenter || isDriedPetal) cand[i] = 1;
    }

    // 2. Flood-fill connected components of old falling petals (store exact dilated pixel rects rather than giant boxes!)
    const seen = new Uint8Array(SW * SH);
    const stack = [];
    const compCells = [];
    const dt = D.decayTransform;
    reel.save();

    // First remove the 9 old stationary daisy heads cleanly (keep full black stem intact until stem actually ashes!)
    for (const fl of D.oldFlowers1920) {
      const ashEstimate = OLD_ASH_START[fl.idx] ?? 4.5;
      const discEnd = OLD_DISC_END[fl.idx] ?? 7.0;
      // Erase full daisy circle while petals could still be attached; then shrink to round center disc until stem breaks!
      const rad = (t < ashEstimate + 0.55 ? fl.r + 5 : (t < discEnd ? fl.centerR + 7 : 0)) * scaleX;
      if (rad <= 0) continue;
      const fx = fl.x * scaleX;
      const fy = fl.y * scaleY;
      reel.fillStyle = bgHex;
      reel.beginPath();
      reel.arc(fx, fy, rad, 0, Math.PI * 2);
      reel.fill();

      // Restore the original thin black stem running through that daisy circle cleanly (don't punch gaps in live stems!)
      const stemA = 1 - ss(ashEstimate + 0.15, ashEstimate + 0.85, t);
      if (stemA > 0.02) {
        const mw = assets.maskW, mh = assets.maskH;
        const pad = 48;
        const ml = ((fl.lx - pad) / D.width) * mw;
        const mt = ((fl.ly - pad) / D.height) * mh;
        const ms = (pad * 2 / D.width) * mw;
        const msH = (pad * 2 / D.height) * mh;
        const dx = (dt.x + (fl.lx - pad) * dt.s) * scaleX;
        const dy = (dt.y + (fl.ly - pad) * dt.s) * scaleY;
        const dw = pad * 2 * dt.s * scaleX;
        const dh = pad * 2 * dt.s * scaleY;
        reel.save();
        reel.globalAlpha = stemA;
        reel.beginPath();
        reel.arc(fx, fy, rad + 1, 0, Math.PI * 2);
        reel.clip();
        reel.drawImage(assets.thornsMask, ml, mt, ms, msH, dx, dy, dw, dh);
        reel.restore();
      }
    }

    // Remove every detached old white/beige petal (and edge-on flat dried petals!)
    for (let i = 0; i < SW * SH; i++) {
      if (!cand[i] || seen[i]) continue;
      let minX = SW, maxX = 0, minY = SH, maxY = 0;
      compCells.length = 0;
      stack.length = 0;
      stack.push(i);
      seen[i] = 1;
      while (stack.length) {
        const j = stack.pop();
        compCells.push(j);
        const x = j % SW, y = (j / SW) | 0;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        const nbrs = [j - 1, j + 1, j - SW, j + SW];
        for (let k = 0; k < 4; k++) {
          const nj = nbrs[k];
          if (nj < 0 || nj >= SW * SH || seen[nj] || !cand[nj]) continue;
          const nx = nj % SW;
          if (Math.abs(nx - x) > 1) continue;
          seen[nj] = 1;
          stack.push(nj);
        }
      }
      const n = compCells.length;
      const bw = maxX - minX + 1, bh = maxY - minY + 1;
      // Catch both round petals and very flat edge-on petals near the bottom (n >= 2 if flat wide!).
      const isFlatNearBottom = (minY / sy) > 880 && n >= 2 && bw >= 2 && bh <= 6;
      if ((!isFlatNearBottom && n < 4) || n > 680 || bw > 36 || bh > 36) continue;
      if (n / (bw * bh) < 0.22) continue;

      const pad = 2.8; // catches the 2-3px black ink outline around each white/beige petal without punching big boxes in letters!
      const x0 = Math.max(0, (minX - pad) / sx * scaleX);
      const y0 = Math.max(0, (minY - pad) / sy * scaleY);
      const x1 = Math.min(w, (maxX + 1 + pad) / sx * scaleX);
      const y1 = Math.min(h, (maxY + 1 + pad) / sy * scaleY);
      const pw = x1 - x0, ph = y1 - y0;
      const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5;
      // Determine directly from decoded surrounding pixels whether this petal rests on the grey dune or floats over #223f32 green!
      let greenHits = 0, greyHits = 0;
      const yChk = Math.min(SH - 1, Math.max(0, Math.round((minY + maxY) * 0.5)));
      for (const px of [minX - 4, minX - 2, maxX + 2, maxX + 4]) {
        if (px < 0 || px >= SW) continue;
        const p = (yChk * SW + px) * 4;
        const r = d[p], g = d[p + 1], b = d[p + 2];
        if (Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB) < 28) greenHits++;
        else if (Math.abs(r - g) < 12 && Math.abs(r - b) < 16 && r > 55 && r < 162) greyHits++;
      }
      const onDune = greyHits >= 2 && greyHits > greenHits;

      // Paint rounded ellipse cover (much tighter than a rectangle — avoids nibbling adjacent letter strokes!)
      reel.fillStyle = onDune ? sampleDuneGrey(minX, minY, maxX, maxY) : bgHex;
      reel.beginPath();
      reel.ellipse(cx, cy, pw * 0.52, ph * 0.54, 0, 0, Math.PI * 2);
      reel.fill();

      // Always restore any intact published black stem/letter pixels inside that ellipse when letter/stem hasn't fully turned to ash!
      if (!onDune && t < 6.4) {
        const lx0 = (x0 / scaleX - dt.x) / dt.s;
        const ly0 = (y0 / scaleY - dt.y) / dt.s;
        const lx1 = (x1 / scaleX - dt.x) / dt.s;
        const ly1 = (y1 / scaleY - dt.y) / dt.s;
        const ml = Math.max(0, lx0 * assets.maskW / D.width);
        const mt = Math.max(0, ly0 * assets.maskH / D.height);
        const mr = Math.min(assets.maskW, lx1 * assets.maskW / D.width);
        const mb = Math.min(assets.maskH, ly1 * assets.maskH / D.height);
        if (mr > ml && mb > mt) {
          reel.save();
          reel.beginPath();
          reel.ellipse(cx, cy, pw * 0.52 + 0.5, ph * 0.54 + 0.5, 0, 0, Math.PI * 2);
          reel.clip();
          reel.globalAlpha = 1 - ss(5.2, 6.4, t);
          reel.drawImage(assets.thornsMask, ml, mt, mr - ml, mb - mt, x0, y0, pw, ph);
          reel.restore();
        }
      }
    }
    reel.restore();
  }

  // Mask out the 9 old white daisy heads (and the 4 empty spark clusters when t>=3.0) on forward.webm fallback
  // Uses exact TAPE coordinates from film.js (TAPE.s=798/1080, TAPE.x=(1440-1920*TAPE.s)/2, TAPE.y=102)
  function cleanForwardFallback(g, t, x, y, w, h, groundColor) {
    if (!assets || t < 2.8) return;
    const TAPE_S = 798 / 1080;
    const TAPE_X = (1440 - 1920 * TAPE_S) / 2;
    const TAPE_Y = 102;
    const fx = w / 1440, fy = h / 900;
    const logoS = 1.16447 * TAPE_S * fx;
    const logoX = x + (TAPE_X + 59.94 * TAPE_S) * fx;
    const logoY = y + (TAPE_Y + (-41.70) * TAPE_S) * fy;
    const fillCol = groundColor || '#223f32';

    g.save();
    for (const fl of D.oldFlowersLogo) {
      // Mask daisy head area (plus slightly wider mask on the 4 unused upper tips before bloom completes to cover old spark clusters)
      const isUnused = fl.idx <= 3;
      const rad = (isUnused && t < 5.6 ? fl.r * 1.48 : fl.r * 1.08) * logoS;
      const cx = logoX + fl.x * logoS;
      const cy = logoY + fl.y * logoS;
      g.fillStyle = fillCol;
      g.beginPath();
      g.arc(cx, cy, rad, 0, Math.PI * 2);
      g.fill();

      // Restore the original thin black stem underneath each masked daisy circle (only once stem growth reaches the tips!)
      if (t >= 4.95) {
        const mw = assets.maskW, mh = assets.maskH;
        const pad = isUnused && t < 5.6 ? 58 : 46;
        const ml = ((fl.x - pad) / D.width) * mw;
        const mt = ((fl.y - pad) / D.height) * mh;
        const ms = (pad * 2 / D.width) * mw;
        const msH = (pad * 2 / D.height) * mh;
        g.save();
        g.globalAlpha = ss(4.95, 5.45, t);
        g.beginPath();
        g.arc(cx, cy, rad + 1, 0, Math.PI * 2);
        g.clip();
        g.drawImage(assets.thornsMask, ml, mt, ms, msH, logoX + (fl.x - pad) * logoS, logoY + (fl.y - pad) * logoS, pad * 2 * logoS, pad * 2 * logoS);
        g.restore();
      }
    }
    g.restore();
  }

  return {
    warm,
    get ready() { return !!assets; },
    data: D,
    drawForward,
    drawDecay,
    cleanDecayFrame,
    cleanForwardFallback,
  };
})();
