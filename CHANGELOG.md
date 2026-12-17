# Changelog

## 0.1.0 (2026-12-17)

First release.

- Resources: Project, Suite, Section, Case, Run, Test, Result, Plan, Milestone, with create, get, get many, update, delete (and close for runs and plans) where TestRail supports them.
- Results: add by test, add for case, bulk Add Many for Cases (one request per run), and get many for a test, case or run.
- Status by ID or name, custom fields as JSON, C-prefixed case IDs, date filters as Unix timestamps.
- Pickers for projects, suites, sections, statuses, priorities, case types, templates, users and milestones.
- Pagination, automatic retry on HTTP 429, Simplify output.
- TestRail API credential (URL, email, API key) with a credential test.
