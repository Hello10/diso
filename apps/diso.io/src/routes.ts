import type { MatchResult, RedirectTest, RouteConfig } from "@diso.io/groutcho";
import { html, type Template } from "@diso.io/hype";

/** A doc page: renders a section for the current match. */
type Page = (match: MatchResult) => Template;

function pkg(
	name: string,
	tagline: string,
	install: string,
	body: Template,
): Template {
	return html`
		<article>
			<h1>${name}</h1>
			<p class="tagline">${tagline}</p>
			<pre><code>npm install ${install}</code></pre>
			${body}
		</article>
	`;
}

const Home: Page = () => html`
	<article>
		<h1>diso.io</h1>
		<p class="tagline">
			Distributed social tools for a federated web — art, music, and personal
			sites.
		</p>
		<p>
			Libraries live under the <code>@diso.io</code> scope. This site is itself
			built with <a href="/hype" data-route>hype</a> and
			<a href="/groutcho" data-route>groutcho</a> — every section below is a
			route.
		</p>
		<ul class="cards">
			<li>
				<a href="/hype" data-route
					><strong>hype</strong
					><span>signals, html templates and custom elements</span></a
				>
			</li>
			<li>
				<a href="/groutcho" data-route
					><strong>groutcho</strong><span>routing for hype</span></a
				>
			</li>
			<li>
				<a href="/groutcho-core" data-route
					><strong>groutcho-core</strong
					><span>framework-agnostic router core</span></a
				>
			</li>
			<li>
				<a href="/groutcho-lit" data-route
					><strong>groutcho-lit</strong><span>Lit bindings</span></a
				>
			</li>
			<li>
				<a href="/groutcho-react" data-route
					><strong>groutcho-react</strong><span>React bindings</span></a
				>
			</li>
			<li>
				<a href="/bark" data-route
					><strong>bark</strong
					><span>observability: logs, timing, errors</span></a
				>
			</li>
		</ul>
	</article>
`;

const Hype: Page = () =>
	pkg(
		"@diso.io/hype",
		"Signals, html templates and custom elements, drawn in the page or written to a string.",
		"@diso.io/hype",
		html`
			<p>
				State is a signal. A function in a template is live: it is called again
				when a signal it reads changes, and only that place in the page is
				updated. The same templates render to a string with no DOM, so a site is
				an app first and can also be written out as markup for crawlers.
			</p>
			<pre><code>import { define, html, signal } from '@diso.io/hype';

define('x-counter', { props: { start: 0 } }, ({ start }) =&gt; {
  const count = signal(start.value);
  return html\`&lt;button @click=\${() =&gt; count.value++}&gt;
    clicked \${() =&gt; count.value} times
  &lt;/button&gt;\`;
});</code></pre>
		`,
	);

const Groutcho: Page = () =>
	pkg(
		"@diso.io/groutcho",
		"Routing for hype: the router as signals, with outlet and link elements.",
		"@diso.io/groutcho @diso.io/hype",
		html`
			<p>
				This very site is routed by <code>useRouter</code>, with
				<code>&lt;diso-link&gt;</code> nav and a
				<code>&lt;diso-outlet&gt;</code> drawing each page.
			</p>
			<pre><code>import { useRouter } from '@diso.io/groutcho';
import { define, html } from '@diso.io/hype';

define('my-app', () =&gt; {
  const { match } = useRouter({ routes });
  return html\`
    &lt;nav&gt;&lt;diso-link to="Home"&gt;Home&lt;/diso-link&gt;&lt;/nav&gt;
    &lt;diso-outlet&gt;&lt;/diso-outlet&gt;
  \`;
});</code></pre>
		`,
	);

const GroutchoCore: Page = () =>
	pkg(
		"@diso.io/groutcho-core",
		"Declarative, framework-agnostic routing on the web-standard URLPattern.",
		"@diso.io/groutcho-core",
		html`
			<p>
				A small matching + redirect core with a pluggable history store. The
				matching engine never touches the DOM, so it runs in the browser, Node,
				workers, and React Native.
			</p>
			<pre><code>import { createRouter } from '@diso.io/groutcho-core';

const store = createRouter({
  routes: { Home: { pattern: '/', page: HomeView } }
});
store.subscribe(render);
store.go('/');</code></pre>
		`,
	);

const GroutchoLit: Page = () =>
	pkg(
		"@diso.io/groutcho-lit",
		"Lit bindings: a ReactiveController, context, and router elements.",
		"@diso.io/groutcho-lit lit @lit/context",
		html`
			<p>
				For sites built with Lit: <code>RouterController</code> binds an element
				to a router, with <code>&lt;diso-outlet&gt;</code> and
				<code>&lt;diso-link&gt;</code> elements.
			</p>
			<pre><code>class MyApp extends LitElement {
  router = new RouterController(this, { routes });
  render() {
    return html\`&lt;diso-outlet .store=\${this.router.store}&gt;&lt;/diso-outlet&gt;\`;
  }
}</code></pre>
		`,
	);

const GroutchoReact: Page = () =>
	pkg(
		"@diso.io/groutcho-react",
		"React bindings built on useSyncExternalStore.",
		"@diso.io/groutcho-react react",
		html`
			<pre><code>import { RouterProvider, useMatch } from '@diso.io/groutcho-react';

function Outlet() {
  const match = useMatch();
  const Page = match.route?.page;
  return Page ? &lt;Page {...match.params} /&gt; : null;
}</code></pre>
		`,
	);

const BarkPage: Page = () =>
	pkg(
		"@diso.io/bark",
		"Unified observability: logs, timing, and errors as correlated records.",
		"@diso.io/bark",
		html`
			<p>
				One shared request/user context — every record carries a
				<code>traceId</code> (propagated via <code>traceparent</code>) so you
				can drill from an error to everything about that request. Passive timing
				capture in the browser, spans + <code>Server-Timing</code> on the
				Worker, full error serialization with fingerprints. Zero dependencies.
			</p>
			<pre><code>import Bark from '@diso.io/bark';

export default {
  async fetch(req, env, ctx) {
    const bark = Bark.start({ request: req });
    bark.set({ userId });
    const rows = await env.DB.prepare(sql).all();
    bark.info('loaded', { count: rows.length });
    return bark.finish({ response: Response.json(rows) });
  }
};</code></pre>
			<p>
				Filter with the <code>LOGGER</code> grammar:
				<code>api*|info, -timing:*</code> — names, levels, wildcards, excludes.
			</p>
		`,
	);

const NotFound: Page = () => html`
	<article>
		<h1>404</h1>
		<p>No page here. <a href="/" data-route>Back home</a>.</p>
	</article>
`;

export const routes: Record<string, RouteConfig> = {
	Home: { pattern: "/", page: Home },
	Hype: { pattern: "/hype", page: Hype },
	Groutcho: { pattern: "/groutcho", page: Groutcho },
	GroutchoCore: { pattern: "/groutcho-core", page: GroutchoCore },
	GroutchoLit: { pattern: "/groutcho-lit", page: GroutchoLit },
	GroutchoReact: { pattern: "/groutcho-react", page: GroutchoReact },
	Bark: { pattern: "/bark", page: BarkPage },
	NotFound: { pattern: "/404", page: NotFound },
};

export const redirects: Record<string, RedirectTest> = {
	NotFound: (match) => (match ? false : "NotFound"),
};
