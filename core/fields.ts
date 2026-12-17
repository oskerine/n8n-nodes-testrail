/**
 * Helpers to turn n8n parameter values into TestRail request bodies.
 */

/** Drop empty values; convert comma lists for *_ids fields to number arrays. */
export function cleanBody(fields: Record<string, unknown>): Record<string, unknown> {
	const out: Record<string, unknown> = {};
	for (const [k, v] of Object.entries(fields)) {
		if (v === undefined || v === null || v === '') continue;
		if (k.endsWith('_ids') && typeof v === 'string') {
			out[k] = toIdList(v);
			continue;
		}
		out[k] = v;
	}
	return out;
}

export function toIdList(v: unknown): number[] {
	if (Array.isArray(v)) return v.map(Number).filter((n) => Number.isInteger(n) && n > 0);
	return String(v ?? '')
		.split(/[\s,;]+/)
		.map((s) => s.replace(/^[A-Za-z]+/, ''))
		.filter(Boolean)
		.map(Number)
		.filter((n) => Number.isInteger(n) && n > 0);
}

/** Parse a JSON object given as text (custom fields); empty means {}. */
export function parseJsonObject(value: unknown, label: string): Record<string, unknown> {
	if (value === undefined || value === null || value === '') return {};
	if (typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
	const parsed = safeJsonParse(String(value));
	if (parsed === INVALID)
		throw new Error(label + ' must be a JSON object, e.g. {"custom_automation_type": 1}');
	if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
		throw new Error(label + ' must be a JSON object');
	return parsed as Record<string, unknown>;
}

/** "Case ID" may be written as C123 (TestRail's display form). */
export function toId(value: unknown, label: string): number {
	const n = Number(
		String(value ?? '')
			.trim()
			.replace(/^[A-Za-z]+/, ''),
	);
	if (!Number.isInteger(n) || n <= 0)
		throw new Error(
			label + ' must be a positive number (e.g. 42 or C42), got "' + String(value) + '"',
		);
	return n;
}

/** Map a status name such as "passed" or a number to a status id using get_statuses output. */
export function resolveStatus(
	value: unknown,
	statuses: Array<{ id?: unknown; name?: unknown; label?: unknown }>,
): number {
	const s = String(value ?? '').trim();
	if (/^\d+$/.test(s)) return Number(s);
	const hit = statuses.find(
		(x) =>
			String(x.name).toLowerCase() === s.toLowerCase() ||
			String(x.label).toLowerCase() === s.toLowerCase(),
	);
	if (!hit)
		throw new Error(
			'Unknown status "' +
				s +
				'". Use a status ID or one of: ' +
				statuses.map((x) => String(x.name)).join(', '),
		);
	return Number(hit.id);
}

const INVALID = Symbol('invalid');
function safeJsonParse(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		return INVALID;
	}
}
