#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const configDir = join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "notekeep");
const dataDir = join(process.env.XDG_DATA_HOME || join(homedir(), ".local", "share"), "notekeep");
const configFile = join(configDir, "config.json");
const notesFile = join(dataDir, "notes.json");

const HELP = `Usage: notekeep <command>

Commands:
  init           Create the config and the notes file
  add <text>     Save a note
  list           Print every note, oldest first`;

const [command, ...rest] = process.argv.slice(2);
const notes = () => JSON.parse(readFileSync(notesFile, "utf8"));

switch (command) {
  case "init":
    mkdirSync(configDir, { recursive: true });
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(configFile, JSON.stringify({ editor: "vi" }, null, 2));
    if (!existsSync(notesFile)) writeFileSync(notesFile, "[]");
    console.log(`created ${configFile}`);
    console.log(`created ${notesFile}`);
    break;
  case "add": {
    if (!existsSync(notesFile)) {
      console.error("notekeep: run `notekeep init` first");
      process.exit(1);
    }
    const all = notes();
    all.push({ text: rest.join(" "), at: new Date().toISOString() });
    writeFileSync(notesFile, JSON.stringify(all, null, 2));
    console.log(`saved note #${all.length}`);
    break;
  }
  case "list":
    notes().forEach((note, i) => console.log(`${String(i + 1).padStart(3)}  ${note.text}`));
    break;
  default:
    console.log(HELP);
    process.exit(command ? 1 : 0);
}
