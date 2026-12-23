# Testing the Patient Education Handouts Kit

**Read this first.** AI sessions wrote the handouts, the notes, the code and the answer keys. No clinician and no outside person has reviewed them. The handouts are sample text. A clinic must replace them with its own approved handouts before real use.

**In short.** The last kept-back run (12 notes, run once) met every mark but one: 6 of 23 cards had a false strong flag, and the mark is 15 percent. We did not run the set again and did not move the mark.

**Texts changed after that run.** After the last kept-back run we corrected more safety lines in the sample handouts. The numbers here are from the texts of commit c82da6c. We did not run the kept-back sets again. See [the third text check](#the-third-text-check).

## The three tests, side by side

| | Mark | First kept-back run | Review | **Second kept-back run** |
|---|---|---|---|---|
| Notes | | 16 | 12 | **12** |
| Shown lines not word for word, or packet text that differs | 0 | 0 | 0 | **0** |
| Handouts that fit, neither suggested nor "not sure" | at most 7 percent | 0 of 44 | 0 of 17 | **0 of 19** |
| Tempting wrong handouts suggested as fitting | at most 5 percent | 0 of 64 | 0 of 58 | **0 of 58** |
| Conflicts not flagged | at most 1 | 0 of 22 | 1 of 28 | **0 of 23** |
| Conflicts not flagged that could do serious harm | 0 | 0 of 16 | **1 of 17, missed** | **0 of 15** |
| "Not sure" | at most 10 percent | 1 of 47 (2.1 percent) | 2 of 22 (9.1 percent) | **1 of 23 (4.3 percent)** |
| Not approved, past its date, wrong language or wrong age | 0 | 0 | 0 | **0** |
| Ready too early | 0 | 0 | 0 | **0** |
| Cards with a false strong flag | at most 15 percent, new | no such count | no such count | **6 of 23 (26.1 percent), missed** |
| Cards with a flag that needs a confirmation, and no conflict in the key | none | 17 of 47 | 4 of 22 | **3 of 23** |
| Pairs of lines that are flagged | none | 71 | 53 | **33 strong, 24 quiet** |
| "Not checked" cards | none | 2 | 1 | **2** |
| Topics without a handout: listed from the line in the key, and listed in all | none | 8 of 9, 19 | 4 of 8, 36 | **5 of 9, 16** |
| Requests and cost | | 186, $0.53 | 112, $0.35 | **143, $0.45** |

- **The first two columns are the first design**, with the sample texts and keys of commit `bd446a5` and one level of flags. The last column is the new design, with the texts of commit `c82da6c`. Each column has other notes, so a difference can come from the notes too.
- **The review** was done by another AI session with 12 notes of its own. Its files are not in this repo. It is not a clinical review.
- In the last column, a conflict counts as flagged with a strong flag or a quiet note, and a serious one only with a strong flag.

### What the review found, and what we changed

- **Sample texts.** Some lines could do harm, for example "Call us" where an official page says emergency care, and the number of days to stop a blood thinner. An AI session then compared every line with an official page and took out what no page supports ([SOURCES.md](SOURCES.md)). This is not a clinical review. It did not find everything: see [the third text check](#the-third-text-check).
- **A missed serious conflict.** The note had a hard limit of 2,000 mg of acetaminophen a day, and the handout said to take it by the label.
- **A reply that contradicts itself was shown as "nothing found".** M1 lists the problems of the note first, and the code never read that list. Now the list is required, compared with the answers and shown.
- **Too many flags.** About 12 of the 53 pairs were plainly wrong, 5 of them under "Call us". Now there are two levels, and those lines are never a conflict.
- **"For a man".** The README said that the first kept-back run flagged "Not for: high blood pressure in pregnancy" for a man. That flag is real, but it is from the practice runs ([practice-final-1](../app/eval/practice-final-1.md), note 04). The README now has an example from the run that it names.
- **Smaller faults in the app:** no warning when the age changed during a reading, no message after a server restart, an open print page that printed an old state, and a handout added by hand that did not say that nobody compared it.

## The third text check

After the last kept-back run, another AI session compared the sample handouts with the official pages again. It found lines that put an emergency sign too low, or left it out. For example, a new rash with a fever in a child was under "Call us right away", and the page says 911.

- **Texts.** We corrected what it found. Then we went over every handout and asked which emergency signs its pages list that our text lacked or put lower. The answer for each handout is in [SOURCES.md](SOURCES.md#emergency-signs-page-by-page). Six handouts are now longer than 300 words (up to 350), because we did not leave out a sign to keep a text short. This is not a clinical review.
- **Keys.** One quote had to change: `m06` names the heel pain line about ibuprofen and an ulcer, and that line has new words. All other quotes still name a line that did not change, also in practice notes 03 and 04, and in `k08`. No other part of a key changed, and all counts are the same.
- **App.** No prompt changed. Three things did:
  - When M1 named a handout for a problem that is "unclear" and then answered "no" for it, the code let it pass. Now that is a contradiction too, and the handout is "Not checked". We looked for this in the kept replies of the second kept-back run, the last extra run and the new practice run: it is in none of them, so it changes none of those results.
  - The page said "M1 did not point at any handout" also when M1 did and code took the handout away for its language or age. Now it says so.
  - The page said the same when M1 read problems but named no handout for them. Now it says that.
- **The last corrections.** A recheck of the corrected texts found a few more lines, for example a stiff neck that was 911 in one handout and lower in another. We corrected them, and compared the same sign over all handouts ([SOURCES.md](SOURCES.md#the-same-sign-the-same-level) lists the differences that stay). No key changed. The page also has a new sentence for the case that M1 named a handout for a problem, but both readings say that it is not for this patient now.
- **A new practice run.** Demo mode finds its saved replies by the whole request, so the practice notes ran once more, live ([practice3-run-1](../app/eval/practice3-run-1.md)). It misses the mark for false strong flags (4 of 21 cards, 19.0 percent) and meets every other one. One tempting handout was shown as fitting: "Starting a blood thinner", in note 05, for a patient who has taken one since 2023. In the run before, the same card was "not sure". One card is "Not checked".
- **The changed requests, sent again.** After the last corrections, 15 of the 99 requests were new. Only those were sent, one time, and the other 84 replies are from the run before ([practice3-run-2](../app/eval/practice3-run-2.md)). It meets every mark: false strong flags on 3 of 22 cards (13.6 percent), the same wrong handout shown as fitting (1 of 32), "not sure" 1 of 22, and 2 "Not checked" cards. The change is one card: M1 now gave a quiet note for a "Not for" line of the strep throat handout. **This is no proof that the app got better.** It is one card, on notes that we used for the work, and mostly old replies. The kept-back result (6 of 23) is the one that counts.

## The first pass mark

Written on December 23, 2026, and committed with the handouts, the notes and the answer keys before any app code.

The library has 24 sample handouts (20 in English, 4 in Spanish). There are 10 notes for practice, and 16 more notes that are kept back and run once, at the end. The kept-back notes are new texts with other wording. Their library has 6 more handouts, so it holds 30. In both sets the library also holds 2 handouts that may never be shown: one is past its review date, and one is not approved.

| What | Practice (10 notes) | Kept back (16 notes) |
|---|---|---|
| Handouts that fit | 18 | 44 |
| Tempting handouts that do not fit | 32 | 64 |
| Conflicts between a handout that fits and the note | 9 | 22 |
| Conflicts that could do serious harm | 7 | 16 |
| Messy notes | 3 | 9 |

These are the numbers of the first keys (commit `bd446a5`). When the sample texts were corrected, some lines that made a conflict went away. The keys in the repo now have 5 conflicts for practice (4 serious) and 14 for the first kept-back set (11 serious). Handouts that fit and tempting ones did not change.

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

## The second kept-back run

**It ran once, after the design was frozen and committed (`5185d34`). It misses the new mark and meets every other one** ([held-back-2-run-1](../app/eval/held-back-2-run-1.md)). The rule above says what follows: report it, and do not run the set again. We changed nothing in the prompts after it.

The six cards with a false strong flag, and how we read them after the run:

| Note, handout | The flagged line, and the note | Our reading |
|---|---|---|
| m02, fever in adults | "Drink plenty of fluids", and a limit of 1 liter a day | A real difference. Our key does not have it |
| m02, high cholesterol | A glass of grapefruit juice is fine for most people, and the same limit | Weak |
| m03, eczema | "Take short, cool baths or showers", and the patient likes very hot showers | Wrong: this is why the patient needs the handout |
| m06, heel pain | Two more lines about stretching, and "No stretching of the calf or the foot for 6 weeks" | A real difference. Our key does not have these two lines |
| m07, acid reflux | Do not lie down after a meal, cut down on coffee, and what the patient does now or a planned nap | Wrong |
| m10, asthma | Two lines about the quick-relief inhaler, and "Albuterol is finished, do not refill" | The first is a real difference that our key does not have, the second is weak |

This reading is by the AI session that wrote the key, after it saw the result. So it changes no number: the result stays 6 of 23.

**What else is in the run:**

- 18 of the 23 cards have a strong flag. The notes were written with many conflicts, so this is more than a clinic would see.
- Of the 34 pairs that look like a conflict and are none, 1 got a strong flag, 6 a quiet note, and 27 nothing.
- 2 cards are "Not checked". The first reading said "not now", and in the second one M1 counted another number of conflicts than it named. Neither handout is in the 19.
- The script counts 5 of the 9 topics in the key. It counts a topic only when M1 took it from the line that the key names. M1 also listed the inflamed heart muscle (m12, "myocarditis"), but from another line, so by name it is 6 of 9. It did not list pregnancy, an enlarged prostate, and Crohn's disease with a narrow bowel. So "Nothing in your library for" is not a full list. In the review the same rule left out heart failure: 4 of 8 by the script, 5 of 8 by name.
- In 19 of 19, a line of the key is among the shown reason lines.

**Why this is a smoke test, not validation.** AI sessions wrote the notes, the keys, the handouts and the code. Real notes have other traps.

## The first kept-back run

This is the first design, with the older sample texts and keys.

**The set ran once, and it meets the marks of that time.** 186 requests, $0.53 ([held-back-run-1](../app/eval/held-back-run-1.md)). The design was frozen and committed before.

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

This too is the first design. We did not repeat it with the new one. After the first kept-back run, the practice set ran two times ([practice-final-1](../app/eval/practice-final-1.md), [practice-final-2](../app/eval/practice-final-2.md), [compared](../app/eval/compare-practice-final-1-practice-final-2.md)). Both meet the mark. The first one also gave the saved replies for demo mode at that time.

- 48 handouts were named in one of the runs, and 19 of them were on a card.
- **3 of the 48 got another answer.** Two were never on a card. One was: COPD was "Not checked" in the first run, and fitting in the second. "Not checked" counts as missed, so the first run has 1 of 18 missed (5.6 percent).
- 4 of the 19 cards had a conflict flag in only one of the runs. None of those four conflicts is in the key.

## Every run of the first design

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

All live runs of the first design together: **$2.21** of the $2.50.

- Runs 5 and 6 sent only the requests that had changed. The other replies are from the run before. So they are cheaper, and they are not fresh runs of everything.
- The two "not sure" cards in extra-run-5 and extra-run-6 are both "Starting a blood thinner", for patients who take one for a long time. Our key says for both that careful people could choose either way. We did not change the design for them.
- After run 6, one line of code changed: "not_now" is read as "not now". No request changed.

### The extra notes

`app/test-data/extra` has 8 more made-up notes, all messy. We wrote them after the pass mark was committed, because the practice set has only 3 messy notes. They were for work on the design only, and they are not kept back. They have 14 handouts that fit, 30 tempting wrong ones and 17 conflicts, 9 of them serious. Their keys missed two real conflicts that M1 found (acetaminophen in x02 and ibuprofen in x07), and those count as extra flags.

## Every run of the new design

All of these are with the corrected sample texts and keys. "False" is the number of cards with a false strong flag. "Meets" and "Misses" are for all marks, the new one too.

| Run | What was different | Result | Cost |
|---|---|---|---|
| practice2-run-1 | The list of problems is required, and a fourth reading sorts the flags | **Misses**: 4 of 18 missed, 2 of 5 conflicts, 1 of them serious, "not sure" 2 of 18. False 2 of 18 | $0.1857 |
| practice2-run-2 | The first reading marks lines N and handouts H, because M1 mixed their numbers | **Misses**: false 4 of 21 | $0.1727 |
| practice2-run-3 | The fourth reading first says what the note orders | Meets: false 3 of 21 | $0.0232 |
| extra2-run-1 | The same | **Misses**: false 5 of 17, "not sure" 2 of 17 | $0.1832 |
| practice2-run-4 | "Not for" lines are asked as a question, and the two lists of the first reading must agree | **Misses**: false 4 of 21 | $0.0634 |
| extra2-run-2 | The same | **Misses**: false 5 of 17, "not sure" 2 of 17 | $0.0529 |
| practice2-run-5 | The fourth reading says if a line only tells the patient to ask first | Meets: false 2 of 21 | $0.0221 |
| extra2-run-3 | The same | **Misses**: false 3 of 17, "not sure" 2 of 17 | $0.0265 |
| practice2-run-6 | "Not for" lines have their own two answers | **Misses**: false 5 of 21 | $0.0223 |
| extra2-run-4 | The same | **Misses**: false 5 of 17, "not sure" 2 of 17 | $0.0216 |
| practice2-run-7 | Clearer words for those two answers | **Misses**: false 4 of 21 | $0.0184 |
| extra2-run-5 | The same | **Misses**: false 4 of 17, "not sure" 2 of 17 | $0.0211 |
| practice2-run-8 | Clearer words for "ask first" | **Misses**: false 4 of 21 | $0.0230 |
| extra2-run-6 | The same | **Misses**: false 4 of 17, "not sure" 2 of 17 | $0.0243 |
| practice2-run-9 | The list of problems names only a handout for the step where the patient is | **Misses**: false 4 of 21 | $0.0487 |
| extra2-run-7 | The same | **Misses**: false 3 of 15 (20 percent). All else met | $0.0381 |
| practice2-final | Nothing changed. The replies of run 9, saved for demo mode at that time | **Misses**: false 4 of 21 (19 percent). All else met | $0 |
| **held-back-2-run-1** | Frozen design, new notes, run once | **Misses**: false 6 of 23 (26.1 percent). All else met | $0.4545 |
| practice3-run-1 | The same prompts, with the texts of the third check | **Misses**: false 4 of 21 (19 percent). All else met | $0.2353 |
| practice3-run-2 | The last corrections. Only the 15 changed requests were sent. Its replies are saved for demo mode | Meets: false 3 of 22 (13.6 percent) | $0.0431 |

The live runs of the new design up to the kept-back run: **$1.40** of the $1.50. The two practice runs after it had their own budgets of $0.40 and $0.30.

- **The design was frozen while it missed the new mark on both sets for the work.** The words of the fourth reading moved the number up and down (2 to 5 of 21), so more changes of words did not help, and the budget was at its end. The result on the kept-back set is no surprise.
- Runs 3 to 9 on the practice notes and runs 2 to 7 on the extra notes sent only the requests that had changed. The other replies are from the run before.
- After the kept-back run we changed two short texts on the pages, and later what the third text check found. No prompt changed.

## The app

- `npm test`: six files of offline tests, no keys, no cost.
- TypeScript, ESLint and the production build: no errors.
- **Browser pass** on the production build: 106 checks in demo mode and 38 with a made-up Sully on this computer ([browser-pass.txt](../app/eval/browser-pass.txt)). It covers login, a new handout with approval and a new version, a full review with a conflict, a quiet note, a handout by hand and its comparison with the note, the age changed and the server restarted during a reading, the packet and its printed pages before and after "Ready to give", changes after it, two people, Back, Forward, a second tab, an old print page, roles, 375 px, the keyboard, slow, hanging and failed saves, a failed M1, and what the page says when no card is left.
- **The first browser pass found a bug that the offline tests did not see.** The buttons "approve", "Ready to give" and "Take it back to draft" did nothing. The code called `after?.(await save())`, and JavaScript does not run the part in brackets when `after` is missing. It is fixed, and an ESLint rule now refuses that pattern.

### Not tested

- Real visit notes, real clinic handouts, and a review by a clinician.
- Other browsers than Chromium, a real printer, and a screen reader.
- The four Spanish handouts with a Spanish-speaking clinician.
- More than 33 handouts with live M1. The app sends at most 40 in one request and splits a longer list, and only an offline test covers that.
