# Patient education handouts app

The Next.js app for the [Patient Education Handouts Kit](../README.md).

## Setup

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open http://localhost:3000. Without a Sully key the app runs in **demo mode**: the 10 sample visits use saved replies from a live run, and no Sully request is sent. A note of your own needs keys. In demo mode the page says "Not checked" for it, and you can still add handouts by hand. "Compare it with the note" needs keys too.

| Variable | What it does |
|---|---|
| `SULLY_ACCOUNT_ID`, `SULLY_API_KEY` | Your Sully API credentials from [dashboard.api.sully.ai](https://dashboard.api.sully.ai). Leave the key empty for demo mode. |
| `SULLY_API_BASE_URL` | `https://api.sully.ai` |
| `SESSION_SECRET` | Signs the session cookie. Use `openssl rand -hex 32`. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The admin account created on first run. |

The clinic's name and phone on the packet are in `config/clinic.json`.

Run **one server process**. The store has one lock in that process, and the app uses the process to see that a reading stopped because the server restarted.

**With keys, no sample handout is approved.** The samples count as approved only in demo mode, and the page says that nobody has read them. A clinician must open and approve a handout before M1 can point at it.

## Logins

| Role | Default login | Can do |
|---|---|---|
| Admin | `admin@example.com` / `change-me` | Manage people, read every visit, say which clinicians work on a visit (no decisions) |
| Editor | `editor@example.com` / `change-me` | Add and change handouts. Sees no visits |
| Clinician | `nair@example.com`, `haddad@example.com` / `change-me` | Approve handouts. Add visits, decide, print. Sees only visits of their own patients |

Change these passwords before anyone else can reach the app.

## Test it

```bash
npm test
```

Offline, with no keys and no cost: lines, files, ages and reading level (`tests/lines.ts`), what the code accepts from M1 (`tests/match.ts`), decisions, "Ready to give" and everything that takes it back (`tests/visit.ts`), the store with many saves at the same time, the roles and all 10 samples (`tests/store.ts`), every kind of failure with a made-up Sully (`tests/sully.ts`), and the sample files, the keys and the wording (`tests/samples.ts`).

```bash
npx tsx scripts/eval.ts practice --name my-replay --replay    # saved replies, $0
npx tsx scripts/eval.ts practice --name my-run                # live M1, about 20 cents
npx tsx scripts/compare.ts practice-final-1 my-run            # what differs between two runs
```

The replay says "Meets the pass mark", because the saved replies do ([practice3-run-2](eval/practice3-run-2.md), 3 of 22 cards with a false strong flag). The run before had 4 of 21 and missed that mark, and so did the last kept-back run. The live eval reads the keys from the environment.

## Change the prompts

The requests are in `lib/match.ts`. The saved replies for demo mode are found by a hash of the whole request, so **any change to a prompt, to how lines are cut, to a sample note or to a sample handout breaks the demo replies**. Record them again with `--save-replies` on the practice set, and write the new run in `../docs/TESTING.md`. Both kept-back sets have been used, so write new notes if you change the prompts. `../docs/SOURCES.md` must have every line of every sample handout, and a test checks that.

## Where things are

| Path | What it is |
|---|---|
| `lib/sully.ts` | The Sully M1 client. No automatic retries |
| `lib/lines.ts` | A note as numbered lines, and the only way a line reaches a page |
| `lib/handouts.ts` | A handout as lines, its ages, language, state and reading level. `whyNot()` says why it cannot be given |
| `lib/match.ts` | The M1 requests, and the checks on every reply |
| `lib/pipeline.ts` | One run, the comparison of a handout that was added by hand, and everything a person can do to a visit. All of it runs inside the store's lock |
| `lib/library.ts` | Add, change, approve and take back a handout |
| `lib/view.ts` | What a page may show: the cards, what is still open, and draft, ready or old |
| `lib/store.ts` | JSON files with one lock and atomic writes. Swap this for your database |
| `lib/live.ts` | A page never shows "Ready to give" before the server has confirmed it |
| `components/visit/PrintView.tsx` | The packet. It asks the server before it prints, and hides the packet on paper when nobody asked |
