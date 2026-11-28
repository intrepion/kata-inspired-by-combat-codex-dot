'use strict';
function required(selector) {
    const element = document.querySelector(selector);
    if (!element)
        throw new Error('Missing game element: ' + selector);
    return element;
}
function canvasContext() {
    const context = required('#game').getContext('2d');
    if (!context)
        throw new Error('2D canvas unavailable');
    return context;
}
const ctx = canvasContext();
const mode = required('#mode'), shots = required('#shots'), overlay = required('#overlay'), start = required('#start'), pause = required('#pause');
const controls = [{}, {}], walls = [{ x: 205, y: 95, w: 35, h: 150 }, { x: 205, y: 295, w: 35, h: 150 }, { x: 660, y: 95, w: 35, h: 150 }, { x: 660, y: 295, w: 35, h: 150 }, { x: 405, y: 0, w: 90, h: 145 }, { x: 405, y: 395, w: 90, h: 145 }, { x: 405, y: 225, w: 90, h: 90 }];
let tanks = [], bullets = [], seconds = 136, state = 'ready', last = 0, aiClock = 0, ai = {};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function reset() { tanks = [{ x: 100, y: 270, a: 0, score: 0, color: '#84e2d4', cool: 0, inv: 0 }, { x: 800, y: 270, a: Math.PI, score: 0, color: '#ff9a72', cool: 0, inv: 0 }]; bullets = []; seconds = 136; aiClock = 0; ai = {}; updateHud(); }
function updateHud() { required('#score1').textContent = String(tanks[0].score); required('#score2').textContent = String(tanks[1].score); let s = Math.ceil(seconds); required('#time').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function blocked(x, y, r = 17) { return x - r < 0 || x + r > 900 || y - r < 0 || y + r > 540 || walls.some(w => x + r > w.x && x - r < w.x + w.w && y + r > w.y && y - r < w.y + w.h); }
function shoot(t, i) { if (t.cool > 0 || bullets.filter(b => b.owner === i).length >= 2)
    return; let x = t.x + Math.cos(t.a) * 25, y = t.y + Math.sin(t.a) * 25; if (blocked(x, y, 3))
    return; bullets.push({ x, y, vx: Math.cos(t.a) * 390, vy: Math.sin(t.a) * 390, owner: i, life: 2.5, bounces: shots.value === 'billiard' ? 4 : shots.value === 'bounce' ? 1 : 0, requiresBounce: shots.value === 'billiard', ricocheted: false }); t.cool = .5; }
function computer(dt) { let t = tanks[1], target = tanks[0]; aiClock -= dt; if (aiClock <= 0) {
    aiClock = .35 + Math.random() * .3;
    let desired = Math.atan2(target.y - t.y, target.x - t.x) + (Math.random() - .5) * .35;
    let diff = Math.atan2(Math.sin(desired - t.a), Math.cos(desired - t.a));
    ai = { left: diff < -.13, right: diff > .13, up: Math.random() > .18, fire: Math.abs(diff) < .35 };
    if (blocked(t.x + Math.cos(t.a) * 35, t.y + Math.sin(t.a) * 35)) {
        ai.up = false;
        ai.left = Math.random() < .5;
        ai.right = !ai.left;
        ai.down = true;
    }
} return ai; }
function update(dt) { seconds = Math.max(0, seconds - dt); if (seconds === 0) {
    state = 'ended';
    required('#message').textContent = tanks[0].score === tanks[1].score ? 'A draw!' : tanks[0].score > tanks[1].score ? 'Player 1 wins!' : (mode.value === 'cpu' ? 'Computer wins!' : 'Player 2 wins!');
    required('#submessage').textContent = `Final score: ${tanks[0].score} – ${tanks[1].score}. Ready for another round?`;
    start.textContent = 'Play again →';
    overlay.hidden = false;
    updateHud();
    return;
} let inputs = [controls[0], mode.value === 'cpu' ? computer(dt) : controls[1]]; tanks.forEach((t, i) => { let c = inputs[i]; t.cool = Math.max(0, t.cool - dt); t.inv = Math.max(0, t.inv - dt); t.a += ((c.right ? 1 : 0) - (c.left ? 1 : 0)) * 2.8 * dt; let speed = ((c.up ? 1 : 0) - (c.down ? 1 : 0)) * 125 * dt, nx = t.x + Math.cos(t.a) * speed, ny = t.y + Math.sin(t.a) * speed, other = tanks[1 - i]; if (!blocked(nx, t.y) && Math.hypot(nx - other.x, t.y - other.y) > 34)
    t.x = nx; if (!blocked(t.x, ny) && Math.hypot(t.x - other.x, ny - other.y) > 34)
    t.y = ny; if (c.fire && (i === 0 || i === 1))
    shoot(t, i); }); for (let b of bullets) {
    let steps = Math.ceil(390 * dt / 3);
    for (let j = 0; j < steps && b.life > 0; j++) {
        let dx = b.vx * dt / steps, dy = b.vy * dt / steps;
        if (blocked(b.x + dx, b.y, 3)) {
            if (b.bounces <= 0) {
                b.life = 0;
                break;
            }
            b.vx = -b.vx;
            b.bounces--;
            b.ricocheted = true;
            dx = 0;
        }
        if (blocked(b.x, b.y + dy, 3)) {
            if (b.bounces <= 0) {
                b.life = 0;
                break;
            }
            b.vy = -b.vy;
            b.bounces--;
            b.ricocheted = true;
            dy = 0;
        }
        b.x += dx;
        b.y += dy;
        let victim = tanks[1 - b.owner];
        if (victim.inv <= 0 && Math.hypot(b.x - victim.x, b.y - victim.y) < 18) {
            if (!b.requiresBounce || b.ricocheted) {
                tanks[b.owner].score++;
                victim.inv = 1;
            }
            b.life = 0;
            break;
        }
    }
    b.life -= dt;
} bullets = bullets.filter(b => b.life > 0); updateHud(); }
function draw() { ctx.fillStyle = '#263e32'; ctx.fillRect(0, 0, 900, 540); ctx.strokeStyle = '#3a5443'; ctx.lineWidth = 1; for (let x = 0; x < 900; x += 45) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 540);
    ctx.stroke();
} for (let y = 0; y < 540; y += 45) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(900, y);
    ctx.stroke();
} ctx.fillStyle = '#9ab693'; walls.forEach(w => { ctx.fillRect(w.x, w.y, w.w, w.h); ctx.fillStyle = '#718d70'; ctx.fillRect(w.x, w.y + w.h - 6, w.w, 6); ctx.fillStyle = '#9ab693'; }); tanks.forEach(t => { if (t.inv > 0 && Math.floor(t.inv * 10) % 2 === 0)
    return; ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.a); ctx.fillStyle = t.color; ctx.fillRect(-15, -17, 30, 7); ctx.fillRect(-15, 10, 30, 7); ctx.fillRect(-14, -10, 28, 20); ctx.fillRect(4, -4, 23, 8); ctx.fillStyle = '#23382e'; ctx.fillRect(-7, -5, 11, 10); ctx.restore(); }); bullets.forEach(b => { ctx.fillStyle = tanks[b.owner].color; ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill(); }); }
function frame(now) { let dt = last ? Math.min((now - last) / 1000, .04) : 0; last = now; if (state === 'playing')
    update(dt); draw(); requestAnimationFrame(frame); }
start.addEventListener('click', () => { if (state === 'paused') {
    state = 'playing';
}
else {
    reset();
    state = 'playing';
} overlay.hidden = true; pause.textContent = 'Pause'; last = 0; });
pause.addEventListener('click', () => { if (state === 'playing') {
    state = 'paused';
    required('#message').textContent = 'Match paused';
    required('#submessage').textContent = 'Take your time. The field will be here.';
    start.textContent = 'Resume →';
    overlay.hidden = false;
    pause.textContent = 'Resume';
}
else if (state === 'paused') {
    state = 'playing';
    overlay.hidden = true;
    pause.textContent = 'Pause';
    last = 0;
} });
function settingsChanged() { required('#p2label').textContent = mode.value === 'cpu' ? 'COMPUTER' : 'PLAYER 2'; required('#touch2').hidden = mode.value === 'cpu'; controls.forEach(c => Object.keys(c).forEach(k => c[k] = false)); state = 'ready'; reset(); required('#message').textContent = 'Take the field.'; required('#submessage').textContent = shots.value === 'billiard' ? 'Billiard hit: shells must rebound from a wall or barrier before they can score.' : 'Outmaneuver your opponent and land more hits before time runs out.'; start.textContent = 'Start match →'; overlay.hidden = false; pause.textContent = 'Pause'; }
mode.addEventListener('change', settingsChanged);
shots.addEventListener('change', settingsChanged);
function isControl(key) {
    return key === 'up' || key === 'down' || key === 'left' || key === 'right' || key === 'fire';
}
const map = { KeyW: [0, 'up'], KeyS: [0, 'down'], KeyA: [0, 'left'], KeyD: [0, 'right'], Space: [0, 'fire'], ArrowUp: [1, 'up'], ArrowDown: [1, 'down'], ArrowLeft: [1, 'left'], ArrowRight: [1, 'right'], Enter: [1, 'fire'] };
window.addEventListener('keydown', e => { const bound = map[e.code]; if (bound && !(e.target instanceof HTMLSelectElement) && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault();
    let [p, k] = bound;
    controls[p][k] = true;
} });
window.addEventListener('keyup', e => { const bound = map[e.code]; if (bound) {
    let [p, k] = bound;
    controls[p][k] = false;
} });
window.addEventListener('blur', () => { controls.forEach(c => Object.keys(c).forEach(k => c[k] = false)); if (state === 'playing')
    pause.click(); });
document.querySelectorAll('[data-key]').forEach(b => { const player = Number(b.dataset.player), key = b.dataset.key; if ((player !== 0 && player !== 1) || !isControl(key))
    return; const set = (v) => { controls[player][key] = v; }; b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); set(true); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
    b.addEventListener(ev, () => set(false)); });
required('#touch2').hidden = true;
reset();
requestAnimationFrame(frame);
