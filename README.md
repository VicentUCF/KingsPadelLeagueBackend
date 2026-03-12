# Fantasy Backend

REST API for a padel fantasy league (Kings League-style). Manages seasons, teams, players, lineups, match results, standings and MVP elections.

## Tech stack

| Layer           | Technology                                           |
| --------------- | ---------------------------------------------------- |
| Runtime         | Node.js 22 + TypeScript 5 (strict)                   |
| Framework       | Fastify 5                                            |
| Database        | PostgreSQL on Supabase (Prisma 7 + driver adapter)   |
| Auth            | Supabase Auth — JWT validated via `@fastify/jwt`     |
| Validation      | Zod 4                                                |
| Tests           | Vitest 4                                             |
| Docs            | OpenAPI 3 via `@fastify/swagger` — served at `/docs` |
| Package manager | pnpm                                                 |

## Architecture

Modular monolith. Each module follows the same structure:

```
src/modules/<name>/
  application/use-cases/          pure async functions, no framework deps
    __tests__/                    unit tests with mocked repos
  domain/
    <entity>.ts                   plain TS types
    errors/<entity>Errors.ts      extend AppError
  infrastructure/
    repositories/<entity>Repo.ts  IRepo interface + PrismaImpl
    http/<entity>.routes.ts       thin Fastify plugin
    http/<entity>.schema.ts       Zod input validation
```

**Rules:**

- Prisma is infrastructure — never imported in use cases or controllers
- Use cases receive repo interfaces, not concrete implementations
- Routes parse with Zod, call one use case, map to response DTO
- Errors follow a consistent envelope: `{ error: { code, message, details } }`

## Modules

| Module      | Endpoints                                                                                                                                                                                                     | Description                                      |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `users`     | `GET /users/me`, `GET /users/:id`, `POST /users/:id/roles`, `PATCH /users/:id/deactivate`                                                                                                                     | User profile + role management                   |
| `seasons`   | `POST /seasons`, `POST /seasons/:id/activate`, `GET /seasons`, `GET /seasons/:id`                                                                                                                             | Season lifecycle (DRAFT → ACTIVE → ARCHIVED)     |
| `teams`     | `POST /teams`, `POST /teams/:id/role-assignments`, `GET /teams`, `GET /teams/:id`                                                                                                                             | Team management + president/delegate assignments |
| `players`   | `POST /players`, `GET /players`, `GET /players/:id`                                                                                                                                                           | Player profiles                                  |
| `matchdays` | `POST /matchdays`, `GET /matchdays`, `GET /matchdays/:id`                                                                                                                                                     | Matchday scheduling                              |
| `fixtures`  | `POST /fixtures`, `GET /fixtures`, `GET /fixtures/:id`                                                                                                                                                        | Individual match fixtures                        |
| `roster`    | `POST /roster/change-requests`, `POST /roster/change-requests/:id/decision`, `POST /roster/guest-requests`, `POST /roster/guest-requests/:id/decision`, `GET /roster/memberships`                             | Roster changes + guest player requests           |
| `lineups`   | `POST /lineups`, `POST /lineups/:id/lock`, `POST /lineups/:id/publish`, `POST /lineups/:id/force-change`, `GET /lineups`                                                                                      | Team lineup submission + admin lifecycle         |
| `results`   | `POST /results/pair-matches`, `POST /fixtures/:id/close`, `POST /sanctions`, `POST /seasons/:id/standings/recalculate`, `GET /seasons/:id/standings`                                                          | Match results, sanctions, standings              |
| `mvp`       | `POST /mvp/elections`, `POST /mvp/elections/:id/advance`, `POST /mvp/elections/:id/nominate`, `POST /mvp/elections/:id/vote/internal`, `POST /mvp/elections/:id/vote/public`, `POST /mvp/elections/:id/close` | MVP election lifecycle                           |

## Authorization

| Guard                            | Who                                      | Applied to                                                                                                                      |
| -------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `authenticate`                   | Any valid Supabase JWT                   | All protected routes                                                                                                            |
| `requireAdmin`                   | Users with `ADMIN` global role           | Mutations: seasons, teams, players, matchdays, fixtures, results, lineups (lock/publish/force), roster decisions, MVP elections |
| `requireTeamPresidentOrDelegate` | Active president or delegate of the team | Roster proposals, lineup submission, MVP nominations and internal votes                                                         |

On first authenticated request, a local `User` record is automatically provisioned from the Supabase JWT payload (email, display name).

## Getting started

### Prerequisites

- Node.js 22
- pnpm 10
- A Supabase project (free tier works)

### Setup

```bash
# 1. Install dependencies
pnpm install

# 2. Configure environment
cp .env.example .env
# Fill in DATABASE_URL and SUPABASE_JWT_SECRET

# 3. Generate Prisma client
pnpm prisma:generate

# 4. Run migrations (already applied if using the existing Supabase project)
pnpm prisma:deploy

# 5. Start development server
pnpm dev
```

The API will be available at `http://localhost:3000`.
OpenAPI docs: `http://localhost:3000/docs`

### Environment variables

| Variable              | Required | Default       | Description                                                         |
| --------------------- | -------- | ------------- | ------------------------------------------------------------------- |
| `NODE_ENV`            | No       | `development` | `development` \| `production` \| `test`                             |
| `PORT`                | No       | `3000`        | HTTP port                                                           |
| `LOG_LEVEL`           | No       | `info`        | Pino log level                                                      |
| `DATABASE_URL`        | **Yes**  | —             | Supabase Postgres connection string                                 |
| `SUPABASE_JWT_SECRET` | **Yes**  | —             | From Supabase → Settings → API → JWT Secret                         |
| `CORS_ORIGIN`         | No       | `*`           | Comma-separated allowed origins. Use specific origins in production |

## Development

```bash
pnpm dev            # start with hot reload (tsx watch)
pnpm test           # run tests in watch mode
pnpm test:run       # run tests once
pnpm test:coverage  # run tests with coverage report
pnpm lint           # ESLint
pnpm lint:fix       # ESLint with auto-fix
pnpm format         # Prettier
pnpm format:check   # Prettier check (used in CI)
pnpm typecheck      # TypeScript without emitting
pnpm build          # compile to dist/
```

## Git workflow

Commits follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat:     new feature
fix:      bug fix
chore:    maintenance (deps, build, config)
docs:     documentation only
refactor: code restructure, no feature/fix
test:     add or fix tests
perf:     performance improvement
ci:       CI/CD changes
```

Pre-commit hooks (Husky) automatically run lint-staged on staged files and validate the commit message format.

## CI

GitHub Actions runs on every push and pull request to `main`/`develop`:

1. TypeScript typecheck
2. ESLint
3. Prettier format check
4. Vitest unit tests
5. Production build

## Database schema

23 models, 16 enums. Migration managed with Prisma.
Key entities: `User`, `Season`, `Team`, `Player`, `TeamRoleAssignment`, `TeamMembership`, `Matchday`, `Fixture`, `Lineup`, `LineupPair`, `PairMatch`, `Sanction`, `SeasonStandingsSnapshot`, `MvpElection`, `MvpNomination`, `MvpVote`.
