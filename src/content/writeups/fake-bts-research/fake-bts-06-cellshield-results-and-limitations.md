---
slug: "fake-bts-06-cellshield-results-and-limitations"
event: "fake-bts-research"
title: "Investigating Fake Base Stations, Part 6: CellShield 2.0 Results, False Positives and Limitations"
summary: "A live RF baseline, lab detections, a live miss and its fix, offline spoofing replays, and the false positives that came from the phone itself. What CellShield 2.0 can and can't claim."
date: 2026-11-30
tags:
  - cellshield
  - fake-bts
  - false-positives
  - evaluation
  - detection-engineering
  - research
category: "research"
difficulty: "info"
platform: "research"
draft: false
boxImage: "/images/writeups/fake-bts-06-cellshield-results-and-limitations/cover-part-06.webp"
---

> **Part 6 of 6** · Previous: [[fake-bts-05-detecting-fake-bts|Detecting Fake BTS]] · Start: [[fake-bts-01-understanding-fake-bts|Understanding Fake BTS]]

The most useful habit I picked up in this project was tagging every number with where it came from. There are three kinds in this post, and they aren't interchangeable:

| Type | Meaning | Here |
|---|---|---|
| **Live RF** | A real phone scanned real or lab signals and the production backend scored it | 21 Nov baseline, 22 Nov and 30 Nov lab cell |
| **Offline replay** | Synthetic or recorded payloads run through the production SQL in a local PostgreSQL, md5-checked first | Spoofing cases S1–S7, the 78 labelled cases |
| **Synthetic demo** | Fixture data on a local stack, for presentations | The FYP demo. Not used as evidence anywhere in this series. |

![[project-timeline.svg]]

## Live RF

**21 Nov: real cells, no lab transmitter.** 32 scan sessions over about 100 minutes, and 301 rows scored. All of them were Low, the highest score was 20, and there were zero alerts. The two cells the LimeSDR decoded were both in the trusted registry and both matched what the phone reported (Part 4). In one place, on one afternoon, the engine didn't cry wolf at an ordinary environment.

**22 Nov: the lab cell.** Four scans with the phone attached to `001/01`. Every one came out High 70 for the GSM row, with reasons `CELL_NOT_IN_TRUSTED_REGISTRY` and `OPERATOR_NETWORK_MISMATCH` and one alert per scan. The LTE row from the other SIM stayed at Low 20. On screen: "High risk / Suspicious indicators … This is not confirmation of a rogue BTS."

That felt like the result. It wasn't, quite.

**30 Nov: the same lab cell, missed.** Six scans between 07:45 and 07:46 UTC, and every one came back **Low 20**. This time the phone reported its own operator as `00101`. The cell's MCC and the "my operator" MCC agreed, so the mismatch rule had nothing to fire on.

Going back to 22 Nov, the envelope that day had carried the other SIM's operator, 502. That's the only reason those scans were High. The 22 Nov detection depended on which SIM the app picked as "my operator", not on anything about the cell.

The fix was `RESERVED_TEST_PLMN`, +50 for a serving cell on MCC 001 or 999. Before shipping it I ran a read-only query against production to see who it would affect. The only serving 001/999 rows ever stored were this lab cell: 36 rows, one account, 3 Nov to 30 Nov. On the 78 labelled cases, false positives didn't move, and High true positives went from 13 to 16. It went live on 30 Nov, and a rolled-back replay of the missed scan came back High 70 with one alert.

**The phone hasn't been re-scanned over the air since the fix.** That's the next test. And the rule only covers test network codes. It does nothing about a fake cell using a real operator's code, which is the threat that actually matters.

## Offline replay: what if the fake cell copies a real operator?

I never put a real operator's code on the air (Part 3 explains why), so these are synthetic payloads run against the production SQL. Two parity checks had to pass first: the real 22 Nov lab scan and the real 21 Nov baseline both had to reproduce their production results exactly. They did.

![[results-matrix.svg]]

| Case | The fake cell | Before | After COPIED-OPERATOR-01 |
|---|---|---|---|
| S1, S2, S5 | Real operator PLMN, made-up LAC/CI, loud, alone | Low 20 | **Medium 50** |
| S3, S6 | Full clone of a trusted cell, different ARFCN/BSIC | Low 0, "trusted match" | **Medium 50** |
| S4 | Real PLMN, made-up cell, advertises real neighbours | Low 20 | Low 20, **still missed** |
| S7 | Foreign PLMN 525/01 | High 70 | High 100 |

Before the change, a fake cell copying a Malaysian operator scored Low with no alert, and a full clone of a trusted cell got reported as trusted. That forced me to narrow the FYP claim. The lab result shows detection of a **test-network** cell, not of an IMSI catcher pretending to be your operator.

`ISOLATED_STRONG_CELL` and `RF_FINGERPRINT_MISMATCH` (Part 5) went to production on 22 Nov. They lift the copied cases to Medium, "worth a look", not High. S4 is the ceiling. A copy that also advertises real neighbours and isn't suspiciously loud slips past every rule. And a real phone scan after the deployment, seeing 10 real cells, stayed Low, which is what you want.

## Offline replay: the labelled set

Nobody has a labelled, real-world dataset of fake BTS sightings in Malaysia. So the engine was measured on 78 **synthetic** cases (50 benign, 28 anomalous), labelled by design rather than by field truth. A case counts as positive if the scan came out Medium or High (MH), or High only (H).

| Engine | Cases | Rule | TP | TN | FP | FN | Precision | Recall | FPR |
|---|---|---|---|---|---|---|---|---|---|
| 17 Nov body | 78 | MH | 18 | 44 | 6 | 10 | 75.0% | 64.3% | 12.0% |
| 17 Nov body | 78 | H | 13 | 49 | 1 | 15 | 92.9% | 46.4% | 2.0% |
| COPIED-OPERATOR-01 | 78 | MH | 20 | 44 | 6 | 8 | 76.9% | 71.4% | 12.0% |

Please read those as regression tests, not accuracy. The same person wrote the cases and the rules. The held-out split is only 24 cases, and none of them changed class with COPIED-OPERATOR-01. A better row in this table only shows a rule does what it was designed to do.

One integrity note, because it's in the records: the evaluation script was edited (a probe mode was added) 52 seconds after the frozen hashes were taken. A rerun reproduced every recorded per-case result, and the report discloses it.

## False positives: the phone did it

Every real false alarm in this project came from the phone, not from any base station.

**OPPO's made-up identities.** The test phone reports LTE neighbours with TAC 65535 and ECI 268435455 (all-ones). Early on the app passed these through as real cells, so the engine saw an unknown cell with an incomplete identity and scored it 35, Medium, with an alert. Now the server rejects all-ones identities on neighbours and the app cleans them up first, and the same rows score 15, Low. In one 14-day window there were 533 of those rows, all Low now.

**Dual SIM near a border.** Put SIM 1 on a Malaysian operator and SIM 2 roaming on a Singapore network, which is entirely normal near Johor. Android reports both serving cells as registered, but the envelope carries one operator. SIM 2's serving cell trips the MCC mismatch plus the registry miss: 70, High, an alert, and no attacker anywhere. The proposed fix sends every in-service PLMN and stops treating a match with any of them as a contradiction. Measured on the labelled set, one version (SERVING-PLMN-01) removed a benign false alarm from the held-out split but also lost a true positive, a test PLMN on one SIM of a dual-SIM phone. No net gain, so it didn't ship. **This false positive is still open.**

**National roaming.** The first mismatch rule compared MCC and MNC, so a phone on one Malaysian operator seeing a serving cell from another scored High. Narrowed to MCC only.

**Alert spam.** The four 22 Nov scans opened four separate alerts for the same cell in 15 minutes. It's not a false positive, but it's noise for whoever has to triage the queue. Grouping alerts by cell isn't done yet.

## Can claim, can't claim

![[claims-scorecard.svg]]

What CellShield 2.0 can say:

- In a controlled lab, with a test-network GSM cell, it rated that cell High on every scan on 22 Nov, and it rated the real cells around it Low with no alerts on 21 Nov.
- It reports suspicious indicators with reasons. It never says "rogue BTS".
- Its scoring is versioned and replayable offline, and every rule change was measured on live and synthetic cases before it shipped.

What it can't say:

- That it catches an IMSI catcher copying a real operator. The best case offline is Medium, the neighbour-advertising case is missed, and none of it was tested over the air.
- Any accuracy figure. There's no field-labelled data.
- That it works on other phones. It was one OPPO CPH1989 on Android 9, in one location, with one lab setup.
- That it has an independent RF capture of the lab cell, beyond one HackRF decode in an unguarded debug run (Part 2).
- That the 30 Nov fix works over the air. So far it's replay only.

## The method's own weak spots

1. Detection depends on the phone's idea of its own operator, and that's something the attacker can influence. 30 Nov proved it.
2. Android hides exactly the signals that matter most for 2G attacks.
3. The registry is a public dataset, so "not in the registry" is weak evidence.
4. The rules are hand-tuned on small numbers. The −55 dBm threshold exists to separate two labelled cases that were otherwise identical.
5. No shielded enclosure, which is why the realistic attack never went on air.

## What's next

- Re-scan the lab cell over the air with the 30 Nov rule live.
- Fix the HackRF buffer problem and get repeatable independent captures.
- Build a shielded setup and, with authorization, test a copied-operator cell over the air.
- Group alerts by cell, and give the three newest reason codes proper labels. The app and dashboard currently show them as "unknown indicator".
- Rename `confidence`, or replace it with something that actually is one.

If I had to put this project in one line: a phone-only detector can catch a careless fake cell and can't catch a careful one. The only way I found out where that line sits was to attack my own system and write down every time it lost.

Thanks again to CyberSecurity Malaysia and MyCERT for the chance to work on this, to Nadhirah (akak Nad), Ash and Ammar for the FYP handover that got me started, and to everyone who read all six parts.

### References

- P. Ney et al., "SeaGlass: Enabling City-Wide IMSI-Catcher Detection", PoPETs 2017(3)
- S. Park et al., "White-Stingray: Evaluating IMSI Catchers Detection Applications", USENIX WOOT 2017
- ITU-T E.212, test network codes 001 and 999
