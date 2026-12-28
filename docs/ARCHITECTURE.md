# Design and flow

## Parts

| Part | Files | Job |
|---|---|---|
| Mac side (Rust) | `src-tauri/src/desktop.rs` | Screens, window positions, mouse; places the overlay; wakes him for visits |
| Panels | `src-tauri/src/panels.rs` | Optional: panel edges inside apps (Accessibility) |
| Menu | `src-tauri/src/tray/mod.rs` | Menu bar and right-click menu |
| Mind and body | `web/pet.js` | Physics and behaviour. No browser APIs, so it is tested alone |
| App loop | `web/main.js` | Connects events, physics and drawing |
| Host | `web/host.js` | The same interface for the app and the web page |
| 2D drawing | `web/draw.js`, `web/parts/` | Painted parts moved per pose |
| 3D drawing | `web/draw3d.js`, `web/parts3d/` | Frame strips rendered in Blender |
| Effects | `web/fur.js`, `web/smoke.js`, `web/visits.js` | Stroked fur, dust and smoke, visit timing |

## Flow

```
macOS -> desktop.rs / panels.rs -> "world", "cursor" events -> host.js -> main.js
main.js -> pet.step(world) -> pose (2D or 3D) -> one transparent always-on-top window
main.js -> set_solid / watch / place_overlay / go_away -> desktop.rs
```

## Behaviour

Modes: stand, sit, walk, eat, sleep, climb, slide, held, fall, roll, wave, jet, dizzy, cry.

- Let go in the air → fall → land (bounce, or roll if moving fast) → sit or stand → picks the next thing.
- How he is held depends on the mode he was in when grabbed (`HOLD` in `pet.js`).
- He stands on screen floors, uncovered window tops and panel tops (`surfaces()`), and rides them when they move.
- The window is click-through except when the pointer is on him or the bamboo.
- One overlay covers one screen at a time; he walks out of one and in from the next.

## Units

`pet.js` works in screen points. Drawing uses design units: the panda is 290 tall, feet at (0,0), up is negative, facing left.

## Art pipeline (3D)

`art/build_panda.py` (body) → `art/groom_panda.py` (fur) → `art/rig_panda.py` (skeleton, poses, render) → `art/pack_3d.py` (strips in `web/parts3d/`).

```bash
Blender -b --factory-startup -P art/rig_panda.py -- <pose> <outdir> 436 28
python3 art/pack_3d.py <frames folder> <bamboo.png> <spots file>
```

2D parts are painted by `art/2d/` (`make_bake.py`, `bake.sh`).
