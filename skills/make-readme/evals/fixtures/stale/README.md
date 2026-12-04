# tidyup

Delete stale files from a directory.

## Install

```sh
npm install -g tidy-files
```

## Usage

```sh
tidyup ./logs --days 14 --out deleted.txt
```

Options:

- `--days <n>`: age threshold in days (default: 7)
- `--out <file>`: write the list of deleted files to a file
- `--dry-run`: print what would be deleted

### Watch mode

`tidyup watch ./logs` keeps running and cleans the directory every hour.

## License

MIT
