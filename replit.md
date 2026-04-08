# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Artifacts

### DashUp 3D: Endless Escape (`artifacts/dashup-3d`)
- **Type**: react-vite, served at `/`
- **Purpose**: 3D endless runner browser game built with Three.js
- **Key files**:
  - `src/game/GameEngine.ts` — core Three.js game engine (scene, player, obstacles, physics, collision)
  - `src/game/useGame.ts` — React hook wrapping the engine lifecycle
  - `src/components/GameUI.tsx` — all game UI screens (Splash, Menu, HUD, Pause, Game Over)
  - `src/game-styles.css` — all game styles (dark neon theme)
- **Features**:
  - Splash → Menu → Game → Pause → Game Over screen flow
  - 3D cube player with gravity-based jump + double jump
  - Procedurally spawning obstacles with varying sizes
  - Score system with localStorage high score persistence
  - Speed increases over time (difficulty scaling)
  - Spacebar / tap jump, double tap for super jump
  - Mobile touch + desktop keyboard support
  - Pause/Resume functionality
  - Neon cyan color theme, particle trail, glowing lights
