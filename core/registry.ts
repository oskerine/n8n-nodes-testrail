/**
 * A tiny, framework-independent registry used for every pluggable extension point
 * (assertion types, diff array strategies, diff comparators, test-data generators).
 */
export interface Registrable {
	id: string;
	name: string;
	description: string;
}

export class Registry<T extends Registrable> {
	private readonly items = new Map<string, T>();

	constructor(private readonly kind: string) {}

	register(item: T): this {
		if (!item.id || !/^[a-zA-Z][a-zA-Z0-9]*$/.test(item.id)) {
			throw new Error(
				'Invalid ' + this.kind + ' id "' + item.id + '": use camelCase letters and digits',
			);
		}
		if (this.items.has(item.id)) {
			throw new Error(this.kind + ' "' + item.id + '" is already registered');
		}
		this.items.set(item.id, item);
		return this;
	}

	registerAll(items: T[]): this {
		for (const item of items) this.register(item);
		return this;
	}

	has(id: string): boolean {
		return this.items.has(id);
	}

	get(id: string): T {
		const item = this.items.get(id);
		if (!item) {
			throw new Error(
				'Unknown ' +
					this.kind +
					' "' +
					id +
					'". Available: ' +
					Array.from(this.items.keys()).join(', '),
			);
		}
		return item;
	}

	list(): T[] {
		return Array.from(this.items.values());
	}

	ids(): string[] {
		return Array.from(this.items.keys());
	}
}
