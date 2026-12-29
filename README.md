# Desktop Pet: a baby panda on your desktop 🐼

**[▶ Play with him in your browser](https://mukund2074.github.io/Desktop-pet/)** · [Documentation](https://mukund2074.github.io/Desktop-pet/docs.html) · [Download for Mac or Windows](https://github.com/Mukund2074/Desktop-pet/releases/latest)

A baby panda who lives on your Mac or Windows PC. He walks across your screens, sits on your windows, climbs bamboo, eats, sleeps, and can be picked up, thrown and petted. Offline and private.

Windows support is new and not yet tested on a real PC. Sitting on panels inside apps is new on Windows.

**Creator:** [Mukund Hadiya](https://github.com/Mukund2074) · [Repository](https://github.com/Mukund2074/Desktop-pet) · [Portfolio](https://portfolio-mukund-hadiya.netlify.app/) · [LinkedIn](https://www.linkedin.com/in/mukund-hadiya-8a228b303) · hadiyamukund16@gmail.com

## Why

Two reasons: to have some cheerful company during long work days, and to learn Tauri, Rust, physics and 3D art by building something fun.

## Features

- **Two looks:** a drawn 2D panda or a 3D panda rendered in Blender. Switch in Settings.
- **Real physics:** gravity, throwing, bouncing, squash on landing, dust puffs.
- **Four ways to hold him:** under the arms (normally), by one paw (caught while falling), hugging bamboo (taken off the pole), on a bamboo bar (caught with the jetpack).
- **Your desktop is his playground:** Dock/floor, window tops, several screens, and optionally panels inside apps.
- **Bamboo:** a tall stalk you can move, and a bamboo cursor he follows. Hold it high and he uses a jetpack; wave it about and he gets dizzy and cries.
- **Life of his own:** walks, sits, eats, rolls, climbs, sleeps. He can visit on a schedule and say goodbye.
- **Soft fur:** it moves when you stroke him.

## Using him

| Do this | What happens |
|---|---|
| Click and drag | Pick him up; let go to drop or throw |
| Move the mouse over him | Stroke him |
| Right-click him, or the menu bar icon | Call, Say Goodbye, Give Bamboo, Climb, Roll Over, Sleep, Bamboo Cursor, Settings, Quit |
| Drag the bamboo's trunk | Move the bamboo |

**Settings:** 2D/3D, size, walking speed, bamboo on/off and position, bamboo cursor, sit on panels inside apps, how often he visits and for how long, open at login.

## Privacy

- No network, accounts or analytics. Settings stay on your Mac.
- He reads where windows are, never titles or contents.
- **Sit on panels inside apps** is off by default. It needs the Accessibility permission; he uses only positions, sizes and technical names.

## Requirements and install

macOS 10.15 or later. To build you need [Bun](https://bun.sh), [Rust](https://rustup.rs) and Xcode Command Line Tools.

```bash
bun install
bun run tauri build --bundles app   # src-tauri/target/release/bundle/macos/Desktop Pet.app
```

The app is not signed with an Apple developer certificate. If macOS blocks it, allow it under **System Settings > Privacy & Security**. After a new build, the Accessibility permission may need to be granted again.

## Develop

```bash
bun run tauri dev     # the app
bun run dev           # browser preview on http://localhost:1420
bun test web          # behaviour tests
bun run build:web     # web version and documentation in dist-web/
```

More: [Architecture](docs/ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

## License

MIT. Copyright (c) 2026 Mukund Hadiya. See [LICENSE](LICENSE).
