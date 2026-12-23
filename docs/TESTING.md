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
