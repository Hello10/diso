import { computed, signal } from "@diso.io/hype";

export interface Task {
	id: number;
	title: string;
	done: boolean;
}

/** The tasks. Each change sets a new list, which reruns whatever read the old one. */
export const tasks = signal<Task[]>([
	{ id: 1, title: "Read the guide", done: true },
	{ id: 2, title: "Define an element", done: false },
	{ id: 3, title: "Write it to a string", done: false },
]);

/** How many are not done, worked out from the tasks whenever they change. */
export const left = computed(
	() => tasks.value.filter((task) => !task.done).length,
);

export function add(title: string): void {
	const id = Math.max(0, ...tasks.value.map((task) => task.id)) + 1;
	tasks.value = [...tasks.value, { id, title, done: false }];
}

export function toggle(id: number): void {
	tasks.value = tasks.value.map((task) =>
		task.id === id ? { ...task, done: !task.done } : task,
	);
}

export function clearDone(): void {
	tasks.value = tasks.value.filter((task) => !task.done);
}
