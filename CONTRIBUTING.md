# Contributing to PORTWATCH

Thank you for your interest in contributing to PORTWATCH!

PORTWATCH aims to provide a reliable, safe, and developer-friendly tool for inspecting ports and processes. Contributions should focus on solving real problems, improving reliability, and maintaining the project's architectural standards.

## Table of Contents

- Development Setup
- Project Architecture
- Development Guidelines
- Platform Support Guidelines
- Testing Requirements
- Bug Reports
- Feature Requests
- Pull Request Guidelines
- Code of Conduct

## Development Setup

### Requirements

- Node.js >= 20
- npm >= 10
- Windows 10/11 for Windows integration testing
- Git

### Clone the Repository

```powershell
git clone https://github.com/codewithyuvi06/PORTWATCH.git
cd PortWatch
npm ci
```

### Run the Project

Development mode:

```powershell
npm run dev
```

Production build:

```powershell
npm run build
npm start
```

## Project Architecture

PORTWATCH follows a layered architecture.

| Directory | Responsibility |
|---|---|
| `src/cli/` | CLI commands, parsing, and validation |
| `src/core/` | Platform-independent services, interfaces, models, and errors |
| `src/platform/` | Operating-system-specific implementations |
| `src/tui/` | React + Ink terminal interface |
| `src/utils/` | Shared utilities and subprocess execution |
| `tests/unit/` | Unit tests |
| `tests/integration/` | Safe integration tests |

### Architectural Rules

1. Keep core services platform-independent.
2. Never execute operating-system commands directly inside `src/core/`.
3. Use shared interfaces for platform-specific functionality.
4. Normalize operating-system output into the existing core models.
5. Validate external inputs and operating-system output.
6. Keep subprocess execution safe and predictable.
7. Avoid unnecessary dependencies and architectural complexity.

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before making architectural changes.

## Development Guidelines

- Use TypeScript with strict compiler settings.
- Prefer explicit types and meaningful variable names.
- Follow the existing project structure and naming conventions.
- Use asynchronous operations appropriately.
- Handle operating-system errors gracefully.
- Avoid swallowing exceptions without meaningful handling.
- Keep functions focused and maintainable.
- Update documentation whenever commands, options, shortcuts, or supported platforms change.

### Security and Process Safety

PORTWATCH interacts with real operating-system processes. Safety is a fundamental requirement.

- Never bypass protected-process checks.
- Never introduce implicit process termination.
- Preserve explicit termination confirmation.
- Preserve separate confirmation for process-tree termination.
- Never construct shell commands from untrusted input.
- Use the existing safe subprocess execution utilities.
- Never expose sensitive system information through diagnostic logs.

## Platform Support Guidelines

Windows is the currently implemented platform.

Linux and macOS contributions are welcome, but new providers must follow the existing platform interfaces.

Before implementing a new platform:

1. Review `docs/PLATFORM-SUPPORT.md`.
2. Study the existing Windows provider implementation.
3. Implement the required provider interfaces.
4. Normalize results into shared models.
5. Add appropriate unit and integration tests.
6. Update platform support documentation.

Do not introduce platform-specific dependencies into core services.

## Testing Requirements

Before submitting a pull request, run:

```powershell
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

All checks should pass.

### Testing Rules

- Unit tests should use mocks and controlled fixtures where appropriate.
- Platform provider tests should mock command execution.
- Integration tests must remain safe and read-only.
- Never terminate real user or system processes in automated tests.
- Test failure cases, permission restrictions, and invalid inputs.
- Add regression tests when fixing existing bugs.

## Bug Reports

When reporting a bug, include:

- A clear description of the problem.
- Steps to reproduce it.
- Expected behaviour.
- Actual behaviour.
- Operating system and version.
- Node.js and npm versions.
- Relevant terminal output or error messages.

Remove usernames, sensitive paths, and other private information before sharing logs.

## Feature Requests

Feature requests should explain:

- The problem being addressed.
- Why existing functionality is insufficient.
- The expected behaviour.
- Potential architectural or platform implications.

Proposals should prioritize practical developer problems, reliability, safety, and maintainability.

## Pull Request Guidelines

1. Create a focused branch for your contribution.
2. Keep changes limited to the problem being addressed.
3. Follow existing architectural and coding conventions.
4. Add or update tests where appropriate.
5. Update relevant documentation.
6. Run the complete verification sequence.
7. Provide a clear description of the problem and solution.

Pull requests should explain:

- What changed?
- Why was the change necessary?
- How was it tested?
- Are there any limitations or compatibility considerations?

Avoid unrelated refactoring in focused bug-fix contributions.

## Code of Conduct

Contributors are expected to maintain a respectful, constructive, and professional environment.

Be considerate when reviewing code, discussing proposals, reporting problems, and interacting with other contributors.

## Final Note

Every contribution should make PORTWATCH more reliable, safer, or more useful to developers.

Quality matters more than contribution count.

Thank you for helping improve PORTWATCH!