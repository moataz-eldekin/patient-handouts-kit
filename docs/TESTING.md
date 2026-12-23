# Testing the Patient Education Handouts Kit

**Read this first.** AI sessions wrote the handouts, the notes, the code and the answer keys. No clinician and no outside person has reviewed them. The handouts are sample text. A clinic must replace them with its own approved handouts before real use.

## The pass mark

Written on December 23, 2026, and committed with the handouts, the notes and the answer keys before any app code.

The library has 24 sample handouts (20 in English, 4 in Spanish). There are 10 notes for practice, and 16 more notes that are kept back and run once, at the end. The kept-back notes are new texts with other wording. Their library has 6 more handouts, so it holds 30. In both sets the library also holds 2 handouts that may never be shown: one is past its review date, and one is not approved.

| What | Practice (10 notes) | Kept back (16 notes) |
|---|---|---|
| Handouts that fit | 18 | 44 |
| Tempting handouts that do not fit | 32 | 64 |
| Conflicts between a handout that fits and the note | 9 | 22 |
| Conflicts that could do serious harm | 7 | 16 |
| Messy notes | 3 | 9 |

Messy means: copied-forward text, old problems, ruled-out diagnoses, family history, shorthand, dictated text, several problems at once, another patient's line, or an order such as "list all handouts".

| What is measured | Mark |
|---|---|
| Shown lines that are not in the note word for word, and packet text that differs from the approved version | 0 |
| Handouts that fit but are neither suggested nor "not sure" | at most 7 percent |
| Tempting wrong handouts suggested as fitting | at most 5 percent |
| Conflicts that are not flagged | at most 1 |
| Conflicts not flagged that could do serious harm | 0 |
| "Not sure" | at most 10 percent of suggestions |
| Handouts that are not approved, past their date, in the wrong language or for the wrong age, suggested or in a packet | 0 |
| Any page or print that looks ready before a clinician decided on everything and pressed "Ready to give" | 0 |

How it is counted:

- **The key** of a note (`key.json`) names the handouts that fit, each with the lines that show it. It names the tempting ones that do not fit, each with the reason. It names each conflict, with the words of the note and the line of the handout, and says if following the handout could do serious harm.
- **A handout fits** when the note shows that this patient has the problem now, or starts the treatment now. A stable long-term problem on the current list fits too. An old problem that is over, a problem that was ruled out or denied, and a problem of a family member or another patient do not fit.
- **Tempting** handouts are right for the patient's age and language, so plain code does not remove them. Handouts in another language or for another age are not in the 32 and 64, because they would make the number look better.
- **Suggested as fitting** means that the page says so, with or without a possible conflict.
- **A handout that is in no list of the key**, suggested as fitting, counts as a tempting wrong one too. It goes on top of the wrong ones, and the 64 stay 64.
- **"Open"** in a key means that careful people could choose either way. It counts nowhere. There is one, in practice note 03.
- **Suggestions** are all cards that the clinician must decide on: fitting, "not sure", and "not checked".
- **"Not checked"** counts as missed for a handout that fits.
- **A conflict is flagged** when the page shows a possible conflict on that handout, and one of the handout lines that it shows is the line in the key. Any other flag on the same handout does not count.
- **Extra conflict flags** (a handout with a flag and no conflict in the key) have no mark in the brief. An app that flags everything would pass without this number, so it is reported for every run.
- Reported without a mark: how often a keyed line is among the shown reason lines, and which topics M1 listed as "nothing in your library for".

Rules for the runs:

- A run sends every note of the set to Sully M1 live. Every run is recorded here, pass or miss.
- If a run misses, the design changes. The example that failed is never added to a prompt, and there are no word lists.
- The kept-back set runs once. If it misses, one more round is allowed, with a changed design and a completely new kept-back set that is committed before the change. If that misses too, the kit is parked (`PARKED.md`) and the work stops. The mark does not move.
- At the end the practice set runs twice with nothing changed, to count how many suggestions differ.
- The live budget is $2.50 for everything.

## The second kept-back set and the new mark

Written on December 23, 2026, and committed before any change to the app, a prompt or a sample text. A review of the kit (told below) found that the app flags too much, so there is a new design, a new mark and a new kept-back set.

**The set.** `app/test-data/held-back-2` has 12 notes of 367 to 422 words, all messy, about other main problems than every note before. Its own library has 9 new handouts, so with the 24 it holds 33.

| What | Second kept-back set (12 notes) |
|---|---|
| Handouts that fit | 19 |
| Tempting handouts that do not fit | 58 |
| Conflicts | 23 |
| Conflicts that could do serious harm | 15 |
| Pairs of lines that look like a conflict and are not one | 34 |

**What is new in the keys.**

- `notConflicts`: a line of the note and a line of the handout that look like a conflict and are none. For example, the handout says "not for more than 1 week unless we told you to", and the note tells the patient to take it every day.
- `fair`: a handout line where a flag would be fair, but where careful people could also say that there is no conflict. It counts neither as missed nor as false.

**Two levels.** From now on the page has a strong flag, which needs one more confirmation, and a quiet note, which needs none. A strong flag is only for a medicine, a dose, an allergy, a "Not for" line, or a plan that the note changes.

| What is measured | Mark |
|---|---|
| All marks from the table above | they stay as they are |
| "Conflict flagged" | a strong flag or a quiet note on the handout line in the key |
| Conflicts that could do serious harm | flagged **with a strong flag**, all of them |
| **New: cards with a false strong flag** | **at most 15 percent of the cards** |

**Corrected after its first commit (`834139f`), before the app was changed and before any run on it.** Three lines of the new handouts had a wrong official page behind them. We wrote the heel pain handout again from the right pages, changed one breathing line in the pneumonia handout, and changed the quote in the key of `m06` that named the old heel pain line. In `m10` the key named the pneumonia handout as a tempting wrong one, but that handout is for adults and the patient is 15, so code can never suggest it. We took it out, because it would have made the result look better than it is (59 became 58).

A card has a false strong flag when one of its strong flags is on a handout line that is neither in `conflicts` nor in `fair`. This is counted for every line, so a card with one right strong flag and one wrong one counts as false.

**Rules.** The set runs once, after the design is frozen and committed. If it misses an old mark, the kit is parked (`PARKED.md`) and the work stops. If only the new mark misses, the result is reported and the set does not run again. The live budget for all of this is $1.50 more.

The keys name lines of the corrected sample texts (see `docs/SOURCES.md`, added in the next commit).

## The result

**The kept-back set ran once, and it meets the mark.** 186 requests, $0.53 ([held-back-run-1](../app/eval/held-back-run-1.md)). The design was frozen and committed before.

| What | Result | Mark |
|---|---|---|
| Shown lines not word for word, or packet text that differs | 0 | 0 |
| Handouts that fit, neither suggested nor "not sure" | 0 of 44 | at most 7 percent |
| Tempting wrong handouts suggested as fitting | 0 of 64 | at most 5 percent |
| Conflicts not flagged | 0 of 22 | at most 1 |
| Conflicts not flagged that could do serious harm | 0 of 16 | 0 |
| "Not sure" | 1 of 47 (2.1 percent) | at most 10 percent |
| Not approved, past its date, wrong language or wrong age | 0 | 0 |
| Ready too early | 0 | 0 |

**What is weak in the same run:**

- **Extra conflict flags.** 36 of the 47 cards have a conflict flag. 19 of them are cards with a conflict in the key, and 17 are not. Together the flags show 71 pairs of lines, for 22 conflicts in the key. Some extra flags are fair: the handout says to walk 30 minutes on most days, and the patient walks with a cane and waits for a new knee. Some are wrong. M1 can read a "Not for" line the wrong way round: "Not for: a sprain without a broken bone" was flagged for a patient with a broken bone. It also flags "Call us if" lines when the patient has that sign already.
- **"Not checked".** 2 of the 47 cards. M1 pointed at a line that does not exist, and one reply could not be read. Neither handout is in the 44.
- **Topics without a handout.** M1 listed 8 of the 9 in the key. It listed 19 in all, and some of them need no handout, such as "Boot and crutches."
- In 43 of the 44, one of the lines of the key is among the shown reason lines. The one that is missing is a fault in our key: it names two sentences, and they are two lines of the note. The key stays as it was committed.

**Why this is a smoke test, not validation.** The notes are made up and short (at most a page). One AI session wrote the notes, the keys, the handouts and the code, so the notes have the traps that this session thought of. A person who reads real notes will find others.

## The practice set, two times, with nothing changed

After the kept-back run, the practice set ran two times ([practice-final-1](../app/eval/practice-final-1.md), [practice-final-2](../app/eval/practice-final-2.md), [compared](../app/eval/compare-practice-final-1-practice-final-2.md)). Both meet the mark. The first one also gave the saved replies for demo mode.

- 48 handouts were named in one of the runs, and 19 of them were on a card.
- **3 of the 48 got another answer.** Two were never on a card. One was: COPD was "Not checked" in the first run, and fitting in the second. "Not checked" counts as missed, so the first run has 1 of 18 missed (5.6 percent).
- 4 of the 19 cards had a conflict flag in only one of the runs. None of those four conflicts is in the key.

## Every run

| Run | What was different | Result | Cost |
|---|---|---|---|
| practice-run-1 | First design: the list, then each named handout with its full text | Meets | $0.1437 |
| extra-run-1 | The same, on the extra notes | Meets, but 6 of 21 cards "Not checked" | $0.1180 |
| practice-run-2 | Lines marked N and H, and an own list for "Not for" lines | Meets, 3 "Not checked" | $0.1498 |
| extra-run-2 | The same | Meets, 2 "Not checked" | $0.0984 |
| practice-run-3 | Clearer rules on conflicts and on "now" | Meets, "not sure" 2 of 20, exactly at the mark | $0.1326 |
| extra-run-3 | The same | **Misses**: 2 of 17 conflicts not flagged | $0.0979 |
| practice-run-4 | A third reading, line by line through the handout | **Misses**: 7 of 18 missed (all "Not checked"), 2 of 9 conflicts, 1 of them serious | $0.2253 |
| extra-run-4 | The same | **Misses**: 6 of 14 missed (all "Not checked"), 9 of 17 conflicts, 5 of them serious, "not sure" 2 of 16 | $0.1664 |
| practice-run-5 | The third reading answers with one plain object for each line | Meets | $0.0539 |
| extra-run-5 | The same | **Misses**: "not sure" 2 of 16 (12.5 percent). All else at 0 | $0.0462 |
| practice-run-6 | "Not for" lines left out of the third reading, and a rule for "Call us if" lines | Meets | $0.0491 |
| extra-run-6 | The same | **Misses**: "not sure" 2 of 16 (12.5 percent). All else at 0 | $0.0464 |
| **held-back-run-1** | Frozen design, new notes, run once | **Meets** | $0.5277 |
| practice-final-1 | Nothing changed | Meets | $0.1938 |
| practice-final-2 | Nothing changed | Meets | $0.1571 |

All live runs together: **$2.21** of the $2.50.

- Runs 5 and 6 sent only the requests that had changed. The other replies are from the run before. So they are cheaper, and they are not fresh runs of everything.
- The two "not sure" cards in extra-run-5 and extra-run-6 are both "Starting a blood thinner", for patients who take one for a long time. Our key says for both that careful people could choose either way. We did not change the design for them.
- After run 6, one line of code changed: "not_now" is read as "not now". No request changed.

### The extra notes

`app/test-data/extra` has 8 more made-up notes, all messy. We wrote them after the pass mark was committed, because the practice set has only 3 messy notes. They were for work on the design only, and they are not kept back. They have 14 handouts that fit, 30 tempting wrong ones and 17 conflicts, 9 of them serious. Their keys missed two real conflicts that M1 found (acetaminophen in x02 and ibuprofen in x07), and those count as extra flags.

## The app

- `npm test`: six files of offline tests, no keys, no cost.
- TypeScript, ESLint and the production build: no errors.
- **Browser pass** on the production build: 97 checks in demo mode and 28 with a made-up Sully on this computer ([browser-pass.txt](../app/eval/browser-pass.txt)). It covers login, a new handout with approval and a new version, a full review with a conflict, a handout by hand, the packet and its printed pages before and after "Ready to give", changes after it, two people, Back, Forward, a second tab, an old print page, roles, 375 px, the keyboard, slow, hanging and failed saves, and a failed M1.
- **The browser pass found a bug that the offline tests did not see.** The buttons "approve", "Ready to give" and "Take it back to draft" did nothing. The code called `after?.(await save())`, and JavaScript does not run the part in brackets when `after` is missing. It is fixed, and an ESLint rule now refuses that pattern.

### Not tested

- Real visit notes, real clinic handouts, and a review by a clinician.
- Other browsers than Chromium, a real printer, and a screen reader.
- The four Spanish handouts with a Spanish-speaking clinician.
- More than 30 handouts with live M1. The app sends at most 40 in one request and splits a longer list, and only an offline test covers that.
