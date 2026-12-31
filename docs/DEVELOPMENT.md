# Development Guide

## Requirements

- Node.js >= 20
- npm >= 10
- Windows 10/11 for live Windows integration testing

## Getting Started

Clone the repository and install dependencies using the lockfile:

```powershell
git clone <repository-url>
cd PortWatch
npm ci
```

Run the development version:

```powershell
npm run dev
```

## Commands

| Command | Description |
| --- | --- |
| `npm ci` | Install dependencies from the lockfile |
| `npm run dev` | Run `src/index.ts` directly via `tsx` |
| `npm run build` | Compile TypeScript (`tsconfig.build.json`) to `dist/` |
| `npm run start` | Run compiled CLI (`node dist/index.js`) |
| `npm run typecheck` | Run strict `tsc --noEmit` across `src/` and `tests/` |
| `npm run lint` | Run ESLint with type-aware rules |
| `npm run lint:fix` | Auto-fix ESLint issues where possible |
| `npm run format` | Format source and tests with Prettier |
| `npm run format:check` | Check Prettier formatting |
| `npm test` | Run all Vitest tests |
| `npm run test:unit` | Run unit tests only |
| `npm run test:integration` | Run read-only integration tests |
| `npm run clean` | Remove `dist/` |

## Verification Workflow

Before submitting changes, run the complete verification sequence:

```powershell
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

All commands should complete successfully before a change is considered ready.

For dependency changes, also run:

```powershell
npm audit
```

## Debugging

Set `PORTWATCH_DEBUG=1` to emit redacted diagnostic logs to `stderr`:

```powershell
$env:PORTWATCH_DEBUG = '1'
node dist/index.js scan
```

## TypeScript Strictness

`tsconfig.json` enforces:

- `strict: true`
- `exactOptionalPropertyTypes: true`
- `noUncheckedIndexedAccess: true`
- `noImplicitOverride: true`
- `noFallthroughCasesInSwitch: true`
- `module: "NodeNext"` / `moduleResolution: "NodeNext"` (ESM with `.js` relative import specifiers)

## Testing Guidelines

- Never terminate real user or system processes in automated tests.
- Mock `ICommandExecutor` when testing platform providers and `WindowsProcessManager`.
- Mock `IPortProvider`, `IProcessProvider`, and `IProcessManager` when testing core services.
- Keep integration tests strictly read-only.
- Use disposable test processes for manual process-termination testing.
- Never use important, system, or personal application processes as termination test targets.

### Manual Testing Utilities

Manual testing utilities are stored in `tests/manual/`.

`tree-test.cjs` creates a parent Node.js process and a child process for testing process-tree termination.

Run it only when intentionally performing manual termination testing in a controlled environment.
