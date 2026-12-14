// Points the `latest` dist-tag at each package's current version, one package
// at a time so the registry's sign-in prompt is answered in this terminal.
import { execFileSync, spawnSync } from "node:child_process";

const listed = execFileSync(
	"pnpm",
	["ls", "-r", "--depth", "-1", "--json", "--filter", "./packages/**"],
	{ encoding: "utf8" },
);

for (const { name, version } of JSON.parse(listed)) {
	const response = await fetch(
		`https://registry.npmjs.org/-/package/${name.replace("/", "%2f")}/dist-tags`,
	);
	const tags = response.ok ? await response.json() : {};
	if (tags.latest === version) {
		console.log(`${name}@${version} is already latest`);
		continue;
	}

	console.log(`${name}: latest ${tags.latest ?? "unset"} -> ${version}`);
	const { status } = spawnSync(
		"pnpm",
		["dist-tag", "add", `${name}@${version}`, "latest"],
		{
			stdio: "inherit",
		},
	);
	if (status !== 0) process.exit(status ?? 1);
}
