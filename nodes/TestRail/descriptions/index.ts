import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

type Show = Record<string, string[] | boolean[]>;
const on = (resource: string[], operation?: string[], extra: Show = {}) => ({
	show: { resource, ...(operation ? { operation } : {}), ...extra },
});

// ---------------- reusable parameters ----------------

export function projectLocator(resource: string, operation: string[]): INodeProperties {
	return {
		displayName: 'Project',
		name: 'projectId',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		required: true,
		displayOptions: on([resource], operation),
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: { searchListMethod: 'searchProjects', searchable: true },
			},
			{
				displayName: 'ID',
				name: 'id',
				type: 'string',
				placeholder: 'e.g. 1',
				validation: [
					{
						type: 'regex',
						properties: { regex: '^[0-9]+$', errorMessage: 'Not a valid project ID' },
					},
				],
			},
		],
	};
}

const idParam = (
	resource: string,
	label: string,
	operation: string[],
	name = 'id',
): INodeProperties => ({
	displayName: label + ' ID',
	name,
	type: 'string',
	required: true,
	default: '',
	placeholder: label === 'Case' ? 'e.g. C42 or 42' : 'e.g. 42',
	displayOptions: on([resource], operation),
});

const returnAll = (resource: string, operation: string[]): INodeProperties[] => [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: on([resource], operation),
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: on([resource], operation, { returnAll: [false] }),
	},
];

const simplifyParam = (resource: string, operation: string[]): INodeProperties => ({
	displayName: 'Simplify',
	name: 'simplify',
	type: 'boolean',
	default: true,
	description: 'Whether to return a simplified version of the response instead of the raw data',
	displayOptions: on([resource], operation),
});

const suitePicker = (resource: string, operation: string[]): INodeProperties => ({
	displayName: 'Suite Name or ID',
	name: 'suiteId',
	type: 'options',
	typeOptions: { loadOptionsMethod: 'getSuites', loadOptionsDependsOn: ['projectId.value'] },
	required: true,
	default: '',
	description:
		'Suite that holds the section. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
	displayOptions: on([resource], operation),
});

const nameParam = (
	resource: string,
	operation: string[],
	placeholder: string,
): INodeProperties => ({
	displayName: 'Name',
	name: 'name',
	type: 'string',
	required: true,
	default: '',
	placeholder,
	displayOptions: on([resource], operation),
});

// ---------------- collection options ----------------

const description: INodeProperties = {
	displayName: 'Description',
	name: 'description',
	type: 'string',
	typeOptions: { rows: 3 },
	default: '',
};
const refs: INodeProperties = {
	displayName: 'References',
	name: 'refs',
	type: 'string',
	default: '',
	placeholder: 'e.g. JIRA-12, JIRA-15',
	description: 'Comma-separated list of references or requirements',
};
const milestone: INodeProperties = {
	displayName: 'Milestone Name or ID',
	name: 'milestone_id',
	type: 'options',
	typeOptions: { loadOptionsMethod: 'getMilestones', loadOptionsDependsOn: ['projectId.value'] },
	default: '',
	description:
		'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
};
const assignee: INodeProperties = {
	displayName: 'Assigned To Name or ID',
	name: 'assignedto_id',
	type: 'options',
	typeOptions: { loadOptionsMethod: 'getUsers', loadOptionsDependsOn: ['projectId.value'] },
	default: '',
	description:
		'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
};
const customFields: INodeProperties = {
	displayName: 'Custom Fields (JSON)',
	name: 'customFieldsJson',
	type: 'json',
	default: '{}',
	description:
		'Custom fields by system name, e.g. {"custom_automation_type": 1, "custom_preconds": "Logged in"}',
};
const caseIds: INodeProperties = {
	displayName: 'Case IDs',
	name: 'case_ids',
	type: 'string',
	default: '',
	placeholder: 'e.g. 1, 2, C3',
	description: 'Comma-separated case IDs to include when Include All Cases is off',
};
const includeAll: INodeProperties = {
	displayName: 'Include All Cases',
	name: 'include_all',
	type: 'boolean',
	default: true,
	description:
		'Whether to include all cases of the suite. Turn off and set Case IDs to pick cases.',
};
const caseFields: INodeProperties[] = [
	{
		displayName: 'Estimate',
		name: 'estimate',
		type: 'string',
		default: '',
		placeholder: 'e.g. 30s or 1m 45s',
	},
	milestone,
	{
		displayName: 'Priority Name or ID',
		name: 'priority_id',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getPriorities' },
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
	},
	refs,
	{
		displayName: 'Template Name or ID',
		name: 'template_id',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getTemplates', loadOptionsDependsOn: ['projectId.value'] },
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
	},
	{
		displayName: 'Type Name or ID',
		name: 'type_id',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getCaseTypes' },
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
	},
	customFields,
];
const resultFields: INodeProperties[] = [
	assignee,
	{
		displayName: 'Comment',
		name: 'comment',
		type: 'string',
		typeOptions: { rows: 3 },
		default: '',
		description: 'Comment or description of the result (Markdown is supported)',
	},
	{
		displayName: 'Defects',
		name: 'defects',
		type: 'string',
		default: '',
		placeholder: 'e.g. BUG-101, BUG-102',
	},
	{
		displayName: 'Elapsed',
		name: 'elapsed',
		type: 'string',
		default: '',
		placeholder: 'e.g. 1m 30s',
		description: 'Time spent testing',
	},
	{
		displayName: 'Version',
		name: 'version',
		type: 'string',
		default: '',
		placeholder: 'e.g. 2.4.1',
		description: 'Build or version tested',
	},
	customFields,
];
const dateFilter = (name: string, displayName: string): INodeProperties => ({
	displayName,
	name,
	type: 'dateTime',
	default: '',
});
const completed: INodeProperties = {
	displayName: 'Is Completed',
	name: 'is_completed',
	type: 'boolean',
	default: false,
};

const collection = (
	name: string,
	displayName: string,
	resource: string,
	operation: string[],
	options: INodeProperties[],
	placeholder = 'Add Field',
): INodeProperties => ({
	displayName,
	name,
	type: 'collection',
	placeholder,
	default: {},
	displayOptions: on([resource], operation),
	options: [...options].sort((a, b) => a.displayName.localeCompare(b.displayName)),
});

// ---------------- operations ----------------

const ops = (resource: string, options: INodePropertyOptions[], def: string): INodeProperties => ({
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: [resource] } },
	options,
	default: def,
});

const crud = (
	singular: string,
	plural: string,
	extra: INodePropertyOptions[] = [],
): INodePropertyOptions[] =>
	[
		{
			name: 'Create',
			value: 'create',
			action: 'Create a ' + singular,
			description: 'Create a new ' + singular,
		},
		{
			name: 'Delete',
			value: 'delete',
			action: 'Delete a ' + singular,
			description: 'Delete a ' + singular,
		},
		{ name: 'Get', value: 'get', action: 'Get a ' + singular, description: 'Get a ' + singular },
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many ' + plural,
			description: 'List many ' + plural,
		},
		{
			name: 'Update',
			value: 'update',
			action: 'Update a ' + singular,
			description: 'Update a ' + singular,
		},
		...extra,
	].sort((a, b) => a.name.localeCompare(b.name));

export const resourceParam: INodeProperties = {
	displayName: 'Resource',
	name: 'resource',
	type: 'options',
	noDataExpression: true,
	options: [
		{ name: 'Case', value: 'case', description: 'Test cases' },
		{ name: 'Milestone', value: 'milestone', description: 'Project milestones' },
		{ name: 'Plan', value: 'plan', description: 'Test plans (groups of runs)' },
		{ name: 'Project', value: 'project', description: 'Projects' },
		{ name: 'Result', value: 'result', description: 'Test results' },
		{ name: 'Run', value: 'run', description: 'Test runs' },
		{ name: 'Section', value: 'section', description: 'Sections (folders) of test cases' },
		{ name: 'Suite', value: 'suite', description: 'Test suites' },
		{
			name: 'Test',
			value: 'test',
			description: 'Tests: a case inside a run, with its latest status',
		},
	],
	default: 'result',
};

export const properties: INodeProperties[] = [
	resourceParam,
	ops('project', crud('project', 'projects'), 'getAll'),
	ops('suite', crud('suite', 'suites'), 'getAll'),
	ops('section', crud('section', 'sections'), 'getAll'),
	ops('case', crud('case', 'cases'), 'getAll'),
	ops(
		'run',
		crud('run', 'runs', [
			{
				name: 'Close',
				value: 'close',
				action: 'Close a run',
				description: 'Close a run and archive its tests and results',
			},
		]),
		'create',
	),
	ops(
		'test',
		[
			{ name: 'Get', value: 'get', action: 'Get a test', description: 'Get a test' },
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many tests',
				description: 'List many tests of a run',
			},
		],
		'getAll',
	),
	ops(
		'plan',
		crud('plan', 'plans', [
			{
				name: 'Add Entry',
				value: 'addEntry',
				action: 'Add an entry to a plan',
				description: 'Add one or more runs for a suite to a plan',
			},
			{
				name: 'Close',
				value: 'close',
				action: 'Close a plan',
				description: 'Close a plan and its runs',
			},
		]),
		'getAll',
	),
	ops('milestone', crud('milestone', 'milestones'), 'getAll'),
	ops(
		'result',
		[
			{
				name: 'Add',
				value: 'add',
				action: 'Add a result to a test',
				description: 'Add a result to a test (by test ID)',
			},
			{
				name: 'Add for Case',
				value: 'addForCase',
				action: 'Add a result for a case in a run',
				description: 'Add a result for a case in a run, one request per item',
			},
			{
				name: 'Add Many for Cases',
				value: 'addManyForCases',
				action: 'Add results for many cases in one request',
				description:
					'Send all input items as results in one bulk request per run, the best choice for CI reports',
			},
			{
				name: 'Get Many for Case',
				value: 'getForCase',
				action: 'Get many results for a case in a run',
				description: 'List results for a case in a run',
			},
			{
				name: 'Get Many for Run',
				value: 'getForRun',
				action: 'Get many results for a run',
				description: 'List results of a run',
			},
			{
				name: 'Get Many for Test',
				value: 'get',
				action: 'Get many results for a test',
				description: 'List results of a test',
			},
		],
		'addManyForCases',
	),

	// ----- project -----
	idParam('project', 'Project', ['delete', 'get', 'update']),
	nameParam('project', ['create'], 'e.g. Mobile App'),
	collection(
		'additionalFields',
		'Additional Fields',
		'project',
		['create'],
		[
			{
				displayName: 'Announcement',
				name: 'announcement',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
			},
			{
				displayName: 'Show Announcement',
				name: 'show_announcement',
				type: 'boolean',
				default: false,
			},
			{
				displayName: 'Suite Mode',
				name: 'suite_mode',
				type: 'options',
				options: [
					{ name: 'Single Suite', value: 1 },
					{ name: 'Single Suite With Baselines', value: 2 },
					{ name: 'Multiple Suites', value: 3 },
				],
				default: 1,
			},
		],
	),
	collection(
		'updateFields',
		'Update Fields',
		'project',
		['update'],
		[
			{
				displayName: 'Announcement',
				name: 'announcement',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
			},
			completed,
			{ displayName: 'Name', name: 'name', type: 'string', default: '' },
			{
				displayName: 'Show Announcement',
				name: 'show_announcement',
				type: 'boolean',
				default: false,
			},
		],
	),
	...returnAll('project', ['getAll']),
	collection('filters', 'Filters', 'project', ['getAll'], [completed], 'Add Filter'),

	// ----- suite -----
	projectLocator('suite', ['create', 'getAll']),
	idParam('suite', 'Suite', ['delete', 'get', 'update']),
	nameParam('suite', ['create'], 'e.g. Regression'),
	collection('additionalFields', 'Additional Fields', 'suite', ['create'], [description]),
	collection(
		'updateFields',
		'Update Fields',
		'suite',
		['update'],
		[description, { displayName: 'Name', name: 'name', type: 'string', default: '' }],
	),
	...returnAll('suite', ['getAll']),

	// ----- section -----
	projectLocator('section', ['create', 'getAll']),
	idParam('section', 'Section', ['delete', 'get', 'update']),
	nameParam('section', ['create'], 'e.g. Checkout'),
	collection(
		'additionalFields',
		'Additional Fields',
		'section',
		['create'],
		[
			description,
			{
				displayName: 'Parent Section ID',
				name: 'parent_id',
				type: 'number',
				default: 0,
				description: 'ID of the parent section to nest this section under',
			},
			{
				displayName: 'Suite ID',
				name: 'suite_id',
				type: 'number',
				default: 0,
				description: 'Required for projects with multiple suites',
			},
		],
	),
	collection(
		'updateFields',
		'Update Fields',
		'section',
		['update'],
		[description, { displayName: 'Name', name: 'name', type: 'string', default: '' }],
	),
	...returnAll('section', ['getAll']),
	collection(
		'filters',
		'Filters',
		'section',
		['getAll'],
		[
			{
				displayName: 'Suite ID',
				name: 'suite_id',
				type: 'number',
				default: 0,
				description: 'Required for projects with multiple suites',
			},
		],
		'Add Filter',
	),

	// ----- case -----
	projectLocator('case', ['create', 'getAll']),
	suitePicker('case', ['create']),
	{
		displayName: 'Section Name or ID',
		name: 'sectionId',
		type: 'options',
		typeOptions: {
			loadOptionsMethod: 'getSections',
			loadOptionsDependsOn: ['projectId.value', 'suiteId'],
		},
		required: true,
		default: '',
		description:
			'Section to add the case to. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
		displayOptions: on(['case'], ['create']),
	},
	idParam('case', 'Case', ['delete', 'get', 'update']),
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. User can reset the password',
		displayOptions: on(['case'], ['create']),
	},
	collection('additionalFields', 'Additional Fields', 'case', ['create'], caseFields),
	collection(
		'updateFields',
		'Update Fields',
		'case',
		['update'],
		[
			...caseFields,
			{
				displayName: 'Section ID',
				name: 'section_id',
				type: 'number',
				default: 0,
				description: 'Move the case to this section',
			},
			{ displayName: 'Title', name: 'title', type: 'string', default: '' },
		],
	),
	...returnAll('case', ['getAll']),
	collection(
		'filters',
		'Filters',
		'case',
		['getAll'],
		[
			dateFilter('created_after', 'Created After'),
			dateFilter('created_before', 'Created Before'),
			{
				displayName: 'Priority IDs',
				name: 'priority_id',
				type: 'string',
				default: '',
				placeholder: 'e.g. 3,4',
			},
			{
				displayName: 'References',
				name: 'refs',
				type: 'string',
				default: '',
				placeholder: 'e.g. JIRA-12',
			},
			{ displayName: 'Section ID', name: 'section_id', type: 'number', default: 0 },
			{
				displayName: 'Suite ID',
				name: 'suite_id',
				type: 'number',
				default: 0,
				description: 'Required for projects with multiple suites',
			},
			{ displayName: 'Title Contains', name: 'filter', type: 'string', default: '' },
			{
				displayName: 'Type IDs',
				name: 'type_id',
				type: 'string',
				default: '',
				placeholder: 'e.g. 1,6',
			},
			dateFilter('updated_after', 'Updated After'),
		],
		'Add Filter',
	),
	simplifyParam('case', ['get', 'getAll']),

	// ----- run -----
	projectLocator('run', ['create', 'getAll']),
	idParam('run', 'Run', ['close', 'delete', 'get', 'update']),
	nameParam('run', ['create'], 'e.g. Nightly regression'),
	collection(
		'additionalFields',
		'Additional Fields',
		'run',
		['create'],
		[
			assignee,
			caseIds,
			description,
			includeAll,
			milestone,
			refs,
			{
				displayName: 'Suite ID',
				name: 'suite_id',
				type: 'number',
				default: 0,
				description: 'Required for projects with multiple suites',
			},
		],
	),
	collection(
		'updateFields',
		'Update Fields',
		'run',
		['update'],
		[
			caseIds,
			description,
			includeAll,
			milestone,
			{ displayName: 'Name', name: 'name', type: 'string', default: '' },
			refs,
		],
	),
	...returnAll('run', ['getAll']),
	collection(
		'filters',
		'Filters',
		'run',
		['getAll'],
		[
			dateFilter('created_after', 'Created After'),
			completed,
			{
				displayName: 'Milestone IDs',
				name: 'milestone_id',
				type: 'string',
				default: '',
				placeholder: 'e.g. 1,2',
			},
			{
				displayName: 'Suite IDs',
				name: 'suite_id',
				type: 'string',
				default: '',
				placeholder: 'e.g. 1,2',
			},
		],
		'Add Filter',
	),
	simplifyParam('run', ['get', 'getAll', 'create', 'update', 'close']),

	// ----- test -----
	idParam('test', 'Test', ['get']),
	idParam('test', 'Run', ['getAll'], 'runId'),
	...returnAll('test', ['getAll']),
	collection(
		'filters',
		'Filters',
		'test',
		['getAll'],
		[
			{
				displayName: 'Status IDs',
				name: 'status_id',
				type: 'string',
				default: '',
				placeholder: 'e.g. 4,5',
				description:
					'Comma-separated status IDs (1 Passed, 2 Blocked, 3 Untested, 4 Retest, 5 Failed by default)',
			},
		],
		'Add Filter',
	),
	simplifyParam('test', ['get', 'getAll']),

	// ----- plan -----
	projectLocator('plan', ['create', 'getAll']),
	idParam('plan', 'Plan', ['addEntry', 'close', 'delete', 'get', 'update']),
	nameParam('plan', ['create'], 'e.g. Release 2.4'),
	collection(
		'additionalFields',
		'Additional Fields',
		'plan',
		['create'],
		[
			description,
			{
				displayName: 'Entries (JSON)',
				name: 'entries',
				type: 'json',
				default: '[]',
				description:
					'Plan entries as in the TestRail API, e.g. [{"suite_id": 1, "include_all": true}]',
			},
			{ displayName: 'Milestone ID', name: 'milestone_id', type: 'number', default: 0 },
			refs,
		],
	),
	collection(
		'updateFields',
		'Update Fields',
		'plan',
		['update'],
		[
			description,
			{ displayName: 'Milestone ID', name: 'milestone_id', type: 'number', default: 0 },
			{ displayName: 'Name', name: 'name', type: 'string', default: '' },
		],
	),
	{
		displayName: 'Suite ID',
		name: 'suiteIdNumber',
		type: 'number',
		required: true,
		default: 0,
		description: 'Suite to create the run(s) from',
		displayOptions: on(['plan'], ['addEntry']),
	},
	collection(
		'additionalFields',
		'Additional Fields',
		'plan',
		['addEntry'],
		[
			{ displayName: 'Assigned To ID', name: 'assignedto_id', type: 'number', default: 0 },
			caseIds,
			description,
			includeAll,
			{ displayName: 'Name', name: 'name', type: 'string', default: '' },
			refs,
		],
	),
	...returnAll('plan', ['getAll']),
	collection(
		'filters',
		'Filters',
		'plan',
		['getAll'],
		[
			dateFilter('created_after', 'Created After'),
			completed,
			{
				displayName: 'Milestone IDs',
				name: 'milestone_id',
				type: 'string',
				default: '',
				placeholder: 'e.g. 1,2',
			},
		],
		'Add Filter',
	),
	simplifyParam('plan', ['get', 'getAll', 'create', 'update', 'close', 'addEntry']),

	// ----- milestone -----
	projectLocator('milestone', ['create', 'getAll']),
	idParam('milestone', 'Milestone', ['delete', 'get', 'update']),
	nameParam('milestone', ['create'], 'e.g. Release 2.4'),
	collection(
		'additionalFields',
		'Additional Fields',
		'milestone',
		['create'],
		[
			description,
			dateFilter('due_on', 'Due On'),
			{ displayName: 'Parent Milestone ID', name: 'parent_id', type: 'number', default: 0 },
			refs,
			dateFilter('start_on', 'Start On'),
		],
	),
	collection(
		'updateFields',
		'Update Fields',
		'milestone',
		['update'],
		[
			description,
			dateFilter('due_on', 'Due On'),
			completed,
			{ displayName: 'Is Started', name: 'is_started', type: 'boolean', default: false },
			{ displayName: 'Name', name: 'name', type: 'string', default: '' },
			dateFilter('start_on', 'Start On'),
		],
	),
	...returnAll('milestone', ['getAll']),
	collection(
		'filters',
		'Filters',
		'milestone',
		['getAll'],
		[completed, { displayName: 'Is Started', name: 'is_started', type: 'boolean', default: false }],
		'Add Filter',
	),

	// ----- result -----
	idParam('result', 'Test', ['add', 'get'], 'testId'),
	idParam('result', 'Run', ['addForCase', 'addManyForCases', 'getForCase', 'getForRun'], 'runId'),
	idParam('result', 'Case', ['addForCase', 'addManyForCases', 'getForCase'], 'caseId'),
	{
		displayName: 'Status Name or ID',
		name: 'statusId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getStatuses' },
		required: true,
		default: '',
		description:
			'Result status. With an expression you can also use a status name such as "passed" or "failed". Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
		displayOptions: on(['result'], ['add', 'addForCase', 'addManyForCases']),
	},
	collection(
		'additionalFields',
		'Additional Fields',
		'result',
		['add', 'addForCase', 'addManyForCases'],
		resultFields,
	),
	...returnAll('result', ['get', 'getForCase', 'getForRun']),
	collection(
		'filters',
		'Filters',
		'result',
		['get', 'getForCase', 'getForRun'],
		[
			{
				displayName: 'Status IDs',
				name: 'status_id',
				type: 'string',
				default: '',
				placeholder: 'e.g. 4,5',
			},
			dateFilter('created_after', 'Created After'),
			{ displayName: 'Defects Contain', name: 'defects_filter', type: 'string', default: '' },
		],
		'Add Filter',
	),
];
