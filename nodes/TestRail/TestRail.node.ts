import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { TestRailApiError } from '../../core/errors';
import { toId } from '../../core/fields';
import { findHandler, resetCaches, resultBody } from './actions';
import { properties } from './descriptions';
import { loadOptions, searchProjects } from './methods';
import { createClient } from './shared/transport';

export class TestRail implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'TestRail',
		name: 'testRail',
		icon: { light: 'file:../../icons/testrail.svg', dark: 'file:../../icons/testrail.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description:
			'Manage TestRail projects, suites, cases, runs, plans and milestones, and report test results',
		defaults: {
			name: 'TestRail',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'testRailApi', required: true }],
		properties,
	};

	methods = {
		listSearch: { searchProjects },
		loadOptions,
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const out: INodeExecutionData[] = [];
		const client = await createClient(this);
		resetCaches();
		const resource = this.getNodeParameter('resource', 0) as string;
		const operation = this.getNodeParameter('operation', 0) as string;

		const fail = (error: unknown, itemIndex: number): never => {
			if (error instanceof NodeOperationError || error instanceof NodeApiError) throw error;
			if (error instanceof TestRailApiError) {
				throw new NodeApiError(this.getNode(), (error.body ?? {}) as JsonObject, {
					itemIndex,
					message: error.message,
					httpCode: String(error.statusCode),
				});
			}
			throw new NodeOperationError(this.getNode(), error as Error, { itemIndex });
		};

		// Bulk: all items become add_results_for_cases calls per run (client batches 250 per request)
		if (resource === 'result' && operation === 'addManyForCases') {
			const groups = new Map<number, Array<{ i: number; body: Record<string, unknown> }>>();
			for (let i = 0; i < items.length; i++) {
				try {
					const runId = toId(this.getNodeParameter('runId', i), 'Run ID');
					const body = {
						case_id: toId(this.getNodeParameter('caseId', i), 'Case ID'),
						...(await resultBody(this, i, client)),
					};
					if (!groups.has(runId)) groups.set(runId, []);
					groups.get(runId)!.push({ i, body });
				} catch (error) {
					if (this.continueOnFail()) {
						out.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
						continue;
					}
					fail(error, i);
				}
			}
			for (const [runId, group] of groups) {
				try {
					const results = await client.addResultsForCases(
						runId,
						group.map((g) => g.body),
					);
					results.forEach((r, k) =>
						out.push({
							json: r as IDataObject,
							pairedItem: { item: group[Math.min(k, group.length - 1)].i },
						}),
					);
				} catch (error) {
					if (this.continueOnFail()) {
						for (const g of group)
							out.push({ json: { error: (error as Error).message }, pairedItem: { item: g.i } });
						continue;
					}
					fail(error, group[0].i);
				}
			}
			return [out];
		}

		for (let i = 0; i < items.length; i++) {
			try {
				const res = this.getNodeParameter('resource', i) as string;
				const op = this.getNodeParameter('operation', i) as string;
				const handler = findHandler(client, res, op);
				if (!handler)
					throw new NodeOperationError(
						this.getNode(),
						'Unsupported operation "' + op + '" for resource "' + res + '"',
						{ itemIndex: i },
					);
				const result = await handler(this, i, client, res);
				for (const json of Array.isArray(result) ? result : [result])
					out.push({ json, pairedItem: { item: i } });
			} catch (error) {
				if (this.continueOnFail()) {
					out.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				fail(error, i);
			}
		}
		return [out];
	}
}
