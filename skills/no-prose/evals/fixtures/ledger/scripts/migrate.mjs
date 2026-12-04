const env = process.argv[process.argv.indexOf("--env") + 1];
if (env === "production" && process.env.LEDGER_PROD_DATABASE_URL === undefined) {
  process.stderr.write("migrate: LEDGER_PROD_DATABASE_URL is not set\n");
  process.exit(1);
}
process.stdout.write(`migrate: applying migrations to ${env}\n`);
