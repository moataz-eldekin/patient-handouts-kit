/** A very small test harness: no test library to install. */
let passed = 0;
const failures: string[] = [];
export function check(name: string, ok: boolean, detail: unknown = "") {
  if (ok) passed++;
  else failures.push(`${name}${detail === "" ? "" : `\n    ${typeof detail === "string" ? detail : JSON.stringify(detail)}`}`);
}
export const same = (name: string, got: unknown, want: unknown) => check(name, JSON.stringify(got) === JSON.stringify(want), { got, want });
export async function refused(name: string, status: number, fn: () => unknown) {
  try {
    await fn();
    check(name, false, "was allowed");
  } catch (err) {
    check(name, (err as { status?: number }).status === status, String(err));
  }
}
/** The same, and the message holds every one of these words. */
export async function refusedWith(name: string, status: number, words: string[], fn: () => unknown) {
  try {
    await fn();
    check(name, false, "was allowed");
  } catch (err) {
    const e = err as { status?: number; appError?: { title: string; message: string } };
    const said = `${e.appError?.title} ${e.appError?.message}`;
    check(name, e.status === status && words.every((w) => said.includes(w)), said);
  }
}
export function done(suite: string) {
  for (const f of failures) console.error(`  FAIL ${f}`);
  console.log(`${suite}: ${passed} passed, ${failures.length} failed`);
  if (failures.length) process.exit(1);
}
