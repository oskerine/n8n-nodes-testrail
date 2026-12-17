import { Registry } from './registry';

export type Parent = 'project' | 'section' | 'run' | 'plan' | null;

/**
 * Declarative description of a TestRail entity. Endpoints follow TestRail's naming convention:
 * get_<singular>/<id>, get_<plural>/<listParent id>, add_<singular>/<addParent id>,
 * update_<singular>/<id>, delete_<singular>/<id>, close_<singular>/<id>.
 * To support a new entity, register one spec here (see CONTRIBUTING.md).
 */
export interface ResourceSpec {
	id: string;
	name: string;
	description: string;
	singular: string;
	plural: string;
	listParent: Parent;
	addParent: Parent;
	/** Whether get_<plural> is paginated (TestRail 6.7+ wraps it as { offset, limit, size, _links, <plural>: [] }) */
	paginated: boolean;
	operations: Array<'create' | 'get' | 'getAll' | 'update' | 'delete' | 'close'>;
	/** Fields for the Simplify output (at most 10) */
	simplifyFields?: string[];
}

export const resourceRegistry = new Registry<ResourceSpec>('resource').registerAll([
	{
		id: 'project',
		name: 'Project',
		description: 'Projects',
		singular: 'project',
		plural: 'projects',
		listParent: null,
		addParent: null,
		paginated: true,
		operations: ['create', 'get', 'getAll', 'update', 'delete'],
	},
	{
		id: 'suite',
		name: 'Suite',
		description: 'Test suites of a project',
		singular: 'suite',
		plural: 'suites',
		listParent: 'project',
		addParent: 'project',
		paginated: false,
		operations: ['create', 'get', 'getAll', 'update', 'delete'],
	},
	{
		id: 'section',
		name: 'Section',
		description: 'Sections (folders) of test cases',
		singular: 'section',
		plural: 'sections',
		listParent: 'project',
		addParent: 'project',
		paginated: true,
		operations: ['create', 'get', 'getAll', 'update', 'delete'],
	},
	{
		id: 'case',
		name: 'Case',
		description: 'Test cases',
		singular: 'case',
		plural: 'cases',
		listParent: 'project',
		addParent: 'section',
		paginated: true,
		operations: ['create', 'get', 'getAll', 'update', 'delete'],
		simplifyFields: [
			'id',
			'title',
			'section_id',
			'suite_id',
			'template_id',
			'type_id',
			'priority_id',
			'refs',
			'estimate',
			'updated_on',
		],
	},
	{
		id: 'run',
		name: 'Run',
		description: 'Test runs',
		singular: 'run',
		plural: 'runs',
		listParent: 'project',
		addParent: 'project',
		paginated: true,
		operations: ['create', 'get', 'getAll', 'update', 'close', 'delete'],
		simplifyFields: [
			'id',
			'name',
			'suite_id',
			'is_completed',
			'passed_count',
			'failed_count',
			'blocked_count',
			'retest_count',
			'untested_count',
			'url',
		],
	},
	{
		id: 'test',
		name: 'Test',
		description: 'Tests (a case inside a run)',
		singular: 'test',
		plural: 'tests',
		listParent: 'run',
		addParent: null,
		paginated: true,
		operations: ['get', 'getAll'],
		simplifyFields: [
			'id',
			'case_id',
			'run_id',
			'title',
			'status_id',
			'assignedto_id',
			'priority_id',
			'type_id',
			'refs',
			'estimate',
		],
	},
	{
		id: 'plan',
		name: 'Plan',
		description: 'Test plans (groups of runs)',
		singular: 'plan',
		plural: 'plans',
		listParent: 'project',
		addParent: 'project',
		paginated: true,
		operations: ['create', 'get', 'getAll', 'update', 'close', 'delete'],
		simplifyFields: [
			'id',
			'name',
			'milestone_id',
			'is_completed',
			'passed_count',
			'failed_count',
			'blocked_count',
			'untested_count',
			'created_on',
			'url',
		],
	},
	{
		id: 'milestone',
		name: 'Milestone',
		description: 'Milestones of a project',
		singular: 'milestone',
		plural: 'milestones',
		listParent: 'project',
		addParent: 'project',
		paginated: true,
		operations: ['create', 'get', 'getAll', 'update', 'delete'],
	},
]);

export function endpoint(
	spec: ResourceSpec,
	op: 'get' | 'list' | 'add' | 'update' | 'delete' | 'close',
	id?: number | string,
): string {
	const name =
		op === 'list' ? 'get_' + spec.plural : (op === 'get' ? 'get_' : op + '_') + spec.singular;
	const needsId =
		op === 'list' ? spec.listParent !== null : op === 'add' ? spec.addParent !== null : true;
	if (!needsId) return name;
	if (id === undefined || id === null || String(id).trim() === '') {
		throw new Error(
			spec.name +
				': missing ' +
				(op === 'list'
					? String(spec.listParent)
					: op === 'add'
						? String(spec.addParent)
						: spec.singular) +
				' ID',
		);
	}
	return name + '/' + encodeURIComponent(String(id).trim());
}

export function simplify(
	spec: ResourceSpec,
	entity: Record<string, unknown>,
): Record<string, unknown> {
	if (!spec.simplifyFields) return entity;
	const out: Record<string, unknown> = {};
	for (const k of spec.simplifyFields) if (k in entity) out[k] = entity[k];
	return out;
}
