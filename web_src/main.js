import {
  ACCESSORIES_LIST,
  CUSTOMIZATION_OPTIONS,
  DISTRICTS,
  INITIAL_PROFILES,
  LOADING_SLIDES,
  WEAPONS_LIST
} from './data/worldData.js';
import { drawRockstarFullMap, drawRockstarMiniMap } from './engine/MapRenderer.js';
import { World3D } from './engine/World3D.js';

const state = {
  screen: 'menu', // menu | loading | hud
  modal: null,    // null | map | custom | settings | wheel
  hasEnteredWorld: false,
  activeProtagonist: 'ethan',
  profiles: JSON.parse(JSON.stringify(INITIAL_PROFILES)),
  loadingProgress: 0,
  loadingSlide: 0,
  loadingTimer: null,
  mapLayer: 'macro',
  selectedDistrict: DISTRICTS[0],
  headingUpRadar: false,
  highTraffic: true,
  latestTelemetry: null,
  toastTimer: null
};

const $ = (id) => document.getElementById(id);

const world = new World3D(
  $('world-canvas'),
  state.profiles[state.activeProtagonist],
  {
    isGameplayActive: () => state.screen === 'hud' && !state.modal,
    onTelemetry: (tel) => {
      state.latestTelemetry = tel;
      if (state.screen === 'hud') {
        updateHudTelemetry(tel);
      }
      if (state.modal === 'map') {
        drawRockstarFullMap($('fullmap-canvas'), world, state.mapLayer, state.selectedDistrict, tel);
      }
    },
    onStashCollected: (val) => {
      const p = state.profiles[state.activeProtagonist];
      p.cash += val;
      refreshProfileUI();
      showToast(`+$${val.toLocaleString()} CONTRABAND COLLECTED`);
    },
    onClearWanted: (msg) => {
      refreshStarsUI(0);
      showToast(msg);
    },
    onToast: (msg) => showToast(msg)
  }
);

function showScreen(name) {
  state.screen = name;
  $('screen-menu').classList.toggle('active', name === 'menu');
  $('screen-loading').classList.toggle('active', name === 'loading');
  $('screen-hud').classList.toggle('active', name === 'hud');
}

function openModal(name) {
  state.modal = name;
  $('screen-map').classList.toggle('active', name === 'map');
  $('screen-custom').classList.toggle('active', name === 'custom');
  $('screen-settings').classList.toggle('active', name === 'settings');
  $('screen-wheel').classList.toggle('active', name === 'wheel');

  world.setStudioPreview(name === 'custom');

  if (name === 'map') {
    renderDistrictList();
    drawRockstarFullMap($('fullmap-canvas'), world, state.mapLayer, state.selectedDistrict, state.latestTelemetry);
  } else if (name === 'custom') {
    renderCustomization();
  } else if (name === 'wheel') {
    renderRadialWheel();
  }
}

window.handleAndroidBack = () => {
  if (state.modal) {
    openModal(null);
    return true;
  }
  if (state.screen === 'loading') {
    clearInterval(state.loadingTimer);
    showScreen('menu');
    return true;
  }
  if (state.screen === 'hud') {
    showScreen('menu');
    return true;
  }
  return false;
};

function showToast(text) {
  const el = $('hud-toast');
  el.textContent = text;
  el.classList.remove('hidden');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
}

function refreshProfileUI() {
  const p = state.profiles[state.activeProtagonist];
  const isEthan = p.id === 'ethan';
  const wObj = WEAPONS_LIST.find((w) => w.id === p.weapon) || WEAPONS_LIST[0];

  $('menu-prot-name').textContent = p.name.toUpperCase();
  $('menu-sector-info').textContent = `${p.origin.toUpperCase()} • ${p.vehicle.toUpperCase()}`;
  $('menu-cash-info').textContent = `$${p.cash.toLocaleString()}`;

  $('btn-hud-switch').textContent = `${isEthan ? 'ETHAN' : 'NADIA'} ⇄`;
  $('hud-cash').textContent = `$${p.cash.toLocaleString()}`;
  $('hud-equipped-weapon').textContent = wObj.short;
  $('btn-resume-world').classList.toggle('hidden', !state.hasEnteredWorld);

  world.rebuildCharacter(p);
}

function refreshStarsUI(w) {
  const el = $('hud-stars');
  el.textContent = '★'.repeat(w) + '☆'.repeat(5 - w);
  el.classList.remove('alert-red', 'alert-blue');
  if (w > 0) {
    el.classList.add(Math.floor(performance.now() / 280) % 2 === 0 ? 'alert-red' : 'alert-blue');
  }
}

// ==================== LOADING SEQUENCE ====================
function startLoadingSequence() {
  clearInterval(state.loadingTimer);
  state.loadingProgress = 0;
  state.loadingSlide = 0;
  showScreen('loading');
  renderLoadingSlide();

  state.loadingTimer = setInterval(() => {
    state.loadingProgress += 0.012;
    const pct = Math.min(100, Math.round(state.loadingProgress * 100));
    $('loading-fill').style.width = `${pct}%`;
    $('loading-percent').textContent = `${pct}%`;

    const nextSlide = Math.min(
      LOADING_SLIDES.length - 1,
      Math.floor(state.loadingProgress * LOADING_SLIDES.length)
    );
    if (nextSlide !== state.loadingSlide) {
      state.loadingSlide = nextSlide;
      renderLoadingSlide();
    }

    if (state.loadingProgress >= 1) {
      clearInterval(state.loadingTimer);
      enterWorld();
    }
  }, 85);
}

function renderLoadingSlide() {
  const slide = LOADING_SLIDES[state.loadingSlide];
  const stage = $('loading-stage');
  $('loading-img').src = slide.image;
  $('loading-ambient-bg').style.backgroundImage = `url('${slide.image}')`;

  stage.classList.toggle('native-16x9', slide.isNative16x9);
  stage.classList.toggle('framed-card', !slide.isNative16x9);

  $('loading-region-tag').textContent = slide.tag;
  $('loading-slide-title').textContent = slide.title;
  $('loading-slide-tip').textContent = slide.tip;
  $('loading-status-line').textContent = slide.status;
  $('loading-text-block').style.opacity = slide.isSplashWithBar ? '0.0' : '1';

  const dotsEl = $('loading-dots');
  dotsEl.innerHTML = '';
  LOADING_SLIDES.forEach((_, idx) => {
    const dot = document.createElement('span');
    dot.className = `loading-dot${idx === state.loadingSlide ? ' active' : ''}`;
    dot.onclick = () => {
      state.loadingSlide = idx;
      renderLoadingSlide();
    };
    dotsEl.appendChild(dot);
  });
}

function enterWorld() {
  clearInterval(state.loadingTimer);
  state.hasEnteredWorld = true;
  refreshProfileUI();
  showScreen('hud');
  openModal(null);
  showToast('WESTBRIDGE • NEW YORK STATE');
}

// ==================== IN-GAME HUD & ROCKSTAR MINIMAP ====================
function updateHudTelemetry(tel) {
  $('hud-district-name').textContent = tel.district.name.toUpperCase();
  $('hud-gps-dist').textContent = tel.hasWaypoint
    ? `GPS ${tel.wpDist}M • ${tel.district.landmark.toUpperCase()}`
    : `${tel.district.landmark.toUpperCase()} • FREE ROAM`;
  $('hud-speed').textContent = tel.mph;
  $('hud-mode-label').textContent = tel.inVehicle ? 'MPH' : 'FOOT';
  $('btn-car-toggle').textContent = tel.inVehicle ? 'EXIT CAR' : 'ENTER CAR';
  $('btn-gas').textContent = tel.inVehicle ? 'GAS' : 'WALK';
  $('btn-nitro').textContent = tel.inVehicle ? 'NITRO' : 'SPRINT';
  $('bar-health').style.width = `${Math.max(0, Math.min(100, Math.round(tel.health)))}%`;
  $('bar-armor').style.width = `${Math.max(0, Math.min(100, Math.round(tel.armor)))}%`;
  $('bar-nitro').style.width = `${Math.round(tel.nitro)}%`;

  const activeWeapon = state.profiles[state.activeProtagonist].weapon;
  $('btn-attack').textContent = activeWeapon === 'unarmed' ? 'PUNCH' : 'FIRE';
  $('hud-reticle').classList.toggle('hidden', tel.inVehicle || activeWeapon === 'unarmed' || tel.inPrisonCustody);

  refreshStarsUI(tel.wantedStars);

  // GTA 6 NYPD Sighted vs Searching indicator
  const searchPill = $('hud-search-pill');
  if (tel.wantedStars > 0) {
    searchPill.classList.remove('hidden');
    $('hud-search-label').textContent = tel.wantedState === 'sighted'
      ? 'NYPD SIGHTED — BREAK LOS'
      : 'NYPD SEARCHING — EVADE ZONE';
    const pct = Math.max(0, Math.min(100, (tel.searchZone.cooldown / tel.searchZone.maxCooldown) * 100));
    $('bar-search-cd').style.width = `${pct}%`;
  } else {
    searchPill.classList.add('hidden');
  }

  // Enterable Store Interaction & Robbery Prompt
  const storeBar = $('store-prompt-bar');
  if (tel.activeStore && !tel.inPrisonCustody) {
    storeBar.classList.remove('hidden');
    $('store-prompt-name').textContent = tel.activeStore.name.toUpperCase();
  } else {
    storeBar.classList.add('hidden');
  }

  // Prison Custody Banner
  const custodyBar = $('prison-custody-bar');
  if (tel.inPrisonCustody) {
    custodyBar.classList.remove('hidden');
    $('prison-countdown').textContent = `RELEASE IN ${Math.max(1, tel.prisonTimer)}S`;
  } else {
    custodyBar.classList.add('hidden');
  }

  drawRockstarMiniMap($('minimap-canvas'), tel, state.headingUpRadar, tel.wantedStars, performance.now());
}

// ==================== GTA VI RADIAL WEAPON & ACCESSORY WHEEL ====================
function renderRadialWheel() {
  const p = state.profiles[state.activeProtagonist];
  $('wheel-char-tag').textContent = `${p.name.toUpperCase()} • WEAPONS & ACCESSORIES`;

  const items = [
    ...WEAPONS_LIST.map((w) => ({ kind: 'weapon', ...w })),
    ...ACCESSORIES_LIST.map((a) => ({ kind: 'acc', ...a }))
  ];

  const svg = $('wheel-svg');
  svg.innerHTML = '';
  const total = items.length;
  const innerR = 84;
  const outerR = 205;
  const gapRad = 0.045;

  items.forEach((item, idx) => {
    const startAngle = -Math.PI / 2 + (idx / total) * Math.PI * 2 + gapRad / 2;
    const endAngle = -Math.PI / 2 + ((idx + 1) / total) * Math.PI * 2 - gapRad / 2;
    const midAngle = (startAngle + endAngle) / 2;

    const x1 = Math.cos(startAngle) * innerR;
    const y1 = Math.sin(startAngle) * innerR;
    const x2 = Math.cos(startAngle) * outerR;
    const y2 = Math.sin(startAngle) * outerR;
    const x3 = Math.cos(endAngle) * outerR;
    const y3 = Math.sin(endAngle) * outerR;
    const x4 = Math.cos(endAngle) * innerR;
    const y4 = Math.sin(endAngle) * innerR;

    const d = [
      `M ${x1} ${y1}`,
      `L ${x2} ${y2}`,
      `A ${outerR} ${outerR} 0 0 1 ${x3} ${y3}`,
      `L ${x4} ${y4}`,
      `A ${innerR} ${innerR} 0 0 0 ${x1} ${y1}`,
      'Z'
    ].join(' ');

    const isSelectedWeapon = item.kind === 'weapon' && p.weapon === item.id;
    const isEquippedAcc = item.kind === 'acc' && p.accessories.includes(item.id);

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    path.setAttribute(
      'class',
      `wheel-wedge${isSelectedWeapon ? ' active-weapon' : ''}${isEquippedAcc ? ' active-acc' : ''}`
    );
    path.onclick = () => {
      if (item.kind === 'weapon') {
        p.weapon = item.id;
        showToast(`EQUIPPED ${item.name.toUpperCase()}`);
      } else {
        if (p.accessories.includes(item.id)) {
          p.accessories = p.accessories.filter((a) => a !== item.id);
          showToast(`REMOVED ${item.name.toUpperCase()}`);
        } else {
          p.accessories.push(item.id);
          showToast(`EQUIPPED ${item.name.toUpperCase()}`);
        }
      }
      refreshProfileUI();
      renderRadialWheel();
    };
    svg.appendChild(path);

    const lx = Math.cos(midAngle) * 145;
    const ly = Math.sin(midAngle) * 145;

    const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.setAttribute('x', lx);
    label.setAttribute('y', ly - 3);
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('class', 'wheel-label');
    label.textContent = item.short;
    svg.appendChild(label);

    const sub = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    sub.setAttribute('x', lx);
    sub.setAttribute('y', ly + 10);
    sub.setAttribute('text-anchor', 'middle');
    sub.setAttribute('class', 'wheel-sublabel');
    sub.textContent = item.kind === 'weapon' ? 'WEAPON' : (isEquippedAcc ? 'EQUIPPED' : 'GEAR');
    svg.appendChild(sub);
  });

  const activeW = WEAPONS_LIST.find((w) => w.id === p.weapon) || WEAPONS_LIST[0];
  $('wheel-center-title').textContent = activeW.name.toUpperCase();
  $('wheel-center-sub').textContent = activeW.desc;
  const gearNames = p.accessories.map((id) => ACCESSORIES_LIST.find((a) => a.id === id)?.short || id);
  $('wheel-active-gear').textContent = gearNames.length ? `GEAR: ${gearNames.join(' • ')}` : 'GEAR: NONE';
}

// ==================== DUAL MAP MODAL ====================
function renderDistrictList() {
  const list = $('map-district-list');
  list.innerHTML = '';
  for (const d of DISTRICTS) {
    const item = document.createElement('div');
    item.className = `district-item${state.selectedDistrict.id === d.id ? ' selected' : ''}`;
    item.innerHTML = `
      <div class="district-item-top">
        <span>${d.name}</span>
        <span style="color:${d.color}">${d.threat}</span>
      </div>
      <div class="district-item-sub">${d.subtitle}</div>
    `;
    item.onclick = () => {
      state.selectedDistrict = d;
      world.setWaypoint(d.x, d.z);
      renderDistrictList();
      drawRockstarFullMap($('fullmap-canvas'), world, state.mapLayer, state.selectedDistrict, state.latestTelemetry);
    };
    list.appendChild(item);
  }
}

// ==================== LIVE 3D CHARACTER CUSTOMIZATION ====================
function renderCustomization() {
  const p = state.profiles[state.activeProtagonist];
  $('tab-ethan').classList.toggle('active', p.id === 'ethan');
  $('tab-nadia').classList.toggle('active', p.id === 'nadia');
  $('custom-codename').textContent = p.codename;
  $('custom-name').textContent = p.name.toUpperCase();
  $('custom-bio').textContent = p.bio;

  $('custom-stats').innerHTML = Object.entries(p.stats).map(([k, v]) => `
    <div class="stat-pill">
      <div class="stat-pill-row"><span>${k.toUpperCase()}</span><span>${v}</span></div>
      <div class="vital-track"><div class="vital-fill armor" style="width:${v}%;background:#e6c367"></div></div>
    </div>
  `).join('');

  const outfitsEl = $('opt-outfits');
  outfitsEl.innerHTML = '';
  CUSTOMIZATION_OPTIONS.outfits[p.id].forEach((o) => {
    const btn = document.createElement('button');
    btn.className = `opt-card${p.outfit === o.id ? ' selected' : ''}`;
    btn.innerHTML = `<strong>${o.label}</strong><span>${o.note}</span>`;
    btn.onclick = () => {
      p.outfit = o.id;
      refreshProfileUI();
      renderCustomization();
    };
    outfitsEl.appendChild(btn);
  });

  const hairEl = $('opt-hair');
  hairEl.innerHTML = '';
  CUSTOMIZATION_OPTIONS.hair[p.id].forEach((h) => {
    const btn = document.createElement('button');
    btn.className = `opt-card${p.hairStyle === h.id ? ' selected' : ''}`;
    btn.innerHTML = `<strong>${h.label}</strong><span>${h.note}</span>`;
    btn.onclick = () => {
      p.hairStyle = h.id;
      refreshProfileUI();
      renderCustomization();
    };
    hairEl.appendChild(btn);
  });

  const vehEl = $('opt-vehicles');
  vehEl.innerHTML = '';
  CUSTOMIZATION_OPTIONS.vehicles.forEach((v) => {
    const btn = document.createElement('button');
    btn.className = `opt-card${p.vehicle === v.id ? ' selected' : ''}`;
    btn.innerHTML = `<strong>${v.id}</strong><span>${v.note}</span>`;
    btn.onclick = () => {
      p.vehicle = v.id;
      p.vehicleColor = v.color;
      refreshProfileUI();
      renderCustomization();
    };
    vehEl.appendChild(btn);
  });

  const perkEl = $('opt-perks');
  perkEl.innerHTML = '';
  CUSTOMIZATION_OPTIONS.perks.forEach((pk) => {
    const btn = document.createElement('button');
    btn.className = `opt-card${p.perk === pk.id ? ' selected' : ''}`;
    btn.innerHTML = `<strong>${pk.id}</strong><span>${pk.note}</span>`;
    btn.onclick = () => {
      p.perk = pk.id;
      renderCustomization();
    };
    perkEl.appendChild(btn);
  });
}

// ==================== EVENT WIRING ====================
$('btn-enter-state').onclick = startLoadingSequence;
$('btn-resume-world').onclick = enterWorld;
$('btn-menu-protagonist').onclick = () => {
  state.activeProtagonist = state.activeProtagonist === 'ethan' ? 'nadia' : 'ethan';
  refreshProfileUI();
};
$('btn-menu-custom').onclick = () => openModal('custom');
$('btn-menu-maps').onclick = () => openModal('map');
$('btn-menu-settings').onclick = () => openModal('settings');

$('btn-loading-back').onclick = () => {
  clearInterval(state.loadingTimer);
  showScreen('menu');
};
$('btn-slide-prev').onclick = () => {
  state.loadingSlide = (state.loadingSlide - 1 + LOADING_SLIDES.length) % LOADING_SLIDES.length;
  renderLoadingSlide();
};
$('btn-slide-next').onclick = () => {
  state.loadingSlide = (state.loadingSlide + 1) % LOADING_SLIDES.length;
  renderLoadingSlide();
};
$('btn-skip-loading').onclick = enterWorld;

$('btn-open-map').onclick = () => openModal('map');
$('btn-map-back').onclick = () => openModal(null);
$('tab-map-macro').onclick = () => {
  state.mapLayer = 'macro';
  $('tab-map-macro').classList.add('active');
  $('tab-map-westbridge').classList.remove('active');
  drawRockstarFullMap($('fullmap-canvas'), world, state.mapLayer, state.selectedDistrict, state.latestTelemetry);
};
$('tab-map-westbridge').onclick = () => {
  state.mapLayer = 'westbridge';
  $('tab-map-westbridge').classList.add('active');
  $('tab-map-macro').classList.remove('active');
  drawRockstarFullMap($('fullmap-canvas'), world, state.mapLayer, state.selectedDistrict, state.latestTelemetry);
};
$('fullmap-canvas').onclick = (e) => {
  const rect = e.target.getBoundingClientRect();
  const nx = (e.clientX - rect.left) / rect.width;
  const nz = (e.clientY - rect.top) / rect.height;
  const isWest = state.mapLayer === 'westbridge';
  const minX = isWest ? -640 : -700;
  const maxX = isWest ? 80 : 700;
  const minZ = isWest ? -620 : -680;
  const maxZ = isWest ? 140 : 680;
  world.setWaypoint(minX + nx * (maxX - minX), minZ + nz * (maxZ - minZ));
  drawRockstarFullMap($('fullmap-canvas'), world, state.mapLayer, state.selectedDistrict, state.latestTelemetry);
};
$('btn-fast-travel').onclick = () => {
  const d = state.selectedDistrict;
  world.fastTravel(d.x, d.z);
  enterWorld();
  showToast(`FAST TRAVELED TO ${d.name.toUpperCase()}`);
};

$('btn-custom-back').onclick = () => openModal(null);
$('tab-ethan').onclick = () => {
  state.activeProtagonist = 'ethan';
  refreshProfileUI();
  renderCustomization();
};
$('tab-nadia').onclick = () => {
  state.activeProtagonist = 'nadia';
  refreshProfileUI();
  renderCustomization();
};
$('btn-open-wheel-from-custom').onclick = () => openModal('wheel');
$('btn-custom-deploy').onclick = () => {
  if (state.hasEnteredWorld) {
    openModal(null);
    showScreen('hud');
  } else {
    openModal(null);
    startLoadingSequence();
  }
};

$('btn-wheel-close').onclick = () => openModal(null);
$('btn-hud-wheel').onclick = () => openModal('wheel');
$('btn-settings-back').onclick = () => openModal(null);

$('btn-toggle-radar-rot').onclick = (e) => {
  state.headingUpRadar = !state.headingUpRadar;
  e.target.textContent = state.headingUpRadar ? 'ON' : 'OFF';
  e.target.classList.toggle('active', state.headingUpRadar);
};

$('btn-toggle-traffic').onclick = (e) => {
  state.highTraffic = !state.highTraffic;
  e.target.textContent = state.highTraffic ? 'HIGH' : 'LOW';
  e.target.classList.toggle('active', state.highTraffic);
  world.traffic.forEach((c, i) => {
    c.grp.visible = state.highTraffic || i < 4;
  });
};

$('btn-hud-switch').onclick = () => {
  state.activeProtagonist = state.activeProtagonist === 'ethan' ? 'nadia' : 'ethan';
  refreshProfileUI();
  showToast(`SWITCHED TO ${state.profiles[state.activeProtagonist].name.toUpperCase()}`);
};
$('btn-hud-pause').onclick = () => showScreen('menu');

$('btn-car-toggle').onclick = () => {
  const inCar = world.toggleVehicle();
  showToast(inCar ? 'ENTERED VEHICLE' : 'ON FOOT');
};

$('btn-pay-bail').onclick = () => {
  const p = state.profiles[state.activeProtagonist];
  const bail = Math.min(p.cash, 1200);
  p.cash -= bail;
  world.payBail();
  refreshProfileUI();
};

// Store Interactions & Robbery
function handleStoreBuy(type) {
  const p = state.profiles[state.activeProtagonist];
  const cost = type === 'armor' ? 450 : 200;
  if (p.cash < cost) {
    showToast('NOT ENOUGH CASH');
    return;
  }
  const res = world.buyFromActiveStore(type);
  if (res) {
    p.cash -= res.cost;
    refreshProfileUI();
    showToast(res.msg);
  }
}
$('btn-store-armor').onclick = () => handleStoreBuy('armor');
$('btn-store-heal').onclick = () => handleStoreBuy('heal');
$('btn-store-rob').onclick = () => {
  const loot = world.robActiveStore();
  if (loot > 0) {
    const p = state.profiles[state.activeProtagonist];
    p.cash += loot;
    refreshProfileUI();
    showToast(`+$${loot.toLocaleString()} REGISTER ROBBED!`);
  }
};

// ==================== 360-DEGREE TOUCH-DRAG CAMERA ORBIT ====================
function attachOrbitDrag(el, allowDoubleTap) {
  let dragId = null;
  let lastX = 0;
  let lastY = 0;
  let lastTapTime = 0;

  el.addEventListener('pointerdown', (e) => {
    // Do not intercept clicks on interactive buttons/cards inside studio-left-hud
    if (e.target.closest('button')) return;
    dragId = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    el.setPointerCapture(e.pointerId);

    if (allowDoubleTap) {
      const now = performance.now();
      if (now - lastTapTime < 280) {
        world.cycleCamera();
      }
      lastTapTime = now;
    }
  });

  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dragId) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    world.rotateCamera(dx, dy);
  });

  const endDrag = (e) => {
    if (e.pointerId === dragId) dragId = null;
  };
  el.addEventListener('pointerup', endDrag);
  el.addEventListener('pointercancel', endDrag);
}

attachOrbitDrag($('world-canvas'), true);
attachOrbitDrag($('studio-drag-area'), false);

// ==================== HOLD CONTROLS & ANALOG JOYSTICK ====================
function bindHold(el, onState) {
  const start = (e) => { e.preventDefault(); onState(1); };
  const end = (e) => { e.preventDefault(); onState(0); };
  el.addEventListener('pointerdown', start);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('pointerleave', end);
}
bindHold($('btn-gas'), (v) => { world.input.throttle = v; });
bindHold($('btn-brake'), (v) => { world.input.brake = v; });
bindHold($('btn-nitro'), (v) => { world.input.nitro = !!v; });
bindHold($('btn-attack'), (v) => { world.input.attack = !!v; });

const joyZone = $('joystick-zone');
const joyKnob = $('joystick-knob');
let joyActiveId = null;

joyZone.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  joyActiveId = e.pointerId;
  joyZone.setPointerCapture(e.pointerId);
  updateJoy(e);
});
joyZone.addEventListener('pointermove', (e) => {
  if (e.pointerId === joyActiveId) updateJoy(e);
});
const resetJoy = (e) => {
  if (e.pointerId === joyActiveId) {
    joyActiveId = null;
    joyKnob.style.transform = 'translate(0px, 0px)';
    world.input.joyX = 0;
    world.input.joyY = 0;
  }
};
joyZone.addEventListener('pointerup', resetJoy);
joyZone.addEventListener('pointercancel', resetJoy);

function updateJoy(e) {
  const rect = joyZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.36;
  let dx = e.clientX - cx;
  let dy = e.clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  world.input.joyX = dx / maxR;
  world.input.joyY = dy / maxR;
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'w' || e.key === 'ArrowUp') world.input.throttle = 1;
  if (e.key === 's' || e.key === 'ArrowDown') world.input.brake = 1;
  if (e.key === 'a' || e.key === 'ArrowLeft') world.input.steer = 1;
  if (e.key === 'd' || e.key === 'ArrowRight') world.input.steer = -1;
  if (e.key === 'Shift') world.input.nitro = true;
  if (e.key === ' ') world.input.attack = true;
  if (e.key === 'f' || e.key === 'F') $('btn-car-toggle').click();
  if (e.key === 'm' || e.key === 'M') openModal(state.modal === 'map' ? null : 'map');
  if (e.key === 'q' || e.key === 'Q' || e.key === 'Tab') {
    e.preventDefault();
    openModal(state.modal === 'wheel' ? null : 'wheel');
  }
});
window.addEventListener('keyup', (e) => {
  if (e.key === 'w' || e.key === 'ArrowUp') world.input.throttle = 0;
  if (e.key === 's' || e.key === 'ArrowDown') world.input.brake = 0;
  if (e.key === 'a' || e.key === 'ArrowLeft' || e.key === 'd' || e.key === 'ArrowRight') world.input.steer = 0;
  if (e.key === 'Shift') world.input.nitro = false;
  if (e.key === ' ') world.input.attack = false;
});

refreshProfileUI();
