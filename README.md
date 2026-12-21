# n8n-nodes-testrail

[![npm](https://img.shields.io/npm/v/n8n-nodes-testrail.svg)](https://www.npmjs.com/package/n8n-nodes-testrail)
[![CI](https://github.com/oskerine/n8n-nodes-testrail/actions/workflows/ci.yml/badge.svg)](https://github.com/oskerine/n8n-nodes-testrail/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

An [n8n](https://n8n.io) community node for [TestRail](https://www.testrail.com), the test case management tool.
Create runs from CI, **push test results in bulk**, keep cases in sync with your requirements tool, and post run summaries to chat, all from n8n workflows.

This is a community project. It is not made or endorsed by TestRail or Idera.

- [Installation](#installation)
- [Credentials](#credentials)
- [Operations](#operations)
- [Usage](#usage)
- [Examples](#examples)
- [Compatibility](#compatibility)
- [Development](#development)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation.
In n8n: **Settings → Community Nodes → Install**, enter `n8n-nodes-testrail`.

## Credentials

The node uses TestRail's API v2 with HTTP Basic auth (email + API key). It works with TestRail Cloud and TestRail Server.

1. An administrator enables the API: **Administration → Site Settings → API → Enable API**.
2. Each user creates a key: **My Settings → API Keys → Add Key**, then **Save Settings**.
3. In n8n, create a **TestRail API** credential:
   - **TestRail URL**: your instance address, e.g. `https://example.testrail.io` (no `/index.php`).
   - **Email**: the TestRail user's email.
   - **API Key**: the key from step 2.
4. Click **Test**. n8n calls `get_current_user` to check the URL and the key.

The node can only see the projects that user can see. TestRail Cloud limits API calls (about 180 per minute); the node retries automatically when TestRail answers 429.

## Operations

| Resource | Operations |
| --- | --- |
| Result | **Add Many for Cases** (bulk requests, 250 results per request), Add for Case, Add (by test), Get Many for Test, Get Many for Case, Get Many for Run |
| Run | Create, Get, Get Many, Update, Close, Delete |
| Case | Create, Get, Get Many, Update, Delete |
| Plan | Create, Get, Get Many, Update, Add Entry, Close, Delete |
| Test | Get, Get Many (tests of a run, with status filter) |
| Project | Create, Get, Get Many, Update, Delete |
| Suite | Create, Get, Get Many, Update, Delete |
| Section | Create, Get, Get Many, Update, Delete |
| Milestone | Create, Get, Get Many, Update, Delete |

Pickers load from your instance: projects (searchable), suites, sections, statuses (custom statuses included), priorities, case types, templates, users and milestones.

Details:

- IDs can be typed the way TestRail shows them: `C42` for a case works the same as `42`.
- **Status** accepts an ID or, in an expression, a status name: `{{ $json.passed ? 'passed' : 'failed' }}`.
- **Custom Fields (JSON)** sets any custom field by its system name, e.g. `{"custom_automation_type": 1}`.
- Date filters and fields (Created After, Due On…) are converted to the Unix timestamps TestRail expects.
- **Get Many** pages through results (250 per page) with **Return All** or a **Limit**.
- **Add Many for Cases** sends at most 250 results per request per run and returns all created results in input order.
- **Simplify** (cases, runs, tests, plans) returns at most 10 key fields. Turn it off for the raw TestRail object.
- Delete operations return `{ "deleted": true }`.

## Usage

**Report CI results to TestRail**

1. **Webhook** (or a GitHub/GitLab trigger) receives your test report.
2. **TestRail → Run → Create** with a name such as `CI #{{ $json.build }}` and *Include All Cases* off plus *Case IDs*, or on.
3. Split the report into one item per test (**Split Out** node), with a case ID and a passed flag.
4. **TestRail → Result → Add Many for Cases**: Run ID `{{ $('Create Run').item.json.id }}`, Case ID `{{ $json.caseId }}`, Status `{{ $json.passed ? 'passed' : 'failed' }}`, Comment and Elapsed from the report. Inputs up to 250 results are sent in one API call per run; larger inputs are split into multiple 250-result requests for that run.
5. **TestRail → Run → Close**, then post `passed_count` / `failed_count` to Slack.

**Keep cases in sync**: on a new Jira story, create a case in a section with `refs` set to the issue key.

The node can be used as an AI agent tool, e.g. "how many tests failed in the last nightly run?".

## Examples

Ready-to-import workflows in [`examples/`](examples):

- `01-ci-results-to-testrail.json`: create a run, add results for several cases in one request, read them back and close the run.
- `02-case-lifecycle.json`: create a section and a case, update it, read it, delete both.
- `03-plan-with-entry.json`: create a plan, add a run for a suite, close the plan.

## Compatibility

- TestRail Cloud and TestRail Server 6.7 or later (older servers work for most operations; paginated lists are handled either way).
- n8n 1.x and 2.x (tested with n8n 2.50 on Node.js 20, 22 and 24).
- No runtime dependencies.

## Development

~~~bash
npm install
npm run lint
npm test        # unit tests (no network)
npm run build
~~~

The API logic lives in [`core/`](core): a client with an injected transport (no n8n imports, unit-tested) and a registry of declarative resource specs that drives the generic CRUD handlers. See [CONTRIBUTING.md](CONTRIBUTING.md) to add a resource or an operation.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [TestRail API reference](https://support.testrail.com/hc/en-us/sections/7077185274644-API-reference)

## Related Oskerine packages

Each package works on its own; together they cover a full sign-up test in an n8n workflow.

- [n8n-nodes-qa-toolkit](https://github.com/oskerine/n8n-nodes-qa-toolkit) — validate JSON Schema, compare responses by record ID and check latency.
- [n8n-nodes-mailosaur](https://github.com/oskerine/n8n-nodes-mailosaur) — wait for test emails and SMS, extract verification codes and magic links.

## License

[MIT](LICENSE) © Al Tikhonou
