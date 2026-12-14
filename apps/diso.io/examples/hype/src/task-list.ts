import { css, define, html, signal } from "@diso.io/hype";

import { add, clearDone, type Task, tasks, toggle } from "./tasks";

const styles = css`
	:host {
		display: block;
		max-width: 24rem;
	}
	h3 {
		margin: 0 0 0.5rem;
	}
	ul {
		list-style: none;
		margin: 0 0 0.75rem;
		padding: 0;
	}
	label {
		display: flex;
		gap: 0.5rem;
		padding: 0.2rem 0;
	}
	.done {
		text-decoration: line-through;
		opacity: 0.6;
	}
	form,
	footer {
		display: flex;
		gap: 0.5rem;
	}
	form input {
		flex: 1;
		min-width: 0;
	}
	footer {
		margin-top: 0.75rem;
		justify-content: flex-end;
	}
	input,
	button {
		font: inherit;
	}
`;

define("task-list", { props: { heading: "Tasks" }, styles }, ({ heading }) => {
	// What is being typed belongs to this element alone, so it is made here.
	const draft = signal("");

	const submit = (event: Event) => {
		event.preventDefault();
		const title = draft.value.trim();
		if (title === "") return;
		add(title);
		draft.value = "";
	};

	const row = (task: Task) => html`
		<li>
			<label>
				<input
					type="checkbox"
					?checked=${task.done}
					@change=${() => toggle(task.id)}
				/>
				<span class=${task.done ? "done" : null}>${task.title}</span>
			</label>
		</li>
	`;

	// The list is the only piece that is redrawn when the tasks change. The
	// form is outside it, so what is being typed is kept.
	return html`
		<h3>${() => heading.value}</h3>
		<ul>
			${() => tasks.value.map(row)}
		</ul>
		<form @submit=${submit}>
			<input
				aria-label="A new task"
				placeholder="A new task"
				.value=${() => draft.value}
				@input=${(event: Event) => {
					draft.value = (event.target as HTMLInputElement).value;
				}}
			/>
			<button ?disabled=${() => draft.value.trim() === ""}>Add</button>
		</form>
		<footer>
			<button
				type="button"
				?disabled=${() => tasks.value.every((task) => !task.done)}
				@click=${clearDone}
			>
				Clear done
			</button>
		</footer>
	`;
});
