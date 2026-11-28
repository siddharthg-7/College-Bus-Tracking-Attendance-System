// A2 Modern Pop — Consistent Illustrated Characters, Bus, & City Engine
window.clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
window.lerp = (a, b, t) => a + (b - a) * t;
window.easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
window.easeInOut = (t) => { const x = clamp(t); return x < 0.5 ? 4*x*x*x : 1 - Math.pow(-2*x+2,3)/2; };
window.prog = (t, s, d) => clamp((t - s) / d);

// Consistent Character Renderer (Student, Driver, Admin, Parent)
// Bold crisp outlines (#0F172A), vibrant Modern Pop fills, expressive faces & gestures
window.drawPopCharacter = function (ctx, x, y, opts = {}) {
  const role = opts.role || 'student'; // student | driver | admin | parent
  const pose = opts.pose || 'idle';    // idle | watch | phone | wave | drive | walk | tablet
  const expr = opts.expr || 'happy';   // happy | frustrated | worried | focused
  const scale = opts.scale || 1.0;
  const t = opts.t || 0;

  const palettes = {
    student: { top: '#FACC15', pants: '#1E3A8A', skin: '#FDBA74', hair: '#1E293B', bag: '#1D4ED8' },
    driver:  { top: '#38BDF8', pants: '#0F172A', skin: '#FDBA74', hair: '#334155', cap: '#1E3A8A' },
    admin:   { top: '#F43F5E', pants: '#1E293B', skin: '#FED7AA', hair: '#0F172A', glasses: true },
    parent:  { top: '#10B981', pants: '#334155', skin: '#FDBA74', hair: '#451A03' },
  };
  const pal = palettes[role] || palettes.student;
  const ink = '#0F172A';
  const bob = pose === 'walk' ? Math.abs(Math.sin(t * 8)) * -6 : Math.sin(t * 2.8) * 2;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Ground shadow
  ctx.beginPath();
  ctx.ellipse(0, 128, 42, 10, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.fill();

  // Backpack (behind torso for Student)
  if (role === 'student') {
    ctx.fillStyle = pal.bag;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.roundRect(-38, -22 + bob, 26, 62, 10);
    ctx.fill(); ctx.stroke();
  }

  // Legs
  const sw = pose === 'walk' ? Math.sin(t * 8) * 18 : 0;
  ctx.fillStyle = pal.pants;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.5;
  // Left leg
  ctx.beginPath(); ctx.roundRect(-22 + sw * 0.4, 48 + bob, 18, 76, 8); ctx.fill(); ctx.stroke();
  // Right leg
  ctx.beginPath(); ctx.roundRect(4 - sw * 0.4, 48 + bob, 18, 76, 8); ctx.fill(); ctx.stroke();

  // Shoes
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath(); ctx.roundRect(-24 + sw * 0.4, 114 + bob, 24, 13, 6); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(2 - sw * 0.4, 114 + bob, 24, 13, 6); ctx.fill(); ctx.stroke();

  // Torso (Modern Pop rounded jacket/shirt)
  ctx.fillStyle = pal.top;
  ctx.beginPath();
  ctx.roundRect(-28, -26 + bob, 56, 80, 18);
  ctx.fill(); ctx.stroke();

  // Collar / hoodie detail
  if (role === 'student') {
    ctx.beginPath();
    ctx.moveTo(-14, -24 + bob); ctx.lineTo(0, -10 + bob); ctx.lineTo(14, -24 + bob);
    ctx.strokeStyle = ink; ctx.lineWidth = 3.5; ctx.stroke();
  } else if (role === 'driver') {
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(8, -14 + bob, 14, 10);
  }

  // Arms
  ctx.strokeStyle = ink;
  ctx.lineWidth = 12;
  // Left arm
  ctx.beginPath(); ctx.moveTo(-26, -12 + bob); ctx.lineTo(-40, 26 + bob); ctx.stroke();
  ctx.strokeStyle = pal.top; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-26, -12 + bob); ctx.lineTo(-40, 26 + bob); ctx.stroke();

  // Right arm (pose-driven)
  let rx1 = 38, ry1 = 10 + bob, rx2 = 42, ry2 = 28 + bob;
  if (pose === 'watch') {
    rx1 = 36; ry1 = -6 + bob; rx2 = 24; ry2 = -22 + bob + Math.sin(t * 3) * 2;
  } else if (pose === 'phone' || pose === 'tablet') {
    rx1 = 38; ry1 = -4 + bob; rx2 = 34; ry2 = -24 + bob;
  } else if (pose === 'wave') {
    const wv = Math.sin(t * 8) * 12;
    rx1 = 38; ry1 = -26 + bob; rx2 = 48 + wv; ry2 = -58 + bob;
  }

  ctx.strokeStyle = ink; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(26, -12 + bob); ctx.lineTo(rx1, ry1); ctx.lineTo(rx2, ry2); ctx.stroke();
  ctx.strokeStyle = pal.top; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(26, -12 + bob); ctx.lineTo(rx1, ry1); ctx.lineTo(rx2, ry2); ctx.stroke();

  // Hand prop
  if (pose === 'phone') {
    ctx.fillStyle = '#0F172A'; ctx.strokeStyle = ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(rx2 - 8, ry2 - 22, 18, 28, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(rx2 - 5, ry2 - 18, 12, 19);
  } else if (pose === 'tablet') {
    ctx.fillStyle = '#0F172A'; ctx.strokeStyle = ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(rx2 - 14, ry2 - 26, 32, 24, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#34D399';
    ctx.fillRect(rx2 - 10, ry2 - 22, 24, 16);
  }

  // Head
  const hy = -62 + bob;
  ctx.fillStyle = pal.skin;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(0, hy, 32, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  // Hair / Driver Cap
  ctx.fillStyle = pal.hair;
  ctx.beginPath();
  ctx.arc(0, hy - 8, 32, Math.PI, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  if (role === 'driver') {
    ctx.fillStyle = pal.cap;
    ctx.beginPath(); ctx.roundRect(-34, hy - 26, 68, 16, 6); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(4, hy - 14, 38, 8, 4); ctx.fill(); ctx.stroke();
  }

  // Glasses for Admin
  if (pal.glasses) {
    ctx.strokeStyle = ink; ctx.lineWidth = 3;
    ctx.strokeRect(-20, hy - 8, 16, 12);
    ctx.strokeRect(4, hy - 8, 16, 12);
    ctx.beginPath(); ctx.moveTo(-4, hy - 2); ctx.lineTo(4, hy - 2); ctx.stroke();
  }

  // Expressive Eyes & Eyebrows
  ctx.fillStyle = ink;
  ctx.beginPath(); ctx.arc(-11, hy - 2, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(11, hy - 2, 3.6, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = ink; ctx.lineWidth = 3;
  if (expr === 'frustrated') {
    ctx.beginPath(); ctx.moveTo(-18, hy - 12); ctx.lineTo(-5, hy - 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(18, hy - 12); ctx.lineTo(5, hy - 8); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, hy + 18, 9, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke();
  } else if (expr === 'worried') {
    ctx.beginPath(); ctx.moveTo(-18, hy - 8); ctx.lineTo(-6, hy - 12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(18, hy - 8); ctx.lineTo(6, hy - 12); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, hy + 17, 7, 1.2 * Math.PI, 1.8 * Math.PI); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(0, hy + 8, 11, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  }

  ctx.restore();
};

// Consistent A2 Modern Pop College Bus
window.drawPopBus = function (ctx, x, y, scale = 1.0, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const ink = '#0F172A';
  const bounce = Math.sin(t * 10) * 2;

  // Ground shadow
  ctx.beginPath();
  ctx.ellipse(0, 74, 175, 16, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.fill();

  ctx.save();
  ctx.translate(0, bounce);

  // Main Bus Shell (Amber-Gold + Crisp White Roof)
  ctx.fillStyle = '#F59E0B';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(-165, -75, 330, 128, [24, 34, 14, 14]);
  ctx.fill(); ctx.stroke();

  // Upper White Window Band
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.roundRect(-158, -68, 316, 62, [18, 28, 6, 6]);
  ctx.fill();

  // Cobalt Transit Stripe
  ctx.fillStyle = '#2563EB';
  ctx.fillRect(-162, 4, 324, 16);

  // Panoramic Windows + Windshield
  ctx.fillStyle = '#BAE6FD';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.5;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.roundRect(-145 + i * 62, -56, 50, 44, 8);
    ctx.fill(); ctx.stroke();
  }
  // Front windshield
  ctx.fillStyle = '#7DD3FC';
  ctx.beginPath();
  ctx.roundRect(108, -56, 44, 48, [8, 20, 8, 8]);
  ctx.fill(); ctx.stroke();

  // Roof GPS Beacon
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.roundRect(65, -88, 34, 13, 6);
  ctx.fill(); ctx.stroke();

  // Headlight & Taillight
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath(); ctx.roundRect(154, 24, 14, 16, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#EF4444';
  ctx.beginPath(); ctx.roundRect(-168, 22, 10, 18, 4); ctx.fill(); ctx.stroke();

  // Wheels
  [-95, 95].forEach(wx => {
    ctx.fillStyle = '#1E293B';
    ctx.beginPath(); ctx.arc(wx, 54, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath(); ctx.arc(wx, 54, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    for (let s = 0; s < 3; s++) {
      const a = t * 9 + (s * Math.PI * 2) / 3;
      ctx.beginPath(); ctx.moveTo(wx, 54);
      ctx.lineTo(wx + Math.cos(a) * 11, 54 + Math.sin(a) * 11);
      ctx.stroke();
    }
  });

  ctx.restore();
  ctx.restore();
};
