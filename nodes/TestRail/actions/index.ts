import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import type { TestRailClient } from '../../../core/client';
import { cleanBody, parseJsonObject, resolveStatus, toId } from '../../../core/fields';
import { simplify } from '../../../core/resources';
import type { Entity } from '../../../core/types';

export type Handler = (
	ctx: IExecuteFunctions,
	i: number,
	client: TestRailClient,
	resource: string,
) => Promise<IDataObject | IDataObject[]>;

const DATE_FIELDS = new Set([
	'created_after',
	'created_before',
	'updated_after',
	'due_on',
	'start_on',
]);

const obj = (ctx: IExecuteFunctions, name: string, i: number) => ({
	...((ctx.getNodeParameter(name, i, {}) ?? {}) as IDataObject),
});
const project = (ctx: IExecuteFunctions, i: number) =>
	toId(ctx.getNodeParameter('projectId', i, '', { extractValue: true }), 'Project ID');
const limitOf = (ctx: IExecuteFunctions, i: number) =>
	ctx.getNodeParameter('returnAll', i, false)
		? undefined
		: (ctx.getNodeParameter('limit', i, 50) as number);
const asData = (v: unknown) => v as IDataObject;

/** n8n values -> TestRail body: dates to unix seconds, 0 / empty ids dropped, custom fields JSON merged. */
export function toBody(
	ctx: IExecuteFunctions,
	i: number,
	fields: IDataObject,
): Record<string, unknown> {
	const custom = 'customFieldsJson' in fields ? fields.customFieldsJson : undefined;
	delete fields.customFieldsJson;
	const out: Record<string, unknown> = {};
	for (const [k, v] of Object.entries(fields)) {
		if (DATE_FIELDS.has(k)) {
			if (v) out[k] = Math.floor(new Date(String(v)).getTime() / 1000);
			continue;
		}
		if ((k.endsWith('_id') && (v === 0 || v === '0')) || v === '') continue;
		if (k === 'entries') {
			out[k] = typeof v === 'string' ? JSON.parse(v || '[]') : v;
			continue;
		}
		out[k] = v;
	}
	try {
		return { ...cleanBody(out), ...parseJsonObject(custom, 'Custom Fields (JSON)') };
	} catch (e) {
		throw new NodeOperationError(ctx.getNode(), (e as Error).message, { itemIndex: i });
	}
}

/** Filters become query params; booleans 1/0, dates unix seconds. */
function toParams(ctx: IExecuteFunctions, i: number, filters: IDataObject) {
	const p: Record<string, string | number | boolean> = {};
	for (const [k, v] of Object.entries(toBody(ctx, i, filters))) {
		p[k] = Array.isArray(v) ? v.join(',') : (v as string | number | boolean);
	}
	return p;
}

function out(
	ctx: IExecuteFunctions,
	i: number,
	client: TestRailClient,
	resource: string,
	data: Entity | Entity[],
) {
	const spec = client.spec(resource);
	const s = spec.simplifyFields && ctx.getNodeParameter('simplify', i, true);
	const map = (e: Entity) => asData(s ? simplify(spec, e) : e);
	return Array.isArray(data) ? data.map(map) : map(data);
}

let statusCache: Entity[] | undefined;
async function status(ctx: IExecuteFunctions, i: number, client: TestRailClient): Promise<number> {
	const raw = ctx.getNodeParameter('statusId', i, '');
	if (/^\d+$/.test(String(raw).trim())) return Number(raw);
	statusCache = statusCache ?? (await client.statuses());
	try {
		return resolveStatus(
			raw,
			statusCache as Array<{ id?: unknown; name?: unknown; label?: unknown }>,
		);
	} catch (e) {
		throw new NodeOperationError(ctx.getNode(), (e as Error).message, { itemIndex: i });
	}
}

export async function resultBody(
	ctx: IExecuteFunctions,
	i: number,
	client: TestRailClient,
): Promise<Record<string, unknown>> {
	return {
		status_id: await status(ctx, i, client),
		...toBody(ctx, i, obj(ctx, 'additionalFields', i)),
	};
}

// ---------- generic handlers driven by ResourceSpec ----------

const generic: Record<string, Handler> = {
	async get(ctx, i, client, resource) {
		return out(
			ctx,
			i,
			client,
			resource,
			await client.getOne(
				resource,
				toId(ctx.getNodeParameter('id', i), client.spec(resource).name + ' ID'),
			),
		);
	},
	async getAll(ctx, i, client, resource) {
		const spec = client.spec(resource);
		const parent =
			spec.listParent === 'project'
				? project(ctx, i)
				: spec.listParent === 'run'
					? toId(ctx.getNodeParameter('runId', i), 'Run ID')
					: undefined;
		return out(
			ctx,
			i,
			client,
			resource,
			await client.list(
				resource,
				parent,
				toParams(ctx, i, obj(ctx, 'filters', i)),
				limitOf(ctx, i),
			),
		);
	},
	async create(ctx, i, client, resource) {
		const spec = client.spec(resource);
		const body: Record<string, unknown> = { ...toBody(ctx, i, obj(ctx, 'additionalFields', i)) };
		if (resource === 'case') body.title = ctx.getNodeParameter('title', i);
		else body.name = ctx.getNodeParameter('name', i);
		let parent: number | undefined;
		if (spec.addParent === 'project') parent = project(ctx, i);
		if (spec.addParent === 'section')
			parent = toId(ctx.getNodeParameter('sectionId', i), 'Section ID');
		return out(ctx, i, client, resource, await client.create(resource, parent, body));
	},
	async update(ctx, i, client, resource) {
		const body = toBody(ctx, i, obj(ctx, 'updateFields', i));
		if (!Object.keys(body).length)
			throw new NodeOperationError(ctx.getNode(), 'Add at least one field to update', {
				itemIndex: i,
			});
		return out(
			ctx,
			i,
			client,
			resource,
			await client.update(resource, toId(ctx.getNodeParameter('id', i), 'ID'), body),
		);
	},
	async close(ctx, i, client, resource) {
		return out(
			ctx,
			i,
			client,
			resource,
			await client.close(resource, toId(ctx.getNodeParameter('id', i), 'ID')),
		);
	},
	async delete(ctx, i, client, resource) {
		await client.remove(resource, toId(ctx.getNodeParameter('id', i), 'ID'));
		return { deleted: true };
	},
};

/**
 * Handlers keyed by resource and operation. Resources listed in core/resources.ts get the generic
 * CRUD handlers for their operations; add special cases here.
 */
export const special: Record<string, Record<string, Handler>> = {
	plan: {
		async addEntry(ctx, i, client) {
			const body = {
				suite_id: ctx.getNodeParameter('suiteIdNumber', i),
				...toBody(ctx, i, obj(ctx, 'additionalFields', i)),
			};
			return out(
				ctx,
				i,
				client,
				'plan',
				await client.addPlanEntry(toId(ctx.getNodeParameter('id', i), 'Plan ID'), body),
			);
		},
	},
	result: {
		async add(ctx, i, client) {
			return asData(
				await client.addResult(
					toId(ctx.getNodeParameter('testId', i), 'Test ID'),
					await resultBody(ctx, i, client),
				),
			);
		},
		async addForCase(ctx, i, client) {
			return asData(
				await client.addResultForCase(
					toId(ctx.getNodeParameter('runId', i), 'Run ID'),
					toId(ctx.getNodeParameter('caseId', i), 'Case ID'),
					await resultBody(ctx, i, client),
				),
			);
		},
		async get(ctx, i, client) {
			return (
				await client.getResults(
					toId(ctx.getNodeParameter('testId', i), 'Test ID'),
					toParams(ctx, i, obj(ctx, 'filters', i)),
					limitOf(ctx, i),
				)
			).map(asData);
		},
		async getForCase(ctx, i, client) {
			return (
				await client.getResultsForCase(
					toId(ctx.getNodeParameter('runId', i), 'Run ID'),
					toId(ctx.getNodeParameter('caseId', i), 'Case ID'),
					toParams(ctx, i, obj(ctx, 'filters', i)),
					limitOf(ctx, i),
				)
			).map(asData);
		},
		async getForRun(ctx, i, client) {
			return (
				await client.getResultsForRun(
					toId(ctx.getNodeParameter('runId', i), 'Run ID'),
					toParams(ctx, i, obj(ctx, 'filters', i)),
					limitOf(ctx, i),
				)
			).map(asData);
		},
	},
};

export function findHandler(
	client: TestRailClient,
	resource: string,
	operation: string,
): Handler | undefined {
	if (special[resource]?.[operation]) return special[resource][operation];
	if (resource === 'result') return undefined;
	const spec = client.spec(resource);
	return (spec.operations as string[]).includes(operation) ? generic[operation] : undefined;
}

export function resetCaches() {
	statusCache = undefined;
}
