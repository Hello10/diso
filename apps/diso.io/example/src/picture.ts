/** A flat picture to stand where a real one goes: a colour, and a word on it. */
export const picture = (
	word: string,
	color = "#d9d2c3",
	wide = 1600,
	high = 1000,
): string =>
	`data:image/svg+xml,${encodeURIComponent(
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${high}"><rect width="${wide}" height="${high}" fill="${color}"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" font-family="Georgia, serif" font-size="${high / 9}" fill="rgba(0,0,0,.45)">${word}</text></svg>`,
	)}`;
