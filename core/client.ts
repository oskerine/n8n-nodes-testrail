import { errorMessage, TestRailApiError } from './errors';
import { endpoint, resourceRegistry, ResourceSpec } from './resources';
import type { Entity, Transport, TransportRequest } from './types';

export interface ClientOptions {
	sleep?: (ms: number) => Promise<unknown>;
	/** Retries after HTTP 429 (honours Retry-After). Default 3. */
	maxRetries?: number;
}

const PAGE = 250;
/** TestRail accepts at most 250 results per add_results_for_cases request. */
export const RESULTS_PER_REQUEST = 250;

export class TestRailClient {
	private readonly sleep: (ms: number) => Promise<unknown>;
	private readonly maxRetries: number;

	constructor(
		private readonly transport: Transport,
		options: ClientOptions = {},
	) {
		this.sleep = options.sleep ?? (async () => undefined);
		this.maxRetries = options.maxRetries ?? 3;
	}

	async request<T = unknown>(req: TransportRequest): Promise<T> {
		for (let attempt = 0; ; attempt++) {
			const res = await this.transport(req);
			if (res.statusCode >= 200 && res.statusCode < 300) return res.body as T;
			if (res.statusCode === 429 && attempt < this.maxRetries) {
				const header = res.headers['retry-after'];
				const seconds = Number(Array.isArray(header) ? header[0] : header);
				await this.sleep(
					(Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 120) : 2 ** attempt * 5) *
						1000,
				);
				continue;
			}
			throw new TestRailApiError(res.statusCode, errorMessage(res.statusCode, res.body), res.body);
		}
	}

	get<T = unknown>(ep: string, params?: TransportRequest['params']) {
		return this.request<T>({ method: 'GET', endpoint: ep, params });
	}

	post<T = unknown>(ep: string, body: unknown = {}) {
		return this.request<T>({ method: 'POST', endpoint: ep, body });
	}

	/** Read every page of a list endpoint; accepts both paginated objects and plain arrays (older TestRail). */
	async getAll(
		ep: string,
		key: string,
		params: TransportRequest['params'] = {},
		limit?: number,
	): Promise<Entity[]> {
		const out: Entity[] = [];
		let offset = 0;
		for (;;) {
			const pageSize = limit !== undefined ? Math.min(PAGE, limit - out.length) : PAGE;
			const body = await this.get<unknown>(ep, { ...params, limit: pageSize, offset });
			if (Array.isArray(body)) {
				out.push(...(body as Entity[]));
				break;
			}
			const b = (body ?? {}) as Record<string, unknown>;
			const items = (Array.isArray(b[key]) ? b[key] : []) as Entity[];
			out.push(...items);
			const next = (b._links as { next?: string | null } | undefined)?.next;
			if (!next || items.length === 0 || (limit !== undefined && out.length >= limit)) break;
			offset += items.length;
		}
		return limit !== undefined ? out.slice(0, limit) : out;
	}

	spec(resource: string): ResourceSpec {
		return resourceRegistry.get(resource);
	}

	// ---- generic CRUD driven by ResourceSpec ----
	getOne(resource: string, id: number | string) {
		return this.get<Entity>(endpoint(this.spec(resource), 'get', id));
	}

	async list(
		resource: string,
		parentId?: number | string,
		filters: TransportRequest['params'] = {},
		limit?: number,
	): Promise<Entity[]> {
		const spec = this.spec(resource);
		const ep = endpoint(spec, 'list', parentId);
		if (!spec.paginated) {
			const body = await this.get<unknown>(ep, filters);
			const items = (
				Array.isArray(body)
					? body
					: (((body as Record<string, unknown>)?.[spec.plural] as Entity[]) ?? [])
			) as Entity[];
			return limit !== undefined ? items.slice(0, limit) : items;
		}
		return this.getAll(ep, spec.plural, filters, limit);
	}

	create(resource: string, parentId: number | string | undefined, body: Record<string, unknown>) {
		return this.post<Entity>(endpoint(this.spec(resource), 'add', parentId), body);
	}

	update(resource: string, id: number | string, body: Record<string, unknown>) {
		return this.post<Entity>(endpoint(this.spec(resource), 'update', id), body);
	}

	close(resource: string, id: number | string) {
		return this.post<Entity>(endpoint(this.spec(resource), 'close', id));
	}

	async remove(resource: string, id: number | string): Promise<void> {
		await this.post(endpoint(this.spec(resource), 'delete', id));
	}

	// ---- results ----
	addResult(testId: number | string, result: Record<string, unknown>) {
		return this.post<Entity>('add_result/' + enc(testId), result);
	}

	addResultForCase(
		runId: number | string,
		caseId: number | string,
		result: Record<string, unknown>,
	) {
		return this.post<Entity>('add_result_for_case/' + enc(runId) + '/' + enc(caseId), result);
	}

	async addResultsForCases(
		runId: number | string,
		results: Array<Record<string, unknown>>,
	): Promise<Entity[]> {
		const out: Entity[] = [];
		for (let start = 0; start < results.length; start += RESULTS_PER_REQUEST) {
			const batch = await this.post<Entity[]>(
				'add_results_for_cases/' + enc(runId),
				{ results: results.slice(start, start + RESULTS_PER_REQUEST) },
			);
			out.push(...(Array.isArray(batch) ? batch : []));
		}
		return out;
	}

	getResults(testId: number | string, filters: TransportRequest['params'] = {}, limit?: number) {
		return this.getAll('get_results/' + enc(testId), 'results', filters, limit);
	}

	getResultsForCase(
		runId: number | string,
		caseId: number | string,
		filters: TransportRequest['params'] = {},
		limit?: number,
	) {
		return this.getAll(
			'get_results_for_case/' + enc(runId) + '/' + enc(caseId),
			'results',
			filters,
			limit,
		);
	}

	getResultsForRun(
		runId: number | string,
		filters: TransportRequest['params'] = {},
		limit?: number,
	) {
		return this.getAll('get_results_for_run/' + enc(runId), 'results', filters, limit);
	}

	// ---- plans ----
	addPlanEntry(planId: number | string, entry: Record<string, unknown>) {
		return this.post<Entity>('add_plan_entry/' + enc(planId), entry);
	}

	// ---- lookups for pickers ----
	statuses() {
		return this.get<Entity[]>('get_statuses');
	}
	priorities() {
		return this.get<Entity[]>('get_priorities');
	}
	caseTypes() {
		return this.get<Entity[]>('get_case_types');
	}
	templates(projectId: number | string) {
		return this.get<Entity[]>('get_templates/' + enc(projectId));
	}
	async users(projectId?: number | string): Promise<Entity[]> {
		const list = async (ep: string) => {
			const body = await this.get<unknown>(ep);
			return (
				Array.isArray(body) ? body : (((body as Record<string, unknown>)?.users as Entity[]) ?? [])
			) as Entity[];
		};
		if (projectId) {
			// Users explicitly assigned to the project; empty when the project has no per-project user list
			const projectUsers = await list('get_users/' + enc(projectId)).catch(() => [] as Entity[]);
			if (projectUsers.length) return projectUsers;
		}
		return list('get_users').catch(() => [] as Entity[]);
	}
	currentUser() {
		return this.get<Entity>('get_current_user');
	}
}

const enc = (v: number | string) => {
	const s = String(v ?? '').trim();
	if (!s) throw new Error('Missing ID');
	return encodeURIComponent(s);
};
