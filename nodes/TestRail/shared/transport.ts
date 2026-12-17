import { sleep } from 'n8n-workflow';
import type { IExecuteFunctions, ILoadOptionsFunctions } from 'n8n-workflow';
import { TestRailClient } from '../../../core/client';
import type { Transport } from '../../../core/types';
import { buildUrl } from '../../../core/url';

export async function createClient(
	ctx: IExecuteFunctions | ILoadOptionsFunctions,
): Promise<TestRailClient> {
	const credentials = await ctx.getCredentials<{ url: string }>('testRailApi');
	const transport: Transport = async (req) => {
		const res = await ctx.helpers.httpRequestWithAuthentication.call(ctx, 'testRailApi', {
			method: req.method,
			url: buildUrl(credentials.url, req),
			body: req.method === 'POST' ? (req.body ?? {}) : undefined,
			headers: { 'Content-Type': 'application/json' },
			json: true,
			returnFullResponse: true,
			ignoreHttpStatusErrors: true,
		});
		return { statusCode: res.statusCode, headers: res.headers ?? {}, body: res.body };
	};
	return new TestRailClient(transport, { sleep });
}
