export type HttpMethod = 'GET' | 'POST';

export interface TransportRequest {
	method: HttpMethod;
	/** API v2 endpoint with path ids, e.g. "get_cases/1" */
	endpoint: string;
	/** Query filters appended as &key=value (TestRail puts the endpoint itself in the query string) */
	params?: Record<string, string | number | boolean | undefined | null>;
	body?: unknown;
}

export interface TransportResponse {
	statusCode: number;
	headers: Record<string, string | string[] | undefined>;
	body: unknown;
}

/** Injected HTTP layer: n8n's authenticated helper in the node, a fake in tests. Must not throw on HTTP errors. */
export type Transport = (req: TransportRequest) => Promise<TransportResponse>;

export type Entity = Record<string, unknown> & { id?: number };
