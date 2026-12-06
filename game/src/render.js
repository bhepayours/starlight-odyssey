// All drawing: the starfield, the galaxy map, the inside of a star system, the
// ship, the HUD with its resource figures, the discovery log, and the title,
// pause and ending screens. The renderer only reads state; it never changes it.
import { FIELD, FONT, PALETTE, RELICS_NEEDED, SHIPS } from './config.js';
import { createRandom } from './random.js';
import { resourceById } from './galaxy.js';

export const SCREEN_TITLE = 0;
export const SCREEN_GALAXY = 1;
export const SCREEN_SYSTEM = 2;
export const SCREEN_PAUSED = 3;
export const SCREEN_OVER = 4;

const STARS = (() => {
  const rnd = createRandom(20261204);
  const list = [];
  for (let i = 0; i < 180; i += 1) {
    list.push({ x: rnd() * FIELD.width, y: rnd() * FIELD.height, r: 0.5 + rnd() * 1.6, tw: rnd() * Math.PI * 2 });
  }
  return list;
})();

const NEBULAE = [
  { x: 220, y: 160, r: 260, c: 'rgba(80, 60, 160, 0.20)' },
  { x: 1020, y: 520, r: 300, c: 'rgba(20, 120, 140, 0.18)' },
  { x: 700, y: 90, r: 200, c: 'rgba(180, 60, 90, 0.14)' },
  { x: 480, y: 600, r: 240, c: 'rgba(60, 90, 200, 0.16)' },
];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let time = 0;

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = FIELD.width * dpr;
    canvas.height = FIELD.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fit();
  window.addEventListener('resize', fit);

  function circle(x, y, r, fill) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
  }

  function drawBackground() {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const n of NEBULAE) {
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      g.addColorStop(0, n.c); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    for (const s of STARS) {
      const a = 0.35 + 0.4 * Math.abs(Math.sin(time * 0.7 + s.tw));
      ctx.globalAlpha = a;
      circle(s.x, s.y, s.r, '#dfeaff');
    }
    ctx.globalAlpha = 1;
  }

  function drawShip(x, y, angle, color, thrusting) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (thrusting) {
      ctx.beginPath();
      ctx.moveTo(-12, 5); ctx.lineTo(-24 - Math.random() * 8, 0); ctx.lineTo(-12, -5);
      ctx.closePath(); ctx.fillStyle = '#ff9d3c'; ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(18, 0); ctx.lineTo(-12, -10); ctx.lineTo(-7, 0); ctx.lineTo(-12, 10);
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; ctx.stroke();
    circle(6, 0, 3, '#dff6ff');
    ctx.restore();
  }

  function bar(x, y, w, h, frac, color, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.fillStyle = PALETTE.text; ctx.font = `600 11px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  }

  function drawHud(state, best) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 64.5); ctx.lineTo(FIELD.width, 64.5); ctx.stroke();
    const spec = SHIPS[state.shipIndex];
    ctx.fillStyle = PALETTE.text; ctx.font = `700 20px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('STARLIGHT ODYSSEY', 16, 20);
    ctx.fillStyle = spec.color; ctx.font = `600 12px ${FONT}`;
    ctx.fillText(`${spec.name}  •  ${currentSystemName(state)}`, 16, 44);
    ctx.fillStyle = PALETTE.gold; ctx.font = `700 17px ${FONT}`; ctx.textAlign = 'right';
    ctx.fillText(`◈ ${state.credits} cr`, 560, 20);
    ctx.fillStyle = PALETTE.text; ctx.font = `600 13px ${FONT}`;
    ctx.fillText(`SCORE ${state.score}   BEST ${best}`, 560, 44);
    bar(600, 12, 150, 18, state.fuel / spec.fuelMax, '#4fc3f7', `FUEL ${Math.ceil(state.fuel)}`);
    bar(600, 38, 150, 18, state.hull / spec.hullMax, state.hull > 40 ? '#5ee6a0' : '#ff6b5e', `HULL ${Math.ceil(state.hull)}`);
    ctx.fillStyle = PALETTE.text; ctx.font = `600 13px ${FONT}`; ctx.textAlign = 'left';
    ctx.fillText(`⬢ RELICS ${state.relics}/${RELICS_NEEDED}`, 780, 20);
    ctx.fillText(`✦ SYSTEMS ${state.systemsSurveyed}/12`, 780, 44);
    ctx.fillText(`CARGO ${cargoUsed(state)}/${spec.cargoMax}`, 960, 20);
    ctx.fillText(`PLANETS ${state.planetsMined}  •  ALIENS ${state.aliensMet}`, 960, 44);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted; ctx.font = `11px ${FONT}`;
    ctx.fillText('M map  •  P pause', FIELD.width - 16, 52);
    ctx.textAlign = 'left';
  }

  function currentSystemName(state) {
    return state.view === 'galaxy' ? 'Galaxy Map' : `${state.galaxy.systems[state.cursor].name} System`;
  }

  function cargoUsed(state) {
    return Object.values(state.cargo).reduce((a, b) => a + b, 0);
  }

  function drawCargoPanel(state) {
    const x = FIELD.width - 236, y = 76, w = 220;
    const entries = Object.entries(state.cargo);
    const h = 34 + entries.length * 20;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelEdge; ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.fillStyle = PALETTE.gold; ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('CARGO HOLD', x + 12, y + 18);
    ctx.font = `12px ${FONT}`;
    if (entries.length === 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Empty — mine a planet (E).', x + 12, y + 44);
    }
    entries.forEach(([id, amount], i) => {
      const info = resourceById(id);
      ctx.fillStyle = info.color;
      ctx.fillText('●', x + 12, y + 44 + i * 20);
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(`${info.name}`, x + 28, y + 44 + i * 20);
      ctx.textAlign = 'right';
      ctx.fillText(`${amount} × ${info.value}cr`, x + w - 12, y + 44 + i * 20);
      ctx.textAlign = 'left';
    });
  }

  function drawLog(state) {
    const x = 16, w = 560, lineH = 19;
    const lines = state.log.slice(-5);
    const h = 30 + lines.length * lineH;
    const y = FIELD.height - h - 14;
    ctx.fillStyle = 'rgba(5, 10, 24, 0.82)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelEdge; ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.fillStyle = PALETTE.cyan; ctx.font = `700 12px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('▸ DISCOVERY LOG', x + 12, y + 16);
    ctx.font = `12px ${FONT}`;
    lines.forEach((line, i) => {
      ctx.fillStyle = i === lines.length - 1 ? PALETTE.text : PALETTE.muted;
      ctx.fillText(line.slice(0, 78), x + 12, y + 34 + i * lineH);
    });
  }

  function drawGalaxy(state) {
    // Route lines between neighbouring systems.
    ctx.strokeStyle = 'rgba(120, 160, 230, 0.25)'; ctx.lineWidth = 1;
    const systems = state.galaxy.systems;
    for (let i = 0; i < systems.length; i += 1) {
      const a = systems[i], b = systems[(i + 1) % systems.length];
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    systems.forEach((sys, i) => {
      const selected = i === state.cursor;
      const glow = ctx.createRadialGradient(sys.x, sys.y, 0, sys.x, sys.y, sys.starRadius * 3);
      glow.addColorStop(0, sys.starColor); glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.55; ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(sys.x, sys.y, sys.starRadius * 3, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      circle(sys.x, sys.y, sys.starRadius, sys.starColor);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(sys.x, sys.y, sys.starRadius + 3, 0, Math.PI * 2); ctx.stroke();
      if (sys.surveyed) { ctx.fillStyle = PALETTE.green; ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('✓', sys.x, sys.y - sys.starRadius - 12); }
      else if (sys.visited) { ctx.fillStyle = PALETTE.muted; ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('•', sys.x, sys.y - sys.starRadius - 12); }
      ctx.fillStyle = selected ? '#ffffff' : PALETTE.muted;
      ctx.font = `${selected ? '700' : '400'} 13px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(sys.name, sys.x, sys.y + sys.starRadius + 14);
      ctx.fillStyle = PALETTE.muted; ctx.font = '11px ' + FONT;
      ctx.fillText('4 planets', sys.x, sys.y + sys.starRadius + 30);
      if (selected) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(sys.x, sys.y, sys.starRadius + 12 + Math.sin(time * 3) * 2, 0, Math.PI * 2); ctx.stroke();
        drawShip(sys.x - sys.starRadius - 34, sys.y - 8, 0, SHIPS[state.shipIndex].color, false);
      }
    });
    // Objective panel.
    const x = 16, y = 76, w = 300;
    ctx.fillStyle = PALETTE.panel; ctx.fillRect(x, y, w, 132);
    ctx.strokeStyle = PALETTE.panelEdge; ctx.strokeRect(x + 0.5, y + 0.5, w, 132);
    ctx.fillStyle = PALETTE.gold; ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('MISSION', x + 12, y + 18);
    ctx.fillStyle = PALETTE.text; ctx.font = `12px ${FONT}`;
    ctx.fillText('Find 6 Ancient Relics hidden on', x + 12, y + 42);
    ctx.fillText('planets across the Veridian Expanse.', x + 12, y + 60);
    ctx.fillText(`Relics: ${state.relics}/${RELICS_NEEDED}   •   Systems: ${state.systemsSurveyed}/12`, x + 12, y + 84);
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('← → choose system • ENTER jump (8 fuel)', x + 12, y + 108);
    ctx.fillText('Relic systems glow gold on the map.', x + 12, y + 126 - 8);
    // Mark relic systems.
    state.galaxy.relicSystems.forEach((i) => {
      const sys = systems[i];
      if (sys.surveyed) return;
      ctx.fillStyle = 'rgba(242, 201, 76, 0.9)'; ctx.font = '700 11px ' + FONT; ctx.textAlign = 'center';
      ctx.fillText('⬢ RELIC SIGNAL', sys.x, sys.y - sys.starRadius - 26);
    });
    ctx.textAlign = 'left';
  }

  function drawSystem(state, thrusting) {
    const sys = state.galaxy.systems[state.cursor];
    // Star.
    const glow = ctx.createRadialGradient(sys.x, sys.y, 0, sys.x, sys.y, sys.starRadius * 5);
    glow.addColorStop(0, sys.starColor); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.7; ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sys.x, sys.y, sys.starRadius * 5, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    circle(sys.x, sys.y, sys.starRadius, sys.starColor);
    ctx.fillStyle = PALETTE.text; ctx.font = `700 15px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(sys.name, sys.x, sys.y - sys.starRadius - 16);
    // Orbits and planets.
    sys.planets.forEach((p) => {
      ctx.strokeStyle = 'rgba(160, 190, 240, 0.28)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(sys.x, sys.y, p.orbitR, p.orbitR * 0.8, 0, 0, Math.PI * 2); ctx.stroke();
      const pos = { x: sys.x + Math.cos(p.angle) * p.orbitR, y: sys.y + Math.sin(p.angle) * p.orbitR * 0.8 };
      if (p.type === 'Gas Giant' || p.type === 'Rocky') {
        ctx.strokeStyle = 'rgba(220, 200, 160, 0.6)';
        ctx.beginPath(); ctx.ellipse(pos.x, pos.y, p.radius + 8, 3, -0.4, 0, Math.PI * 2); ctx.stroke();
      }
      circle(pos.x, pos.y, p.radius, p.color);
      ctx.strokeStyle = p.mined ? 'rgba(94, 230, 160, 0.9)' : 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.arc(pos.x, pos.y, p.radius + 2, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = PALETTE.text; ctx.font = `600 12px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText(p.name, pos.x, pos.y - p.radius - 10);
      ctx.fillStyle = PALETTE.muted; ctx.font = '11px ' + FONT;
      ctx.fillText(`${p.type}${p.mined ? ' • mined ✓' : ''}`, pos.x, pos.y + p.radius + 13);
      if (state.nearPlanet === p) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(pos.x, pos.y, p.radius + 9 + Math.sin(time * 4) * 2, 0, Math.PI * 2); ctx.stroke();
      }
    });
    // Ship.
    const angle = Math.hypot(state.vx, state.vy) > 20
      ? Math.atan2(state.vy, state.vx)
      : -Math.PI / 2;
    drawShip(state.x, state.y, angle, SHIPS[state.shipIndex].color, thrusting);
    // Mining progress + prompt.
    if (state.nearPlanet) {
      const p = state.nearPlanet;
      ctx.fillStyle = PALETTE.text; ctx.font = `700 14px ${FONT}`; ctx.textAlign = 'center';
      const label = p.mined ? `${p.name} — already mined` : `Hold E to mine ${p.name} (${p.type})`;
      ctx.fillText(label, FIELD.width / 2, 92);
      ctx.fillStyle = PALETTE.muted; ctx.font = `12px ${FONT}`;
      const resNames = p.resources.map((r) => resourceById(r.id).name).join(', ');
      ctx.fillText(`Yields: ${resNames}   •   Hazard: ${p.hazard.name}${p.alien ? `   •   Aliens: ${p.alien.name}` : ''}`, FIELD.width / 2, 112);
      if (state.mineProgress > 0) {
        bar(FIELD.width / 2 - 110, 126, 220, 12, state.mineProgress, PALETTE.gold, 'MINING');
      }
    } else {
      ctx.fillStyle = PALETTE.muted; ctx.font = `13px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText('Fly to a planet (arrow keys / WASD) — M returns to the galaxy map', FIELD.width / 2, 92);
    }
    ctx.textAlign = 'left';
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(3, 6, 16, 0.78)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = accent; ctx.font = `700 44px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(title, FIELD.width / 2, 190);
    ctx.fillStyle = PALETTE.text; ctx.font = `16px ${FONT}`;
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 250 + i * 28));
    ctx.textAlign = 'left';
  }

  function drawTitle(state, best) {
    // Backdrop: the galaxy map faintly behind the title.
    drawGalaxy({ ...state, cursor: 0 });
    ctx.fillStyle = 'rgba(3, 6, 16, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.gold; ctx.font = `700 58px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('STARLIGHT ODYSSEY', FIELD.width / 2, 150);
    ctx.fillStyle = PALETTE.text; ctx.font = `19px ${FONT}`;
    ctx.fillText('A space exploration game — chart 12 star systems, mine 10 resources,', FIELD.width / 2, 200);
    ctx.fillText('meet 8 alien species, dodge 6 hazards and recover 6 Ancient Relics.', FIELD.width / 2, 226);
    // Ship choice cards.
    SHIPS.forEach((ship, i) => {
      const x = FIELD.width / 2 - 330 + i * 340, y = 280, w = 320, h = 128;
      const selected = state.shipIndex === i;
      ctx.fillStyle = selected ? 'rgba(40, 70, 120, 0.95)' : PALETTE.panel;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = selected ? ship.color : PALETTE.panelEdge; ctx.lineWidth = selected ? 3 : 1;
      ctx.strokeRect(x + 0.5, y + 0.5, w, h);
      drawShip(x + 40, y + 34, 0, ship.color, false);
      ctx.fillStyle = PALETTE.text; ctx.font = `700 20px ${FONT}`; ctx.textAlign = 'left';
      ctx.fillText(`${i + 1} — ${ship.name}`, x + 70, y + 28);
      ctx.fillStyle = PALETTE.muted; ctx.font = `13px ${FONT}`;
      ctx.fillText(ship.role, x + 70, y + 50);
      ctx.fillStyle = PALETTE.text; ctx.font = `12px ${FONT}`;
      ctx.fillText(ship.desc, x + 16, y + 78);
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`Cargo ${ship.cargoMax}  •  Fuel ${ship.fuelMax}  •  Hull ${ship.hullMax}`, x + 16, y + 102);
    });
    ctx.fillStyle = PALETTE.text; ctx.font = `600 17px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('Press 1 or 2 to choose your ship, then SPACE to launch', FIELD.width / 2, 452);
    ctx.fillStyle = PALETTE.muted; ctx.font = `14px ${FONT}`;
    ctx.fillText('Arrows / WASD fly  •  E scan & mine  •  M galaxy map  •  P pause', FIELD.width / 2, 484);
    if (best > 0) {
      ctx.fillStyle = PALETTE.gold; ctx.font = `700 15px ${FONT}`;
      ctx.fillText(`Best score: ${best}`, FIELD.width / 2, 516);
    }
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best, thrusting = false) {
    time += 1 / 60;
    drawBackground();
    if (screen === SCREEN_TITLE) { drawTitle(state, best); return; }
    if (screen === SCREEN_GALAXY) drawGalaxy(state);
    else if (screen === SCREEN_SYSTEM) drawSystem(state, thrusting);
    drawHud(state, best);
    if (screen === SCREEN_SYSTEM) drawCargoPanel(state);
    drawLog(state);
    if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P or Space to keep exploring.', `Score ${state.score}  •  Credits ${state.credits}  •  Relics ${state.relics}/${RELICS_NEEDED}`], PALETTE.cyan);
    } else if (screen === SCREEN_OVER) {
      const won = state.won;
      overlay(
        won ? 'MISSION COMPLETE' : 'EXPEDITION OVER',
        [
          state.endReason,
          `Final score ${state.score}  •  Credits ${state.credits}  •  Relics ${state.relics}/${RELICS_NEEDED}`,
          `Systems surveyed ${state.systemsSurveyed}/12  •  Planets mined ${state.planetsMined}  •  Aliens met ${state.aliensMet}`,
          'Press SPACE to fly again.',
        ],
        won ? PALETTE.gold : PALETTE.red,
      );
    }
  }

  return { draw };
}
