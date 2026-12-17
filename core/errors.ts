export class TestRailApiError extends Error {
	constructor(
		readonly statusCode: number,
		message: string,
		readonly body?: unknown,
	) {
		super(message);
		this.name = 'TestRailApiError';
	}
}

export function errorMessage(statusCode: number, body: unknown): string {
	const apiMessage =
		body && typeof body === 'object' && 'error' in body
			? String((body as { error: unknown }).error)
			: typeof body === 'string'
				? body.slice(0, 300)
				: '';
	const hint: Record<number, string> = {
		401: 'Check the email and API key, and that the API is enabled under Administration > Site Settings > API',
		403: 'The user has no access to this project or action',
		404: 'Not found: check the ID and the TestRail URL',
		429: 'TestRail rate limit reached',
	};
	return (
		'TestRail API error ' +
		statusCode +
		(apiMessage ? ': ' + apiMessage : '') +
		(hint[statusCode] && !apiMessage ? ' (' + hint[statusCode] + ')' : '')
	);
}
