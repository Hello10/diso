/**
 * Values that remember what read them. A signal holds a value; an effect, a
 * computed value or a template that reads it is run again when it changes.
 */

/** Code that reruns: an effect, a computed value, or the root of an element. */
export interface Scope {
	/** Whether reading a signal inside it subscribes it to that signal. */
	tracks: boolean;
	/** The reader sets of the signals it read on its last run. */
	reads: Set<Set<Scope>>;
	/** Scopes created while it ran. They stop when it reruns or stops. */
	inner: Scope[];
	cleanups: Array<() => void>;
	stopped: boolean;
	run: () => void;
	stop: () => void;
}

/** A value that remembers the effects that read it and reruns them when it changes. */
export interface Signal<T> {
	value: T;
}

/** A value worked out from signals. */
export interface Computed<T> {
	readonly value: T;
}

/** The scope whose code is running now. */
let running: Scope | null = null;

/** Scopes waiting to rerun. Several changes in a row rerun each one once, in a microtask. */
const pending = new Set<Scope>();
let flushing = false;

/** How many reruns one flush may make before it is taken to be a loop. */
const LIMIT = 10_000;

function schedule(scope: Scope): void {
	if (pending.size === 0 && !flushing) queueMicrotask(flush);
	pending.add(scope);
}

function flush(): void {
	flushing = true;
	let runs = 0;
	let failed = false;
	let failure: unknown;
	try {
		// A scope scheduled while this runs joins the same pass.
		for (const scope of pending) {
			pending.delete(scope);
			runs += 1;
			if (runs > LIMIT) {
				pending.clear();
				throw new Error("hype: effects keep changing the signals they read");
			}
			try {
				scope.run();
			} catch (error) {
				// One failing effect does not stop the others; the first failure is reported.
				if (!failed) {
					failed = true;
					failure = error;
				}
			}
		}
	} finally {
		flushing = false;
	}
	if (failed) throw failure;
}

/** Make a signal that starts as `initial`. Read and set it through `.value`. */
export function signal<T>(initial: T): Signal<T> {
	let value = initial;
	const readers = new Set<Scope>();
	return {
		get value() {
			if (running?.tracks) {
				readers.add(running);
				running.reads.add(readers);
			}
			return value;
		},
		set value(next) {
			if (Object.is(next, value)) return;
			value = next;
			for (const reader of readers) schedule(reader);
		},
	};
}

/**
 * Make a scope and run it once. It belongs to `owner`, which stops it when the
 * owner reruns or stops; with no owner it runs until `stop` is called.
 */
export function createScope(
	fn: () => void,
	tracks: boolean,
	owner: Scope | null = running,
): Scope {
	const clear = (): void => {
		for (const readers of scope.reads) readers.delete(scope);
		scope.reads.clear();
		for (const inner of scope.inner.splice(0)) inner.stop();
		for (const cleanup of scope.cleanups.splice(0)) cleanup();
	};
	const scope: Scope = {
		tracks,
		reads: new Set(),
		inner: [],
		cleanups: [],
		stopped: false,
		run() {
			if (scope.stopped) return;
			clear();
			const outer = running;
			running = scope;
			try {
				fn();
			} finally {
				running = outer;
			}
		},
		stop() {
			if (scope.stopped) return;
			scope.stopped = true;
			pending.delete(scope);
			clear();
		},
	};
	owner?.inner.push(scope);
	scope.run();
	return scope;
}

/**
 * Run `fn` now, and again after any signal it read changes. Returns a function
 * that stops it. An effect made inside another effect or an element stops with it.
 */
export function effect(fn: () => void): () => void {
	return createScope(fn, true).stop;
}

/**
 * A value worked out from other signals. Its readers rerun only when the result
 * changes, and a reader never sees a result older than the signals it came from.
 */
export function computed<T>(fn: () => T): Computed<T> {
	const result = signal<T>(undefined as T);
	const scope = createScope(() => {
		result.value = fn();
	}, true);
	return {
		get value() {
			// A signal it read has changed and it has not rerun yet: work it out now.
			if (pending.delete(scope)) scope.run();
			return result.value;
		},
	};
}

/** Run `fn` when the surrounding effect reruns or stops, or its element leaves the page. */
export function onCleanup(fn: () => void): void {
	running?.cleanups.push(fn);
}
