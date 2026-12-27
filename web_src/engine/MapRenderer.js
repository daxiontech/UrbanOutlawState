import { BEACH_BOUNDS, DISTRICTS, PRISON_BOUNDS } from '../data/worldData.js';

export function drawRockstarMiniMap(canvas, tel, headingUp, wantedStars, timeNow) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#252932';
  ctx.fillRect(0, 0, w, h);

  const scale = 0.56;
  const flash = Math.floor(timeNow / 240) % 2 === 0;

  ctx.save();
  ctx.translate(w / 2, h / 2);
  if (headingUp) ctx.rotate(tel.heading - Math.PI);
  ctx.translate(-tel.x * scale, -tel.z * scale);

  // Water
  ctx.fillStyle = '#14263c';
  ctx.fillRect(-15 * scale, -800 * scale, 150 * scale, 1600 * scale);
  ctx.fillRect(-850 * scale, 210 * scale, 1700 * scale, 560 * scale);
  ctx.fillRect(340 * scale, -600 * scale, 160 * scale, 1300 * scale);

  // Sandy Beach Strip
  ctx.fillStyle = '#8b7a55';
  ctx.fillRect(
    (BEACH_BOUNDS.cx - BEACH_BOUNDS.w / 2) * scale,
    (BEACH_BOUNDS.cz - BEACH_BOUNDS.d / 2) * scale,
    BEACH_BOUNDS.w * scale,
    BEACH_BOUNDS.d * scale
  );

  // Liberty Island
  ctx.fillStyle = '#252932';
  ctx.beginPath();
  ctx.arc(-260 * scale, 420 * scale, 46 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Roads
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#11141a';
  for (const r of tel.roads) {
    ctx.lineWidth = r.width * scale + 3;
    ctx.beginPath(); ctx.moveTo(r.x1 * scale, r.z1 * scale); ctx.lineTo(r.x2 * scale, r.z2 * scale); ctx.stroke();
  }
  ctx.strokeStyle = '#484f5e';
  for (const r of tel.roads) {
    ctx.lineWidth = r.width * scale;
    ctx.beginPath(); ctx.moveTo(r.x1 * scale, r.z1 * scale); ctx.lineTo(r.x2 * scale, r.z2 * scale); ctx.stroke();
  }

  // Buildings & Prison
  ctx.lineWidth = 1;
  for (const b of tel.blocks) {
    const isPrison = Math.abs(b.x - PRISON_BOUNDS.cx) < 2 && Math.abs(b.z - PRISON_BOUNDS.cz) < 2;
    const bx = (b.x - b.w / 2) * scale;
    const bz = (b.z - b.d / 2) * scale;
    ctx.fillStyle = isPrison ? '#2c2520' : '#181b22';
    ctx.strokeStyle = isPrison ? '#fb923c' : '#2e3440';
    ctx.fillRect(bx, bz, b.w * scale, b.d * scale);
    ctx.strokeRect(bx, bz, b.w * scale, b.d * scale);
  }

  // Enterable Stores
  for (const st of (tel.stores || [])) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(st.x * scale - 4.5, st.z * scale - 4.5, 9, 9);
    ctx.fillStyle = st.robbedCooldown > 0 ? '#6b7280' : st.accent;
    ctx.fillRect(st.x * scale - 2.5, st.z * scale - 2.5, 5, 5);
  }

  // Westbridge Customs & Prison Icon
  ctx.fillStyle = '#e6c367';
  ctx.beginPath(); ctx.arc(-380 * scale, -385 * scale, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fb923c';
  ctx.fillRect(PRISON_BOUNDS.cx * scale - 4, PRISON_BOUNDS.cz * scale - 4, 8, 8);

  // Stashes
  for (const s of tel.stashes) {
    if (s.collected) continue;
    ctx.fillStyle = '#34a853';
    ctx.fillRect(s.x * scale - 3, s.z * scale - 3, 6, 6);
  }

  // Nearby Civilian NPCs
  for (const npc of (tel.npcs || [])) {
    if (npc.downedTimer > 0) continue;
    ctx.fillStyle = npc.behavior === 'stopped_by_cop' ? '#fbbf24' : 'rgba(203, 213, 225, 0.72)';
    ctx.fillRect(npc.x * scale - 1.2, npc.z * scale - 1.2, 2.4, 2.4);
  }

  // GTA 6 Wanted Search Zone
  if (wantedStars > 0 && tel.searchZone) {
    const szx = tel.searchZone.x * scale;
    const szz = tel.searchZone.z * scale;
    const szr = tel.searchZone.radius * scale;
    ctx.save();
    ctx.fillStyle = flash ? 'rgba(224, 72, 86, 0.14)' : 'rgba(59, 130, 246, 0.14)';
    ctx.beginPath(); ctx.arc(szx, szz, szr, 0, Math.PI * 2); ctx.fill();
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = flash ? '#ef4444' : '#3b82f6';
    ctx.beginPath(); ctx.arc(szx, szz, szr, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = flash ? 'rgba(239, 68, 68, 0.55)' : 'rgba(59, 130, 246, 0.55)';
    ctx.beginPath(); ctx.arc(szx, szz, szr * 0.55, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(szx - szr, szz); ctx.lineTo(szx + szr, szz); ctx.moveTo(szx, szz - szr); ctx.lineTo(szx, szz + szr); ctx.stroke();
    ctx.restore();
  }

  // Traffic & NYPD Cruisers + Foot Officers
  for (const car of tel.traffic) {
    if (car.cop) {
      if (wantedStars > 0) {
        const angle = Math.atan2(car.vz, car.vx);
        ctx.fillStyle = flash ? 'rgba(224, 72, 86, 0.28)' : 'rgba(59, 130, 246, 0.28)';
        ctx.beginPath();
        ctx.moveTo(car.x * scale, car.z * scale);
        ctx.arc(car.x * scale, car.z * scale, 42, angle - 0.45, angle + 0.45);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = wantedStars > 0 ? (flash ? '#ef4444' : '#3b82f6') : '#93c5fd';
      ctx.beginPath(); ctx.arc(car.x * scale, car.z * scale, 3.8, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#9ca3af';
      ctx.fillRect(car.x * scale - 1.5, car.z * scale - 1.5, 3, 3);
    }
  }

  for (const off of (tel.officers || [])) {
    if (!off.onFoot || off.downedTimer > 0) continue;
    ctx.fillStyle = wantedStars > 0 ? (flash ? '#ef4444' : '#3b82f6') : '#60a5fa';
    ctx.beginPath(); ctx.arc(off.x * scale, off.z * scale, 2.8, 0, Math.PI * 2); ctx.fill();
  }

  // GPS Route Line
  if (tel.hasWaypoint) {
    ctx.strokeStyle = '#e6c367';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(tel.x * scale, tel.z * scale); ctx.lineTo(tel.waypoint.x * scale, tel.waypoint.z * scale); ctx.stroke();
    ctx.fillStyle = '#e6c367';
    ctx.beginPath(); ctx.arc(tel.waypoint.x * scale, tel.waypoint.z * scale, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#111318'; ctx.lineWidth = 1.5; ctx.stroke();
  }

  ctx.restore();

  if (wantedStars > 0 && tel.wantedState === 'sighted') {
    ctx.strokeStyle = flash ? 'rgba(239, 68, 68, 0.85)' : 'rgba(59, 130, 246, 0.85)';
    ctx.lineWidth = 5;
    ctx.strokeRect(2.5, 2.5, w - 5, h - 5);
  }

  const northAngle = headingUp ? (tel.heading - Math.PI) : 0;
  const nx = w / 2 + Math.sin(northAngle) * (h * 0.4);
  const ny = h / 2 - Math.cos(northAngle) * (h * 0.4);
  ctx.fillStyle = '#111318';
  ctx.beginPath(); ctx.arc(nx, ny, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f3f4f6';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', nx, ny + 0.5);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  if (!headingUp) ctx.rotate(-tel.heading + Math.PI);
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#090b10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -8.5); ctx.lineTo(6.5, 6.5); ctx.lineTo(0, 3); ctx.lineTo(-6.5, 6.5);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function drawRockstarFullMap(canvas, world, mapLayer, selectedDistrict, tel) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#20242c';
  ctx.fillRect(0, 0, w, h);

  const isWest = mapLayer === 'westbridge';
  const minX = isWest ? -640 : -700;
  const maxX = isWest ? 80 : 700;
  const minZ = isWest ? -620 : -680;
  const maxZ = isWest ? 140 : 680;

  const toPx = (wx, wz) => [((wx - minX) / (maxX - minX)) * w, ((wz - minZ) / (maxZ - minZ)) * h];
  const scaleX = w / (maxX - minX);
  const scaleZ = h / (maxZ - minZ);

  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let gx = -600; gx <= 600; gx += 100) {
    const [sx] = toPx(gx, 0);
    ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, h); ctx.stroke();
    const [, sy] = toPx(0, gx);
    ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(w, sy); ctx.stroke();
  }

  // Water & Beach
  ctx.fillStyle = '#132438';
  const [hx1, hz1] = toPx(-15, -700); const [hx2, hz2] = toPx(135, 700);
  ctx.fillRect(hx1, hz1, hx2 - hx1, hz2 - hz1);
  const [bx1, bz1] = toPx(-700, 210); const [bx2, bz2] = toPx(700, 700);
  ctx.fillRect(bx1, bz1, bx2 - bx1, bz2 - bz1);
  const [ex1, ez1] = toPx(340, -600); const [ex2, ez2] = toPx(500, 700);
  ctx.fillRect(ex1, ez1, ex2 - ex1, ez2 - ez1);

  const [sbx, sbz] = toPx(BEACH_BOUNDS.cx - BEACH_BOUNDS.w / 2, BEACH_BOUNDS.cz - BEACH_BOUNDS.d / 2);
  ctx.fillStyle = '#8b7a55';
  ctx.fillRect(sbx, sbz, BEACH_BOUNDS.w * scaleX, BEACH_BOUNDS.d * scaleZ);

  const [lx, ly] = toPx(-260, 420);
  ctx.fillStyle = '#20242c';
  ctx.beginPath(); ctx.arc(lx, ly, 44 * scaleX, 0, Math.PI * 2); ctx.fill();

  const roads = tel?.roads || [];
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#111419';
  for (const r of roads) {
    const [ax, ay] = toPx(r.x1, r.z1); const [bx, by] = toPx(r.x2, r.z2);
    ctx.lineWidth = r.width * scaleX + 4;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  }
  ctx.strokeStyle = '#4e5566';
  for (const r of roads) {
    const [ax, ay] = toPx(r.x1, r.z1); const [bx, by] = toPx(r.x2, r.z2);
    ctx.lineWidth = r.width * scaleX;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  }

  for (const b of (tel?.blocks || [])) {
    const isPrison = Math.abs(b.x - PRISON_BOUNDS.cx) < 2 && Math.abs(b.z - PRISON_BOUNDS.cz) < 2;
    const [bx, bz] = toPx(b.x - b.w / 2, b.z - b.d / 2);
    ctx.fillStyle = isPrison ? '#2c241e' : '#161920';
    ctx.strokeStyle = isPrison ? '#fb923c' : '#2c323e';
    ctx.lineWidth = isPrison ? 1.8 : 1;
    ctx.fillRect(bx, bz, b.w * scaleX, b.d * scaleZ);
    ctx.strokeRect(bx, bz, b.w * scaleX, b.d * scaleZ);
  }

  // Stores on Full Map
  for (const st of (world.stores || [])) {
    const [sx, sy] = toPx(st.x, st.z);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(sx - 5, sy - 5, 10, 10);
    ctx.fillStyle = st.accent;
    ctx.fillRect(sx - 3, sy - 3, 6, 6);
  }

  if (world.wantedStars > 0 && world.searchZone) {
    const [szx, szy] = toPx(world.searchZone.x, world.searchZone.z);
    const szr = world.searchZone.radius * scaleX;
    ctx.save();
    ctx.fillStyle = 'rgba(224, 72, 86, 0.14)';
    ctx.beginPath(); ctx.arc(szx, szy, szr, 0, Math.PI * 2); ctx.fill();
    ctx.setLineDash([10, 6]);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(szx, szy, szr, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  for (const d of DISTRICTS) {
    const [dx, dy] = toPx(d.x, d.z);
    const selected = d.id === selectedDistrict.id;
    ctx.strokeStyle = selected ? '#e6c367' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = selected ? 2 : 1;
    ctx.beginPath(); ctx.arc(dx, dy, selected ? 34 : 22, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = selected ? '#f3e5ab' : '#d1d5db';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.name.toUpperCase(), dx, dy - 28);
  }

  for (const s of world.stashes) {
    if (s.collected) continue;
    const [sx, sy] = toPx(s.x, s.z);
    ctx.fillStyle = '#34a853';
    ctx.fillRect(sx - 4, sy - 4, 8, 8);
  }

  for (const car of world.traffic) {
    if (!car.cop) continue;
    const [cx, cy] = toPx(car.x, car.z);
    ctx.fillStyle = world.wantedStars > 0 ? '#ef4444' : '#60a5fa';
    ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill();
  }

  const [px, py] = toPx(world.playerPos.x, world.playerPos.z);
  if (world.hasWaypoint) {
    const [wx, wy] = toPx(world.waypoint.x, world.waypoint.z);
    ctx.strokeStyle = '#e6c367';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(wx, wy); ctx.stroke();
    ctx.fillStyle = '#e6c367';
    ctx.beginPath(); ctx.arc(wx, wy, 7, 0, Math.PI * 2); ctx.fill();
  }

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#111318'; ctx.lineWidth = 2.5; ctx.stroke();
}
