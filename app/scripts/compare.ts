/** Two runs of one set with nothing changed: how many suggestions differ. npx tsx scripts/compare.ts practice-final-1 practice-final-2 */
import fs from "node:fs";

type Got = { note: string; handout: string; kind: string; lines: number[]; conflicts: { note: number[]; handout: number }[] };
const [a, b] = process.argv.slice(2);
const read = (name: string) => new Map((JSON.parse(fs.readFileSync(`eval/${name}.json`, "utf8")) as { got: Got[] }).got.map((g) => [`${g.note}: ${g.handout}`, g]));
const [one, two] = [read(a), read(b)];
const all = [...new Set([...one.keys(), ...two.keys()])].sort();
const kind = (g?: Got) => g?.kind.replace("_", " ") ?? "not named";
const flags = (g?: Got) => (g?.conflicts ?? []).map((c) => c.handout).sort((x, y) => x - y).join(", ");
const differs = (f: (g?: Got) => string) => all.filter((k) => f(one.get(k)) !== f(two.get(k)));
const card = (g?: Got) => Boolean(g && g.kind !== "not_now");
const onCards = all.filter((k) => card(one.get(k)) || card(two.get(k)));
const kinds = differs(kind);
const pairs = onCards.filter((k) => flags(one.get(k)) !== flags(two.get(k)));
const flagged = onCards.filter((k) => Boolean(flags(one.get(k))) !== Boolean(flags(two.get(k))));
const lines = onCards.filter((k) => one.get(k)?.lines.join() !== two.get(k)?.lines.join());
const md = [
  `# ${a} and ${b}`, "",
  `The same notes, the same requests, sent two times. ${all.length} handouts were named in one of the runs, ${onCards.length} of them on a card.`, "",
  `- Another answer (fits, not sure, not for this patient now, not checked, not named): ${kinds.length} of ${all.length}.`,
  `- A conflict flag in only one of the runs: ${flagged.length} of ${onCards.length} cards.`,
  `- Other handout lines in the conflict flag: ${pairs.length} of ${onCards.length} cards.`,
  `- Other lines of the note as the reason: ${lines.length} of ${onCards.length} cards.`,
  ...(kinds.length ? ["", "## Another answer", "", ...kinds.map((k) => `- ${k}: ${kind(one.get(k))}, then ${kind(two.get(k))}`)] : []),
  ...(pairs.length ? ["", "## Other conflict lines", "", ...pairs.map((k) => `- ${k}: handout lines ${flags(one.get(k)) || "none"}, then ${flags(two.get(k)) || "none"}`)] : []), "",
].join("\n");
fs.writeFileSync(`eval/compare-${a}-${b}.md`, md);
console.log(md);
