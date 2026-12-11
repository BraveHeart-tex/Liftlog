# Data access

Read this when changing queries, repositories, live reads, or feature hooks.

## Ownership

- Routes and UI components render data and dispatch actions. They do not import Drizzle, build queries, or own business rules.
- Feature hooks own screen state, derived data, live subscriptions, and action orchestration.
- Repositories own table imports, query construction, transactions, reads/writes, and database invariants.
- Reuse `*Query` builders across live, fallback, and derived reads.
- Use `useLiveWithFallback` for reactive reads.

## Change gate

Keep queries and invariants in repositories and cover success and error paths. Run the shared validation in [`AGENTS.md`](../AGENTS.md).
