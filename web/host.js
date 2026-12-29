// Where he lives: the real desktop inside the app, or the web page, a small pretend desktop in a normal browser.
export const inApp = !!window.__TAURI_INTERNALS__;
/** which screen this window covers; 0 is the main one, where he is run */
export const screenIndex = +new URLSearchParams(location.search).get('screen') || 0;

async function appHost() {
  const { invoke } = await import('@tauri-apps/api/core'), { listen, emit } = await import('@tauri-apps/api/event'), { LazyStore } = await import('@tauri-apps/plugin-store');
  const store = new LazyStore('settings.json');
  return {
    start: () => invoke('desktop_ready'),
    onWorld: f => listen('world', e => f(e.payload)), onCursor: f => listen('cursor', e => f(e.payload)), onAction: f => listen('action', e => f(e.payload)),
    onSettings: f => listen('settings-updated', e => f(e.payload)),
    settings: async () => (await store.get('panda')) || {},
    save: async o => { const s = { ...(await store.get('panda')), ...o }; await store.set('panda', s); await store.save(); await emit('settings-updated', s) },
    solid: on => invoke('set_solid', { on }), watch: (rect, fast, lure) => invoke('watch', { rect, fast, lure }), overlays: screens => invoke('overlays', { screens: screens.map(({ x, y, w, h }) => ({ x, y, w, h })) }), mirror: state => emit('mirror', state), onMirror: f => listen('mirror', e => f(e.payload)), send: what => emit('input', what), onInput: f => listen('input', e => f(e.payload)), menu: () => invoke('pet_menu'), panels: on => invoke('sit_on_panels', { on }), away: seconds => invoke('go_away', { seconds }), call: () => invoke('call_panda'),
  };
}

function browserHost() {
  document.body.classList.add('pretend');
  const wins = [[120, .42, 420, 260, 'Notes'], [640, .62, 460, 300, 'Browser']].map(([x, f, w, h, n], i) => { const e = document.createElement('div'); e.className = 'win'; e.innerHTML = `<b><i></i>${n}</b>`; document.body.prepend(e); const o = { id: i + 1, x: Math.max(10, Math.min(x, innerWidth - w - 10)), y: Math.round(innerHeight * f), w: Math.min(w, innerWidth - 20), h, e };     // fits a phone too
   
    e.querySelector('i').onclick = () => { o.gone = true; e.remove(); send() }; e.firstChild.onpointerdown = d => { if (d.target.tagName === 'I') return; const sx = d.clientX - o.x, sy = d.clientY - o.y, mv = m => { o.x = m.clientX - sx; o.y = m.clientY - sy; send() }; addEventListener('pointermove', mv); addEventListener('pointerup', () => removeEventListener('pointermove', mv), { once: true }) }; return o });
  let world = () => {}, cursor = () => {}, down = false; const two = new URLSearchParams(location.search).get('screens') === '2', off = screenIndex * innerWidth;      // ?screens=2: a second screen to the right, shown by a second tab with &screen=1
  const wire = new BroadcastChannel('panda'); let mirrored = () => {}, input = () => {};
  wire.onmessage = ({ data }) => { if (data.state) mirrored(data.state); else if (data.cursor) cursor(data.cursor); else input(data.input) };
  const send = () => { for (const o of wins) Object.assign(o.e.style, { left: o.x + 'px', top: o.y + 'px', width: o.w + 'px', height: o.h + 'px' }); world({ screens: (two ? [0, innerWidth] : [0]).map(x => ({ x, y: 0, w: innerWidth, h: innerHeight, floor: innerHeight - 4 })), windows: wins.filter(o => !o.gone).map(({ id, x, y, w, h }) => ({ id, x, y, w, h })) }) };
  addEventListener('resize', send); const cur = e => { const c = { x: e.clientX + off, y: e.clientY, down }; cursor(c); if (two) wire.postMessage({ cursor: c }) };
  addEventListener('pointerdown', e => { down = true; cur(e) }, true); addEventListener('pointerup', e => { down = false; cur(e) }, true); addEventListener('pointermove', cur, true);
  const none = async () => {};
  // the page's buttons do what the menu bar and the settings window do in the app
  let act = () => {}, apply = () => {}; const KEY = 'panda', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } };
  const settings = { every: 0, ...read(), ...Object.fromEntries(new URLSearchParams(location.search)) };
  const bar = document.createElement('nav'); bar.className = 'bar';
  bar.innerHTML = [['style=2d', '2D'], ['style=3d', '3D'], ['eat', 'Feed'], ['climb', 'Climb'], ['roll', 'Roll'], ['sleep', 'Sleep'], ['lure', 'Bamboo cursor'], ['ball', 'Ball'], ['fly', 'Fly'], ['calm', 'Calm mode'], ['friend', 'Second panda'], ['wrestle', 'Wrestle'], ['sound', 'Sounds'], ['come', 'Call'], ['bye', 'Bye']].map(([a, n]) => `<button data-a="${a}">${n}</button>`).join('') + '<a href="./docs.html">About</a><small>Drag him to pick him up and throw. Stroke him with your mouse.</small>';
  document.body.append(bar);
  const mark = () => { for (const b of bar.querySelectorAll('button')) { const a = b.dataset.a; b.classList.toggle('on', a === 'style=' + (settings.style || '2d') || (a === 'lure' && (settings.lure === true || settings.lure === 'true')) || (a === 'friend' && String(settings.friend) === 'true') || (a === 'calm' && String(settings.calm) === 'true') || (a === 'sound' && String(settings.sound) !== 'false')) } };
  const save = async o => { Object.assign(settings, o); try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...o })) } catch {} mark() };
  bar.onclick = e => { const a = e.target.dataset.a; if (!a) return; if (a === 'wrestle') return act(a); if (a.startsWith('style=')) { const o = { style: a.slice(6) }; save(o); apply(o) } else act(a) }; mark();
  return { start: async () => send(), onWorld: async f => { world = f }, onCursor: async f => { cursor = f }, onAction: async f => { act = f }, onSettings: async f => { apply = f }, away: none, call: none, panels: none, settings: async () => ({ ...settings }), solid: async on => { document.body.style.pointerEvents = ''; document.querySelector('#stage').style.pointerEvents = on ? 'auto' : 'none' }, watch: none, overlays: none, mirror: state => wire.postMessage({ state }), onMirror: async f => { mirrored = f; for (const o of wins) o.e.hidden = true; bar.hidden = true }, send: what => wire.postMessage({ input: what }), onInput: async f => { input = f }, menu: none, save };
}
export const host = await (inApp ? appHost() : browserHost());
