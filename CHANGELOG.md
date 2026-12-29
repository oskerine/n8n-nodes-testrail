# Changelog

## Unreleased

## 0.1.3 (2026-12-29)

- Republished from GitHub Actions with npm provenance. No functional changes.

## 0.1.2 (2026-12-24)

- **Add Many for Cases** now splits inputs larger than 250 results per run into multiple `add_results_for_cases` requests, matching TestRail's per-request limit, and returns all created results in order.

## 0.1.1 (2026-12-17)

- Fixed the users picker, which was empty for projects without a per-project user list; it now falls back to all users.
- Removed scaffold notes from the repository.
- CI runs on Node.js 22 and 24.
- Publish workflow: npm trusted publishing (OIDC) with provenance, npm >= 11.5.1, no npm token.

## 0.1.0 (2026-12-17)

First release.

- Resources: Project, Suite, Section, Case, Run, Test, Result, Plan, Milestone, with create, get, get many, update, delete (and close for runs and plans) where TestRail supports them.
- Results: add by test, add for case, bulk Add Many for Cases (one request per run), and get many for a test, case or run.
- Status by ID or name, custom fields as JSON, C-prefixed case IDs, date filters as Unix timestamps.
- Pickers for projects, suites, sections, statuses, priorities, case types, templates, users and milestones.
- Pagination, automatic retry on HTTP 429, Simplify output.
- TestRail API credential (URL, email, API key) with a credential test.
