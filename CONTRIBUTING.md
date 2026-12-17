# Contributing

Thanks for helping! Issues and pull requests are welcome.

## Setup

~~~bash
npm install
npm run lint && npm run typecheck && npm test && npm run build
~~~

Run a local n8n with the node: `npm run dev`. A free 30-day TestRail Cloud trial is enough for manual testing.

## Layout

| Path | What |
| --- | --- |
| `core/url.ts` | Builds `/index.php?/api/v2/<endpoint>&filters` URLs |
| `core/client.ts` | API client: pagination, 429 retries, errors, generic CRUD, results |
| `core/resources.ts` | Registry of resource specs (endpoints by naming convention, Simplify fields) |
| `core/fields.ts` | IDs (`C42`), id lists, custom fields JSON, status names |
| `nodes/TestRail/descriptions/` | UI parameters |
| `nodes/TestRail/actions/` | Generic handlers plus special cases (results, plan entries) |
| `nodes/TestRail/methods/` | Pickers (loadOptions and the project list search) |

## How to add a resource

If the entity follows TestRail's endpoint naming (`get_x/:id`, `get_xs/:parent`, `add_x/:parent`, `update_x/:id`, `delete_x/:id`):

1. Register a `ResourceSpec` in `core/resources.ts` (singular, plural, parents, operations, optional `simplifyFields` ≤ 10) and add a unit test.
2. Add the resource option, its operations and fields in `descriptions/index.ts`. The generic handlers do the rest.
3. Update the README table and `CHANGELOG.md`.

## How to add a special operation

Add a client method in `core/client.ts` (with a test using the fake transport), the option with an `action` in the descriptions, and a handler under `special[resource][operation]` in `actions/index.ts`.

## Rules

- No runtime dependencies (n8n verified-node rule). HTTP goes through `this.helpers.httpRequestWithAuthentication`.
- Wrap errors in `NodeApiError` / `NodeOperationError`; delete operations return `{ deleted: true }`.
- `npm run lint` must pass with no warnings.
- Use Conventional Commits (`feat:`, `fix:`, `docs:`).
