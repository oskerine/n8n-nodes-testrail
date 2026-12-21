import { describe, expect, it } from 'vitest';
import { TestRailClient } from '../core/client';
import { TestRailApiError } from '../core/errors';
import { cleanBody, parseJsonObject, resolveStatus, toId, toIdList } from '../core/fields';
import { endpoint, resourceRegistry, simplify } from '../core/resources';
import type { Transport, TransportRequest, TransportResponse } from '../core/types';
import { buildUrl, normaliseBaseUrl } from '../core/url';

function fake(handler: (req: TransportRequest, n: number) => Partial<TransportResponse>) {
	const calls: TransportRequest[] = [];
	const t: Transport = async (req) => {
		calls.push(req);
		const r = handler(req, calls.length);
		return { statusCode: r.statusCode ?? 200, headers: r.headers ?? {}, body: r.body };
	};
	return { t, calls };
}

describe('url', () => {
	it('normalises the instance address', () => {
		expect(normaliseBaseUrl('example.testrail.io/')).toBe('https://example.testrail.io');
		expect(normaliseBaseUrl('https://tr.local/testrail/index.php?/dashboard')).toBe(
			'https://tr.local/testrail',
		);
	});
	it('uses query-string routing and appends filters with &', () => {
		expect(
			buildUrl('https://x.testrail.io', {
				endpoint: 'get_cases/1',
				params: { suite_id: 2, filter: 'log in', is_completed: false, empty: '' },
			}),
		).toBe(
			'https://x.testrail.io/index.php?/api/v2/get_cases/1&suite_id=2&filter=log%20in&is_completed=0',
		);
	});
});

describe('resources', () => {
	it('derives endpoints from the naming convention', () => {
		const c = resourceRegistry.get('case');
		expect(endpoint(c, 'list', 3)).toBe('get_cases/3');
		expect(endpoint(c, 'add', 7)).toBe('add_case/7');
		expect(endpoint(c, 'get', 9)).toBe('get_case/9');
		expect(endpoint(resourceRegistry.get('project'), 'list')).toBe('get_projects');
		expect(endpoint(resourceRegistry.get('run'), 'close', 5)).toBe('close_run/5');
		expect(() => endpoint(c, 'get')).toThrow(/missing case ID/);
	});
	it('simplifies to at most 10 fields', () => {
		for (const spec of resourceRegistry.list())
			expect((spec.simplifyFields ?? []).length).toBeLessThanOrEqual(10);
		expect(simplify(resourceRegistry.get('run'), { id: 1, name: 'R', url: 'u', extra: 1 })).toEqual(
			{ id: 1, name: 'R', url: 'u' },
		);
	});
});

describe('fields', () => {
	it('parses ids and id lists, accepting the C prefix', () => {
		expect(toId('C42', 'Case ID')).toBe(42);
		expect(() => toId('abc', 'Case ID')).toThrow(/positive number/);
		expect(toIdList('1, C2;3 x')).toEqual([1, 2, 3]);
		expect(cleanBody({ case_ids: '1,2', name: 'x', empty: '' })).toEqual({
			case_ids: [1, 2],
			name: 'x',
		});
	});
	it('parses custom fields JSON', () => {
		expect(parseJsonObject('{"custom_x":1}', 'Custom')).toEqual({ custom_x: 1 });
		expect(parseJsonObject('', 'Custom')).toEqual({});
		expect(() => parseJsonObject('[1]', 'Custom')).toThrow(/JSON object/);
	});
	it('resolves status names', () => {
		const s = [
			{ id: 1, name: 'passed', label: 'Passed' },
			{ id: 5, name: 'failed', label: 'Failed' },
		];
		expect(resolveStatus('Failed', s)).toBe(5);
		expect(resolveStatus('1', s)).toBe(1);
		expect(() => resolveStatus('flaky', s)).toThrow(/passed, failed/);
	});
});

describe('TestRailClient', () => {
	it('follows _links.next pagination', async () => {
		const { t, calls } = fake((req) => {
			const offset = Number(req.params?.offset);
			return {
				body: {
					offset,
					limit: 250,
					size: offset === 0 ? 250 : 1,
					_links: { next: offset === 0 ? '/api/v2/get_cases/1&offset=250' : null },
					cases: offset === 0 ? Array.from({ length: 250 }, (_, k) => ({ id: k })) : [{ id: 999 }],
				},
			};
		});
		const cases = await new TestRailClient(t).list('case', 1, { suite_id: 2 });
		expect(cases).toHaveLength(251);
		expect(calls[1].params).toMatchObject({ suite_id: 2, offset: 250, limit: 250 });
	});
	it('accepts plain arrays from older TestRail versions and non-paginated suites', async () => {
		const { t } = fake(() => ({ body: [{ id: 1 }, { id: 2 }] }));
		expect(await new TestRailClient(t).list('run', 1)).toHaveLength(2);
		expect(await new TestRailClient(t).list('suite', 1, {}, 1)).toEqual([{ id: 1 }]);
	});
	it('honours limit', async () => {
		const { t, calls } = fake(() => ({
			body: { _links: { next: 'x' }, cases: [{ id: 1 }, { id: 2 }, { id: 3 }] },
		}));
		expect(await new TestRailClient(t).list('case', 1, {}, 3)).toHaveLength(3);
		expect(calls[0].params?.limit).toBe(3);
	});
	it('retries 429 with Retry-After then succeeds', async () => {
		const slept: number[] = [];
		const { t } = fake((_req, n) =>
			n === 1
				? { statusCode: 429, headers: { 'retry-after': '2' }, body: { error: 'rate' } }
				: { body: { id: 5 } },
		);
		const r = await new TestRailClient(t, { sleep: async (ms) => slept.push(ms) }).getOne(
			'case',
			5,
		);
		expect(r).toEqual({ id: 5 });
		expect(slept).toEqual([2000]);
	});
	it('turns API errors into TestRailApiError with the API message', async () => {
		const { t } = fake(() => ({
			statusCode: 400,
			body: { error: 'Field :title is a required field.' },
		}));
		await expect(new TestRailClient(t).create('case', 1, {})).rejects.toMatchObject({
			statusCode: 400,
			message: 'TestRail API error 400: Field :title is a required field.',
		});
		await expect(new TestRailClient(t).create('case', 1, {})).rejects.toBeInstanceOf(
			TestRailApiError,
		);
	});
	it('posts bulk results to add_results_for_cases', async () => {
		const { t, calls } = fake((req) => ({
			body: (req.body as { results: unknown[] }).results.map((_, k) => ({ id: k })),
		}));
		const r = await new TestRailClient(t).addResultsForCases(3, [
			{ case_id: 1, status_id: 1 },
			{ case_id: 2, status_id: 5 },
		]);
		expect(r).toHaveLength(2);
		expect(calls[0]).toMatchObject({ method: 'POST', endpoint: 'add_results_for_cases/3' });
	});
	it('splits large bulk result sets into requests of at most 250 per run', async () => {
		const { t, calls } = fake((req) => ({
			body: (req.body as { results: unknown[] }).results.map((_, k) => ({ id: k })),
		}));
		const input = Array.from({ length: 251 }, (_, i) => ({ case_id: i + 1, status_id: 1 }));
		const r = await new TestRailClient(t).addResultsForCases(3, input);
		expect(r).toHaveLength(251);
		expect(calls.map((c) => (c.body as { results: unknown[] }).results.length)).toEqual([250, 1]);
		expect(calls.every((c) => c.endpoint === 'add_results_for_cases/3')).toBe(true);
	});
});

describe('users picker', () => {
	it('falls back to all users when the project has no per-project user list', async () => {
		const { t, calls } = fake((req) => ({
			body: req.endpoint === 'get_users/1' ? { users: [] } : { users: [{ id: 1, name: 'A' }] },
		}));
		expect(await new TestRailClient(t).users(1)).toEqual([{ id: 1, name: 'A' }]);
		expect(calls.map((c) => c.endpoint)).toEqual(['get_users/1', 'get_users']);
	});
	it('uses the project user list when it is not empty', async () => {
		const { t, calls } = fake(() => ({ body: [{ id: 2, name: 'B' }] }));
		expect(await new TestRailClient(t).users(1)).toEqual([{ id: 2, name: 'B' }]);
		expect(calls).toHaveLength(1);
	});
});
