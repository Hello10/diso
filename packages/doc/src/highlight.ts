/**
 * How each language's code is cut into the parts that are coloured. A pattern
 * has one named group for each kind of part: `comment`, `string`, `keyword`,
 * `number`, and for code that is run, `name` (what is called or declared as
 * a function) and `type`. Everything it does not match is left as it is.
 */
const SCRIPT =
	/(?<comment>\/\/.*|\/\*[\s\S]*?\*\/)|(?<string>"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\[\s\S]|[^`\\])*`)|(?<keyword>\b(?:abstract|as|async|await|break|case|catch|class|const|continue|declare|default|delete|do|else|export|extends|false|finally|for|from|function|if|implements|import|in|instanceof|interface|let|new|null|of|private|protected|public|readonly|return|static|switch|this|throw|true|try|type|typeof|undefined|var|void|while|yield)\b)|(?<number>\b\d[\d_]*(?:\.\d+)?\b)|(?<name>[A-Za-z_$][\w$]*(?=\s*(?:<[^<>()]*>)?\())|(?<type>\b(?:any|bigint|boolean|never|number|object|string|symbol|unknown|[A-Z]|[A-Z][\w$]*[a-z][\w$]*)\b)/g;

const MARKUP =
	/(?<comment><!--[\s\S]*?-->)|(?<string>(?<==)"[^"]*"|(?<==)'[^']*')|(?<keyword><\/?[\w-]+|\/?>)/g;

const SHELL = /(?<comment>(?<=^|\s)#.*)|(?<string>"(?:\\.|[^"\\])*"|'[^']*')/gm;

const DATA =
	/(?<string>"(?:\\.|[^"\\\n])*")|(?<keyword>\b(?:true|false|null)\b)|(?<number>-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)/g;

const LANGUAGES: Record<string, RegExp> = {
	ts: SCRIPT,
	tsx: SCRIPT,
	js: SCRIPT,
	jsx: SCRIPT,
	typescript: SCRIPT,
	javascript: SCRIPT,
	html: MARKUP,
	xml: MARKUP,
	svg: MARKUP,
	sh: SHELL,
	bash: SHELL,
	shell: SHELL,
	json: DATA,
};

const escape = (text: string): string =>
	text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Code as markup with its comments, strings, keywords, numbers, names and types each in a
 * `<span class="docs-code-…">`, for the stylesheet to colour. Nothing is
 * returned for a language it does not know, so the code is shown plain.
 */
export function highlight(code: string, language: string): string | undefined {
	const pattern = LANGUAGES[language.toLowerCase()];
	if (!pattern) return undefined;
	let out = "";
	let from = 0;
	for (const match of code.matchAll(pattern)) {
		const kind = Object.entries(match.groups ?? {}).find(
			([, text]) => text !== undefined,
		)?.[0];
		out += escape(code.slice(from, match.index));
		out += `<span class="docs-code-${kind}">${escape(match[0])}</span>`;
		from = match.index + match[0].length;
	}
	return out + escape(code.slice(from));
}
