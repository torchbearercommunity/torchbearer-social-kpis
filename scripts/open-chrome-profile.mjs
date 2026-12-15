// Open a Chrome window on the TBC profile so its Claude extension connects.
// The browser pass reaches Chrome through the Claude extension, and a profile's
// extension is only connected while that profile is open in Chrome. When the TBC
// deviceId is missing from list_connected_browsers, run this, then list again.
// Usage: node scripts/open-tbc-chrome.mjs [--profile "<folder>"] [--wait <seconds>]
//   --profile  profile folder under Chrome's "User Data" (default: TBC_CHROME_PROFILE
//              from .env, else "Profile 7", the profile named TBC on Kevin's PC)
//   --wait     seconds to wait after opening, so the extension can connect (default 15)
// CHROME_PATH in .env overrides where chrome.exe is looked for. Windows only.
// Exits 1 without opening anything when chrome.exe or the profile folder is missing:
// Chrome would otherwise create a new, empty profile under that folder name.
import { spawn } from "child_process";
import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { loadEnv } from "./lib/env.mjs";

const env = loadEnv();
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 && args[i + 1] !== undefined ? args[i + 1] : fallback;
};
const fail = (m) => { console.error("open-tbc-chrome: " + m); process.exit(1); };

if (process.platform !== "win32") fail("this script only knows where Chrome keeps its profiles on Windows");

const profile = opt("--profile", env.TBC_CHROME_PROFILE || "Profile 7");
const waitSec = Number(opt("--wait", "15"));
if (!/^[A-Za-z0-9 _-]+$/.test(profile)) fail(`"${profile}" is not a profile folder name (expected something like "Profile 7")`);
if (!Number.isFinite(waitSec) || waitSec < 0 || waitSec > 120) fail("--wait takes a number of seconds from 0 to 120");

const userData = join(env.LOCALAPPDATA || "", "Google", "Chrome", "User Data");
let names = {};
try {
  const cache = JSON.parse(readFileSync(join(userData, "Local State"), "utf8")).profile.info_cache;
  for (const [dir, info] of Object.entries(cache)) names[dir] = info.name;
} catch { /* the display name is only for the log line */ }

// The message names no other profiles: it can end up in the Discord summary.
if (!existsSync(join(userData, profile, "Preferences"))) {
  fail(`no Chrome profile folder "${profile}" in Chrome's User Data folder. Open chrome://version in the TBC window, read the last part of "Profile Path", and set TBC_CHROME_PROFILE in .env.`);
}

const chrome = [
  env.CHROME_PATH,
  env.PROGRAMFILES && join(env.PROGRAMFILES, "Google", "Chrome", "Application", "chrome.exe"),
  env["PROGRAMFILES(X86)"] && join(env["PROGRAMFILES(X86)"], "Google", "Chrome", "Application", "chrome.exe"),
  env.LOCALAPPDATA && join(env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe"),
].find((p) => p && existsSync(p));
if (!chrome) fail("chrome.exe not found. Set CHROME_PATH in .env.");

// When Chrome is already running, this hands the request to it and a window of the
// profile opens there. Otherwise it starts Chrome, which has to outlive this script.
const cannotStart = (e) => fail(`could not start ${chrome}: ${e.message}`);
let child;
try {
  child = spawn(chrome, [`--profile-directory=${profile}`], { detached: true, stdio: "ignore" });
} catch (e) {
  cannotStart(e);
}
await new Promise((started) => {
  child.once("error", cannotStart);
  child.once("spawn", started);
});
child.unref();

const label = names[profile] ? `"${profile}" (${names[profile]})` : `"${profile}"`;
console.log(`open-tbc-chrome: asked Chrome to open a window on profile ${label}`);
await new Promise((r) => setTimeout(r, waitSec * 1000));
console.log(`open-tbc-chrome: waited ${waitSec} s. Call list_connected_browsers again and look for the TBC deviceId.`);
