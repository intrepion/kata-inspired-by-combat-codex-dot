# Crossfire Field

[Kata Arcade](https://intrepion.github.io/)

A small, original browser tank duel inspired by Atari's *Combat*. Maneuver around barricades, line up shots, and score more hits than your opponent in a 2 minute, 16 second match. Choose ricocheting, straight or billiard-hit shells, and play against the computer or a friend on the same device.

[Play online](https://intrepion.github.io/kata-inspired-by-combat-codex-dot/)

## Controls

- Player 1: W/S to drive forward/reverse, A/D to turn, Space to fire.
- Player 2: arrow keys to drive and turn, Enter to fire.
- Touch: hold the on-screen controls. Choose **Local player** to reveal the second set.

Use Pause to stop the clock. Changing opponent resets the match. Each tank can have up to two shells on the field; a hit scores one point and briefly protects the target.

## Run locally

Open `index.html` in a modern browser; there are no build steps or dependencies. Fonts fall back to system fonts when offline.

## Credits and license

Game code and artwork are original. Inspired by the tank games described in the [1977 Atari Combat manual](https://archive.org/details/combat-game-manual-atari-2600-1977); this project is unaffiliated with Atari. Licensed under the [MIT License](LICENSE).

## Arcade metadata

See [docs/arcade-metadata.md](docs/arcade-metadata.md) for the game-owned manifest and screenshot provenance.

## Billiard hit

In Billiard hit mode, only shells that have rebounded from a wall or barricade can score. Direct hits consume the shell without scoring or granting protection; self-hits remain harmless. Shells allow up to four rebounds during their existing 2.5-second lifetime. Changing shell rules starts a fresh match and clears held controls. This follows the original [Atari Tank-Pong billiard rule](https://atari.com/pages/combat); the rebound budget and physics remain prototype choices. The computer retains its basic aiming strategy and is not a specialized bank-shot opponent. Run `node --test tests/*.test.cjs` for simulation regressions.

## TypeScript source

Run `npm ci`, `npm run typecheck`, `npm run build`, and `npm test` to change or verify the game. Commit the generated `game.js` with `game.ts`; the static Pages entry uses that JavaScript directly.
