// Open a Chrome window on the TBC or the personal profile so its Claude extension
// connects. The browser pass reaches Chrome through the Claude extension, and a
// profile's extension is only connected while that profile is open in Chrome. When a
// profile's deviceId is missing from list_connected_browsers, run this for that
// profile, then list again.
// Usage: node scripts/open-chrome-profile.mjs tbc|personal [tbc|personal] [--wait <seconds>]
//   tbc       the profile with the TBC logins          (TBC_CHROME_PROFILE in .env, else "Profile 7")
//   personal  Kevin's own profile: LinkedIn, Facebook  (PERSONAL_CHROME_PROFILE in .env, else "Default")
//   --wait    seconds to wait after opening, so the extension can connect (default 15)
// Name both to open both: after a PC restart neither is open. Also read from .env,
// both optional: CHROME_PATH (where chrome.exe is) and CHROME_USER_DATA_DIR (where
// Chrome keeps its profiles, if not the usual place). Windows only.
// A profile whose folder does not exist is reported and skipped, never opened: Chrome
// would otherwise create a new, empty profile under that folder name. Exits 1 if any
// profile named could not be opened.
import { spawn } from "child_process";
import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { loadEnv } from "./lib/env.mjs";

const TAG = "open-chrome-profile: ";
const KEYS = { tbc: "TBC_CHROME_PROFILE", personal: "PERSONAL_CHROME_PROFILE" };
const DEFAULTS = { tbc: "Profile 7", personal: "Default" };
const env = loadEnv();
const fail = (m) => { console.error(TAG + m); process.exit(1); };
const sleep = (seconds) => new Promise((r) => setTimeout(r, seconds * 1000));

if (process.platform !== "win32") fail("this script only knows where Chrome keeps its profiles on Windows");

const args = process.argv.slice(2);
let waitSec = 15;
const wi = args.indexOf("--wait");
if (wi !== -1) waitSec = Number(args.splice(wi, 2)[1]);
if (!Number.isFinite(waitSec) || waitSec < 0 || waitSec > 120) fail("--wait takes a number of seconds from 0 to 120");
const wanted = [...new Set(args)];
if (!wanted.length || wanted.some((name) => !(name in KEYS))) {
  fail("usage: node scripts/open-chrome-profile.mjs tbc|personal [tbc|personal] [--wait <seconds>]");
}

const customUserData = env.CHROME_USER_DATA_DIR;
const userData = customUserData || join(env.LOCALAPPDATA || "", "Google", "Chrome", "User Data");
const names = {};
try {
  const cache = JSON.parse(readFileSync(join(userData, "Local State"), "utf8")).profile.info_cache;
  for (const [folder, info] of Object.entries(cache)) names[folder] = info.name;
} catch { /* the display name is only for the log line */ }

const chrome = [
  env.CHROME_PATH,
  env.PROGRAMFILES && join(env.PROGRAMFILES, "Google", "Chrome", "Application", "chrome.exe"),
  env["PROGRAMFILES(X86)"] && join(env["PROGRAMFILES(X86)"], "Google", "Chrome", "Application", "chrome.exe"),
  env.LOCALAPPDATA && join(env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe"),
].find((p) => p && existsSync(p));
if (!chrome) fail("chrome.exe not found. Set CHROME_PATH in .env.");

// When Chrome is already running, this hands the request to it and a window of the
// profile opens there. Otherwise it starts Chrome, which has to outlive this script.
function launch(folder) {
  return new Promise((resolve, reject) => {
    const chromeArgs = [...(customUserData ? [`--user-data-dir=${userData}`] : []), `--profile-directory=${folder}`];
    let child;
    try {
      child = spawn(chrome, chromeArgs, { detached: true, stdio: "ignore" });
    } catch (e) {
      reject(e);
      return;
    }
    child.once("error", reject);
    child.once("spawn", () => { child.unref(); resolve(); });
  });
}

let opened = 0;
let problems = 0;
for (const which of wanted) {
  const folder = env[KEYS[which]] || DEFAULTS[which];
  // The message names no other profiles and no path: it can end up in the Discord summary.
  if (!/^[A-Za-z0-9 _-]+$/.test(folder) || !existsSync(join(userData, folder, "Preferences"))) {
    console.error(TAG + `no Chrome profile folder "${folder}" for the ${which} profile. Open chrome://version in that profile's window, read the last part of "Profile Path", and set ${KEYS[which]} in .env.`);
    problems++;
    continue;
  }
  // A Chrome that the first request had to start needs a moment before it takes a second one.
  if (opened) await sleep(3);
  try {
    await launch(folder);
  } catch (e) {
    console.error(TAG + `could not start ${chrome}: ${e.message}`);
    problems++;
    continue;
  }
  opened++;
  console.log(TAG + `asked Chrome to open a window on the ${which} profile, "${folder}"${names[folder] ? ` (${names[folder]})` : ""}`);
}

if (opened) {
  await sleep(waitSec);
  console.log(TAG + `waited ${waitSec} s. Call list_connected_browsers again and look for the deviceId.`);
}
process.exit(problems ? 1 : 0);
