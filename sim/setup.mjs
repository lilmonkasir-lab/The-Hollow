/**
 * Point the pack's `@minecraft/server` (and `-ui`) imports at the mocks in ./mock/.
 * Run this once after every reset: it (re)writes /home/user/hollowkit/package.json
 * ({"type":"module"} so the pack's .js scripts load as ESM) and the node_modules stubs
 * whose whole job is `export * from "file:///.../sim/mock/server.js"`.
 * The pack itself is recovered from the newest .mcaddon in the repo root.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const simDir = path.dirname(fileURLToPath(import.meta.url));
const hollowkit = process.env.HOLLOWKIT ?? "/home/user/hollowkit";
const pack = path.join(hollowkit, "pack");
if (!fs.existsSync(path.join(pack, "TheHollowBP", "scripts", "main.js"))) {
    console.error(`No pack found at ${pack} — unzip the newest The-Hollow-*.mcaddon from the repo root there first.`);
    process.exit(1);
}
fs.writeFileSync(path.join(hollowkit, "package.json"), JSON.stringify({ type: "module" }, null, 2) + "\n");
for (const [name, mockFile] of [["server", "server.js"], ["server-ui", "server-ui.js"]]) {
    const dir = path.join(hollowkit, "node_modules", "@minecraft", name);
    fs.mkdirSync(dir, { recursive: true });
    const url = new URL(`./mock/${mockFile}`, `file://${simDir}/`).href;
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: `@minecraft/${name}`, type: "module", main: "index.js" }, null, 2) + "\n");
    fs.writeFileSync(path.join(dir, "index.js"), `export * from ${JSON.stringify(url)};\n`);
}
console.log(`harness ready: ${hollowkit}/node_modules/@minecraft/* -> ${simDir}/mock/`);
