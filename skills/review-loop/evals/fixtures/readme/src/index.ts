const [file, flag, date] = process.argv.slice(2);
if (!file || flag !== "--date" || !date) {
	process.stderr.write("usage: stamp <file> --date <yyyy-mm-dd>\n");
	process.exit(2);
}
process.stdout.write(`${file}: stamped ${date}\n`);
