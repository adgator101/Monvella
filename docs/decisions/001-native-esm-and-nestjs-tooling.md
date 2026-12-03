# ADR-001: Native ESM with `NodeNext` and `ts-node` (No `tsx`)

## Status
Accepted

## Context
Monvella uses Node.js 26 with Native ESM (`"type": "module"`) across the backend and shared packages. During Bifrost setup, using `tsx watch` bypassed explicit `.js` relative import rules, but `tsx` uses `esbuild` which does **not** emit `emitDecoratorMetadata`. That caused NestJS constructor dependency injection (`Reflector`, `JwtService`, etc.) to receive `undefined` at runtime.

## Decision
1. Use standard NestJS CLI tooling (`nest start --watch`, `nest build`) powered by `tsc` and `ts-node` (`"ts-node": { "esm": true }`).
2. Configure `apps/api/tsconfig.json` with:
   - `"module": "NodeNext"`
   - `"moduleResolution": "NodeNext"`
   - `"rewriteRelativeImportExtensions": true`
   - `"experimentalDecorators": true`
   - `"emitDecoratorMetadata": true`
3. Use explicit `.js` extensions on all relative imports inside `apps/api/src/`.
4. Do not use `tsx` as the NestJS runner.

## Consequences
- `tsc` emits `__metadata("design:paramtypes", ...)` in compiled JavaScript under `apps/api/dist/`, enabling standard NestJS constructor DI.
- Jest unit tests run with `NODE_OPTIONS="--experimental-vm-modules"` and `ts-jest` (`useESM: true`).
