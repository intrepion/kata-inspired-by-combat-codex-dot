# Report-only coverage
From the repository root using Node 24.22.3 or a newer 24.x release:
```sh
npm ci --prefix .github/coverage --ignore-scripts --no-audit --no-fund
node .github/coverage/run.cjs coverage.json
```
The shipped rules tests first run unchanged against the checked-in JavaScript. A separate pass instruments the complete authored TypeScript and runs the same rules tests plus three game-handler regressions. The tests use keyboard, pointer, clock and Canvas doubles; they make no browser or pixel fidelity claim. The collision fixture positions an in-game tank next to an obstacle before using keyboard input. Coverage is informational and does not change a gate.
