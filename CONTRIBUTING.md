# Contributing

Thanks for helping the panda. Please read [the design](docs/ARCHITECTURE.md) first.

## Set up

```bash
git clone git@github.com:YOUR_USERNAME/Desktop-pet.git && cd Desktop-pet
bun install
bun run tauri dev
```

## Rules

- **Private and offline:** no network calls, analytics or reading window contents.
- **Light:** nothing should run when nothing moves.
- **Behaviour goes in `web/pet.js`** with a test; keep it free of browser APIs.
- **Both looks:** a new pose needs 2D and 3D versions.
- **Original art only.**

## Before a pull request

```bash
bun test web
bun run tauri build --bundles app
bun run build:web
```

Try picking him up, throwing him and dragging the bamboo. Use `feat:`, `fix:`, `docs:` or `chore:` titles, and update the docs when behaviour changes.

Contributions are licensed under the MIT License.
