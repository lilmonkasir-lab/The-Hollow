/** Aegis test: a monster near a lone Aegis Core raises the dome (dome_spark + ring_cyan);
 *  /scriptevent hollow:quiet rests it; quiet off lets it rise again. */
import { addPlayer, boot, mock, report, scriptEvent, tick } from "./mock/server.js";

await boot();
mock.noGeneration = true;
const dim = mock.dims.get("hollow:the_hollow");
const player = addPlayer({ loc: { x: 4, y: 41, z: 0 }, name: "Tester" });
dim.setBlock({ x: 0, y: 40, z: 0 }, "hollow:aegis_core");
const foe = dim.spawnEntity("hollow:rebel_crossbowman", { x: 12, y: 40, z: 0 });

tick(80);
const washed = mock.particles.slice();
const roseUp = washed.includes("hollow:dome_spark") && washed.includes("hollow:ring_cyan");

scriptEvent("hollow:quiet", "", player);
mock.particles.length = 0;
tick(80);
const rested = !mock.particles.includes("hollow:dome_spark");

scriptEvent("hollow:quiet", "", player);
mock.particles.length = 0;
tick(80);
const woke = mock.particles.includes("hollow:dome_spark");

const ok = report("aegis", [
    [!!foe, "rebel spawned beside the Aegis Core"],
    [roseUp, "dome rises when a rebel comes within reach (dome_spark + ring_cyan)", washed.filter((p) => p.includes("dome") || p.includes("ring"))],
    [rested, "hollow:quiet keeps the dome down"],
    [woke, "quiet off: the dome rises again"],
]);
process.exit(ok ? 0 : 1);
