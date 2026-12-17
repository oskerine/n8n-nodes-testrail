import type { TransportRequest } from './types';

/** Normalise the instance address: add https://, drop trailing slashes and any /index.php part. */
export function normaliseBaseUrl(url: string): string {
	let u = (url || '').trim();
	if (!u) throw new Error('The TestRail URL is empty');
	if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
	u = u.replace(/\/index\.php.*$/i, '').replace(/\/+$/, '');
	return u;
}

/** Full request URL: <base>/index.php?/api/v2/<endpoint>&k=v (TestRail's query-string routing). */
export function buildUrl(
	baseUrl: string,
	req: Pick<TransportRequest, 'endpoint' | 'params'>,
): string {
	let url = normaliseBaseUrl(baseUrl) + '/index.php?/api/v2/' + req.endpoint.replace(/^\/+/, '');
	for (const [k, v] of Object.entries(req.params ?? {})) {
		if (v === undefined || v === null || v === '') continue;
		url +=
			'&' +
			encodeURIComponent(k) +
			'=' +
			encodeURIComponent(typeof v === 'boolean' ? (v ? '1' : '0') : String(v));
	}
	return url;
}
