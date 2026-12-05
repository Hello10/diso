import { describe, expect, it } from "vite-plus/test";

import { computed, effect, onCleanup, signal } from "../src/index";

/** Effects rerun in a microtask; this waits for it. */
const settled = (): Promise<void> => Promise.resolve();

describe("signal and effect", () => {
	it("runs an effect at once, and again after a signal it read changes", async () => {
		const count = signal(1);
		const seen: number[] = [];
		effect(() => seen.push(count.value));
		expect(seen).toEqual([1]);
		count.value = 2;
		expect(seen).toEqual([1]);
		await settled();
		expect(seen).toEqual([1, 2]);
	});

	it("reruns once for several changes in a row", async () => {
		const a = signal(0);
		const b = signal(0);
		let runs = 0;
		effect(() => {
			void a.value;
			void b.value;
			runs += 1;
		});
		a.value = 1;
		a.value = 2;
		b.value = 3;
		await settled();
		expect(runs).toBe(2);
	});

	it("does not rerun when a signal is set to the value it has", async () => {
		const count = signal(Number.NaN);
		let runs = 0;
		effect(() => {
			void count.value;
			runs += 1;
		});
		count.value = Number.NaN;
		await settled();
		expect(runs).toBe(1);
	});

	it("follows only the signals read on the last run", async () => {
		const which = signal(true);
		const a = signal("a");
		const b = signal("b");
		const seen: string[] = [];
		effect(() => seen.push(which.value ? a.value : b.value));
		which.value = false;
		await settled();
		a.value = "a2";
		await settled();
		expect(seen).toEqual(["a", "b"]);
	});

	it("stops", async () => {
		const count = signal(0);
		let runs = 0;
		const stop = effect(() => {
			void count.value;
			runs += 1;
		});
		stop();
		count.value = 1;
		await settled();
		expect(runs).toBe(1);
	});

	it("stops an effect that was waiting to rerun", async () => {
		const count = signal(0);
		let runs = 0;
		const stop = effect(() => {
			void count.value;
			runs += 1;
		});
		count.value = 1;
		stop();
		await settled();
		expect(runs).toBe(1);
	});

	it("stops inner effects and runs cleanups when the outer one reruns", async () => {
		const outer = signal(0);
		const inner = signal(0);
		const log: string[] = [];
		effect(() => {
			const round = outer.value;
			onCleanup(() => log.push(`cleanup ${round}`));
			effect(() => log.push(`inner ${round}:${inner.value}`));
		});
		outer.value = 1;
		await settled();
		inner.value = 5;
		await settled();
		expect(log).toEqual(["inner 0:0", "cleanup 0", "inner 1:0", "inner 1:5"]);
	});

	it("keeps running the other effects when one throws, and reports the failure", async () => {
		const count = signal(0);
		let later = 0;
		effect(() => {
			if (count.value > 0) throw new Error("boom");
		});
		effect(() => {
			later = count.value;
		});
		const failure = new Promise<unknown>((resolve) => {
			process.once("uncaughtException", resolve);
		});
		count.value = 1;
		expect(await failure).toMatchObject({ message: "boom" });
		expect(later).toBe(1);
	});

	it("stops a loop of effects that keep changing what they read", async () => {
		const count = signal(0);
		const failure = new Promise<unknown>((resolve) => {
			process.once("uncaughtException", resolve);
		});
		effect(() => {
			count.value = count.value + 1;
		});
		count.value = -1;
		expect(await failure).toMatchObject({
			message: "hype: effects keep changing the signals they read",
		});
	});
});

describe("computed", () => {
	it("works out a value from signals", async () => {
		const count = signal(2);
		const double = computed(() => count.value * 2);
		expect(double.value).toBe(4);
		count.value = 5;
		expect(double.value).toBe(10);
	});

	it("reruns its readers only when the result changes", async () => {
		const text = signal("");
		const filled = computed(() => text.value !== "");
		const seen: boolean[] = [];
		effect(() => seen.push(filled.value));
		text.value = "a";
		await settled();
		text.value = "ab";
		await settled();
		expect(seen).toEqual([false, true]);
	});

	it("never shows a reader a result older than its signals", async () => {
		const count = signal(1);
		const double = computed(() => count.value * 2);
		const seen: string[] = [];
		// Reads the signal first, so it is scheduled before the computed value.
		effect(() => seen.push(`${count.value}:${double.value}`));
		count.value = 2;
		await settled();
		expect(seen).toEqual(["1:2", "2:4"]);
	});

	it("chains", async () => {
		const count = signal(1);
		const double = computed(() => count.value * 2);
		const label = computed(() => `is ${double.value}`);
		const seen: string[] = [];
		effect(() => seen.push(label.value));
		count.value = 3;
		await settled();
		expect(seen).toEqual(["is 2", "is 6"]);
	});
});
