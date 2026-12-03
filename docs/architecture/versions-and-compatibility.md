# Installed Versions & Compatibility Constraints

## Runtime & Package Manager

| Tool | Verified Version |
|---|---|
| Node.js | `v26.12.1` |
| pnpm | `10.19.0` |
| PostgreSQL | `16` (`infra-postgres-1` Docker container) |

## Selected Package Versions

### Backend & Shared Packages
- `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`, `@nestjs/testing`: `^11.2.12`
- `@nestjs/config`: `^4.0.4`
- `@nestjs/swagger`: `^11.4.8`
- `@nestjs/cli`: `^11.0.16`
- `prisma`, `@prisma/client`, `@prisma/adapter-pg`: `^7.10.1` (stable; avoided `8.0.0-rc.40`)
- `typescript`: `~5.9.3` (satisfies `rewriteRelativeImportExtensions`, `ts-node`, `@nestjs/swagger`, and Expo)
- `ts-node`: `^10.9.2`
- `jest`: `^30.5.2`, `ts-jest`: `^29.4.15`

### Mobile (`apps/mobile`)
- `expo`: `~58.1.1`
- `expo-router`: `~58.0.34`
- `expo-dev-client`: `~58.0.22`
- `expo-secure-store`: `~58.0.3`
- `react`: `19.3.0`, `react-native`: `0.88.1`
- `react-native-reanimated`: `4.7.1`, `react-native-worklets`: `0.13.0`
- `nativewind`: `^4.2.7`
- `tailwindcss`: `^3.4.17` (NativeWind v4 requires Tailwind CSS v3, not v4)

## Known Compatibility Constraints

1. **Do not use `tsx` for NestJS:** `tsx` uses `esbuild`, which does not emit `design:paramtypes` decorator metadata, causing constructor-injected NestJS dependencies to resolve as `undefined`.
2. **Disable `incremental` in `apps/api/tsconfig.build.json`:** `nest-cli.json` enables `"deleteOutDir": true`. When combined with `"incremental": true`, `tsc` sees an existing `.tsbuildinfo` file and skips re-emitting `dist/` after `nest build` / `nest start --watch` deletes it.
3. **NativeWind v4 + Reanimated v4 Babel configuration:** Use `['babel-preset-expo', { jsxImportSource: 'nativewind' }]`, `'nativewind/babel'`, and `'react-native-reanimated/plugin'` only. Do **not** add `react-native-worklets/plugin` separately, as Reanimated v4 includes it internally.
4. **pnpm hoisted linker (`.npmrc`):** `node-linker=hoisted` is configured so React Native, Metro, and Expo autolinking resolve dependencies cleanly inside the pnpm monorepo.
5. **`allowImportingTsExtensions` in `apps/mobile/tsconfig.json`:** Enabled alongside `noEmit: true` so mobile TypeScript accepts raw `.ts` re-exports from `@monvella/contracts`.
6. **Android Development Build toolchain:** Compiling native Android APKs locally requires Android SDK (`ANDROID_HOME`), JDK 17+, and an Android emulator or USB-debugging device (or EAS Build).
