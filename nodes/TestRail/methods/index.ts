import type {
	ILoadOptionsFunctions,
	INodeListSearchResult,
	INodePropertyOptions,
} from 'n8n-workflow';
import type { Entity } from '../../../core/types';
import { createClient } from '../shared/transport';

function projectId(ctx: ILoadOptionsFunctions): string {
	const v = ctx.getCurrentNodeParameter('projectId', { extractValue: true });
	return v === undefined || v === null ? '' : String(v);
}

const opts = (
	items: Entity[],
	label: (e: Entity) => string = (e) => String(e.name),
): INodePropertyOptions[] => items.map((e) => ({ name: label(e), value: Number(e.id) }));

export async function searchProjects(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const client = await createClient(this);
	const projects = await client.list('project', undefined, { is_completed: 0 });
	const f = (filter ?? '').toLowerCase();
	return {
		results: projects
			.filter((p) => !f || String(p.name).toLowerCase().includes(f) || String(p.id) === f)
			.map((p) => ({
				name: String(p.name),
				value: String(p.id),
				url: typeof p.url === 'string' ? p.url : undefined,
			})),
	};
}

export const loadOptions = {
	async getSuites(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		const id = projectId(this);
		if (!id) return [];
		return opts(await (await createClient(this)).list('suite', id));
	},
	async getSections(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		const id = projectId(this);
		if (!id) return [];
		const suite = this.getCurrentNodeParameter('suiteId') as number | string | undefined;
		const sections = await (
			await createClient(this)
		).list('section', id, { suite_id: suite || undefined });
		const byId = new Map(sections.map((s) => [s.id, s]));
		const path = (s: Entity): string => {
			const parent = s.parent_id ? byId.get(s.parent_id as number) : undefined;
			return (parent ? path(parent) + ' / ' : '') + String(s.name);
		};
		return opts(sections, path).sort((a, b) => a.name.localeCompare(b.name));
	},
	async getStatuses(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		return opts(await (await createClient(this)).statuses(), (s) => String(s.label ?? s.name));
	},
	async getPriorities(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		return opts(await (await createClient(this)).priorities());
	},
	async getCaseTypes(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		return opts(await (await createClient(this)).caseTypes());
	},
	async getTemplates(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		const id = projectId(this);
		if (!id) return [];
		return opts(await (await createClient(this)).templates(id));
	},
	async getUsers(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		const id = projectId(this);
		return opts(
			await (await createClient(this)).users(id || undefined),
			(u) => String(u.name) + ' (' + String(u.email) + ')',
		);
	},
	async getMilestones(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		const id = projectId(this);
		if (!id) return [];
		return opts(await (await createClient(this)).list('milestone', id, { is_completed: 0 }));
	},
};
