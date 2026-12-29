/* Instruments: the round rev counter, the flat scale used where space is short, and the small ring gauges.
   Colours come from the tokens in css/tokens.css, so the game and the style book draw the same thing. */
(function () {
  const { PI, cos, sin, min, max, round, floor } = Math, FROM = PI * 0.75, SWEEP = PI * 1.5, FACE = '"Jost","Century Gothic",sans-serif';
  const css = getComputedStyle(document.documentElement), C = new Map(), col = n => { const old = C.get(n); if (old) return old; const c = css.getPropertyValue('--' + n).trim() || '#fff'; C.set(n, c); return c; };
  const alpha = (hex, a) => hex + round(a * 255).toString(16).padStart(2, '0');
  /* digits on a fixed pitch, so a changing number does not shiver */
  const figures = (g, text, x, y, size, weight = 300, align = 'center') => { g.font = `${weight} ${size}px ${FACE}`; const w = size * 0.565, n = text.length, x0 = align === 'center' ? x - w * n / 2 : align === 'right' ? x - w * n : x; g.textAlign = 'center'; for (let i = 0; i < n; i++) g.fillText(text[i], x0 + w * (i + 0.5), y); return w * n; };
  const ink = (g, blur = 6) => { g.shadowColor = '#0009'; g.shadowBlur = blur; }, dry = g => { g.shadowBlur = 0; g.shadowColor = '#0000'; };

  /* everything that does not move, drawn once for each engine and size */
  const faces = new Map(); if (document.fonts) Promise.all(['300 20px Jost', '400 20px Jost'].map(f => document.fonts.load(f))).then(() => faces.clear(), () => { });
  function face(S, top, red, key, draw) { const k = `${key},${S},${top},${red}`, old = faces.get(k); if (old) return old; const c = document.createElement('canvas'); c.width = S; c.height = key === 'round' ? S : S * 0.12; const g = c.getContext('2d'); if (g) draw(g); faces.set(k, c); return c; }

  /* o: rpm, max (end of the scale), red (start of the red zone), gear, speed, unit, tell: [[label, on]] */
  function dial(g, S, o) {
    const R = S / 2, top = Math.ceil(o.max / 1000) * 1000, at = v => FROM + SWEEP * min(1, max(0, v / top));
    g.clearRect(0, 0, S, S); g.drawImage(face(S, top, o.red, 'round', q => {
      const s = q.createRadialGradient(R, R, R * 0.2, R, R, R); s.addColorStop(0, alpha(col('leather-deep'), 0.66)); s.addColorStop(0.86, alpha(col('leather-deep'), 0.50)); s.addColorStop(1, alpha(col('leather-deep'), 0)); q.fillStyle = s; q.fillRect(0, 0, S, S);
      q.translate(R, R); q.lineCap = 'butt'; q.strokeStyle = alpha(col('nickel'), 0.55); q.lineWidth = S * 0.0035; q.beginPath(); q.arc(0, 0, R * 0.90, FROM, at(o.red)); q.stroke();
      q.strokeStyle = col('garnet-lit'); q.lineWidth = S * 0.012; q.beginPath(); q.arc(0, 0, R * 0.885, at(o.red), FROM + SWEEP); q.stroke();
      for (let v = 0; v <= top; v += 250) { const a = at(v), big = v % 1000 === 0, half = v % 500 === 0, r1 = R * 0.90, r0 = R * (big ? 0.79 : half ? 0.84 : 0.865); q.strokeStyle = v >= o.red ? col('garnet-lit') : big ? col('ivory') : alpha(col('nickel'), half ? 0.8 : 0.5); q.lineWidth = S * (big ? 0.0075 : 0.004); q.beginPath(); q.moveTo(cos(a) * r0, sin(a) * r0); q.lineTo(cos(a) * r1, sin(a) * r1); q.stroke(); if (big) { q.fillStyle = v >= o.red ? col('garnet-lit') : col('ivory'); q.font = `400 ${S * 0.066}px ${FACE}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(String(v / 1000), cos(a) * R * 0.685, sin(a) * R * 0.685 + S * 0.004); } }
      /* the gear sits in its own small dial, in the opening at the foot of the scale */
      q.strokeStyle = alpha(col('nickel'), 0.55); q.lineWidth = S * 0.0035; q.beginPath(); q.arc(0, R * 0.70, R * 0.235, 0, 7); q.stroke();
    }), 0, 0);
    g.save(); g.translate(R, R); g.textBaseline = 'alphabetic'; ink(g, S * 0.02);
    const a = at(o.rpm), hot = o.rpm >= o.red; g.strokeStyle = g.fillStyle = hot ? col('garnet-lit') : col('enamel'); g.beginPath(); const nx = -sin(a), ny = cos(a), w = S * 0.0062, r0 = R * 0.46, r1 = R * 0.875; g.moveTo(cos(a) * r0 + nx * w, sin(a) * r0 + ny * w); g.lineTo(cos(a) * r1 + nx * w * 0.35, sin(a) * r1 + ny * w * 0.35); g.lineTo(cos(a) * r1 - nx * w * 0.35, sin(a) * r1 - ny * w * 0.35); g.lineTo(cos(a) * r0 - nx * w, sin(a) * r0 - ny * w); g.fill();
    g.fillStyle = col('ivory'); figures(g, String(o.speed), 0, S * 0.062, S * 0.205); g.font = `400 ${S * 0.058}px ${FACE}`; g.fillStyle = col('sage'); g.fillText(o.unit, 0, S * 0.135);
    g.fillStyle = hot ? col('garnet-lit') : col('ivory'); g.font = `400 ${S * 0.135}px ${FACE}`; g.fillText(o.gear, 0, R * 0.70 + S * 0.046);
    dry(g); g.restore();
  }

  /* The same scale laid flat: a hairline with ticks, a needle that slides along it. W by W * 0.12 */
  function scale(g, W, o) {
    const H = W * 0.12, top = Math.ceil(o.max / 1000) * 1000, x = v => W * 0.02 + W * 0.96 * min(1, max(0, v / top)), y = H * 0.80; g.clearRect(0, 0, W, H);
    g.drawImage(face(W, top, o.red, 'flat', q => { ink(q, W * 0.010); q.strokeStyle = alpha(col('ivory'), 0.75); q.lineWidth = W * 0.005; q.beginPath(); q.moveTo(x(0), y); q.lineTo(x(o.red), y); q.stroke(); q.strokeStyle = col('garnet-lit'); q.lineWidth = W * 0.012; q.beginPath(); q.moveTo(x(o.red), y); q.lineTo(x(top), y); q.stroke(); for (let v = 0; v <= top; v += 1000) { q.strokeStyle = v >= o.red ? col('garnet-lit') : col('ivory'); q.lineWidth = W * 0.006; q.beginPath(); q.moveTo(x(v), y); q.lineTo(x(v), y - H * 0.24); q.stroke(); } }), 0, 0);
    ink(g, W * 0.012); g.fillStyle = o.rpm >= o.red ? col('garnet-lit') : col('enamel'); const p = x(o.rpm), k = W * 0.007; g.fillRect(p - k, 0, k * 2, y + H * 0.12); dry(g);
  }
  /* What the driver's body feels. The ring shows the push sideways and fore and aft, the ladder the push down into the seat, and the figure all of it together.
     o: x, y (g to the right and forwards), z (g into the seat), all, peak, state 0 to 2: copper when it starts to cost sight, garnet when sight is going. W by W * 0.61 */
  function gees(g, W, o) {
    const H = W * 0.61, r = H * 0.40, cx = r + W * 0.045, cy = H * 0.5, lx = W * 0.625, top = H * 0.12, foot = H * 0.88, at = v => foot - (foot - top) * clampG((v + 1) / 9), hue = [col('ivory'), col('copper'), col('garnet-lit')][o.state]; g.clearRect(0, 0, W, H);
    g.fillStyle = alpha(col('leather-deep'), 0.5); g.beginPath(); if ('roundRect' in g) g.roundRect(0, 0, W, H, W * 0.042); else g.rect(0, 0, W, H); g.fill(); ink(g, W * 0.014);
    g.strokeStyle = alpha(col('nickel'), 0.75); g.lineWidth = W * 0.007; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.strokeStyle = alpha(col('nickel'), 0.45); g.beginPath(); g.arc(cx, cy, r / 2, 0, 7); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); g.stroke();
    const d = Math.hypot(o.x, o.y), k = r / 2 * (d > 2 ? 2 / d : 1); g.fillStyle = d > 2 ? col('garnet-lit') : col('enamel'); g.beginPath(); g.arc(cx + o.x * k, cy - o.y * k, W * 0.024, 0, 7); g.fill();
    g.strokeStyle = col('ivory'); g.beginPath(); g.moveTo(lx, top); g.lineTo(lx, foot); for (let v = -1; v <= 8; v++) { g.moveTo(lx, at(v)); g.lineTo(lx - W * (v % 4 === 0 ? 0.045 : 0.022), at(v)); } g.stroke();
    g.strokeStyle = col('garnet-lit'); g.lineWidth = W * 0.014; g.beginPath(); g.moveTo(lx, at(5)); g.lineTo(lx, top); g.stroke(); if (o.peak > 1.5) { g.strokeStyle = col('copper'); g.beginPath(); g.moveTo(lx + W * 0.012, at(o.peak)); g.lineTo(lx + W * 0.05, at(o.peak)); g.stroke(); }
    g.fillStyle = hue; g.beginPath(); g.moveTo(lx, at(o.z)); g.lineTo(lx + W * 0.055, at(o.z) - W * 0.026); g.lineTo(lx + W * 0.055, at(o.z) + W * 0.026); g.fill();
    g.textBaseline = 'alphabetic'; figures(g, o.all < 10 ? o.all.toFixed(1) : String(round(o.all)), W * 0.955, H * 0.55, W * 0.145, 400, 'right'); g.textAlign = 'right'; g.fillStyle = col('sage'); g.font = `400 ${W * 0.095}px ${FACE}`; g.fillText('g', W * 0.955, H * 0.75); dry(g);
  }
  const clampG = v => min(1, max(0, v));
  const Dial = { gees, dial, scale, figures, col, alpha, FACE };
  window.Dial = Dial;
})();
