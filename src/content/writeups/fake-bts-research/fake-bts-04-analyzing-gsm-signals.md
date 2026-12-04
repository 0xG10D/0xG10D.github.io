---
slug: "fake-bts-04-analyzing-gsm-signals"
event: "fake-bts-research"
title: "Investigating Fake Base Stations, Part 4: Analyzing GSM Signals"
summary: "Cross-checking an SDR scanner, the Android telephony API and the BSC against each other: where they agree, where Android drops fields, and what actually counts as evidence."
date: 2026-11-30
tags:
  - gsm
  - arfcn
  - android-telephony
  - gr-gsm
  - signal-analysis
  - cellshield
category: "research"
difficulty: "info"
platform: "research"
draft: false
boxImage: "/images/writeups/fake-bts-04-analyzing-gsm-signals/cover-part-04.webp"
---

> **Part 4 of 6** · Previous: [[fake-bts-03-building-a-gsm-research-lab|Building a GSM Research Lab]] · Next: [[fake-bts-05-detecting-fake-bts|Detecting Fake BTS]]

Everything in this post comes from live RF on 21 and 22 Nov. For real operator cells I've masked part of the LAC and Cell ID (`200xx`). A full cell identity plus a date can be looked up in public cell databases, and that would put my lab on a map.

## Channel numbers, decoded

Four channel numbers turn up in this series. Here's where they sit:

![[arfcn-band-map.svg]]

3GPP TS 45.005 gives the uplink frequency for each band, and the downlink is a fixed offset above it:

| ARFCN | Band | Uplink | Downlink |
|---|---|---|---|
| 1004 | E-GSM 900 | 890 + 0.2 × (1004 − 1024) = 886.0 MHz | + 45 = **931.0 MHz** |
| 1017 | E-GSM 900 | 890 + 0.2 × (1017 − 1024) = 888.6 MHz | + 45 = **933.6 MHz** |
| 512 | DCS1800 | 1710.2 + 0.2 × (512 − 512) = 1710.2 MHz | + 95 = **1805.2 MHz** |
| 871 | DCS1800 | 1710.2 + 0.2 × (871 − 512) = 1782.0 MHz | + 95 = **1877.0 MHz** |

The scanner printed 931.0, 933.6 and 1805.2 MHz, so its mapping agrees with the spec. One trap if you're reading raw logs: ARFCN 512–810 is also used by PCS1900. An ARFCN on its own doesn't tell you the band. You also need to know which band the scanner was told to search.

## Real cells: does the phone see what the SDR sees? (21 Nov)

The LimeSDR baseline ran for about 75 minutes. Alongside it, a small `adb` script tapped "Run safety scan" in the app every two minutes and logged the status line. The phone was camped on LTE, so its GSM rows were all neighbours, not the serving cell.

| Cell | SDR (13 passes) | Phone (32 sessions) | Phone RSSI |
|---|---|---|---|
| ARFCN 1004 · 502/13 · LAC 200xx · CI 289xx | 11 / 13 | 31 / 32, same MCC/MNC/LAC/CI/ARFCN | −75 to −93 dBm |
| ARFCN 1017 · 502/13 · LAC 220xx · CI 147xx | 13 / 13 | 31 / 32, same MCC/MNC/LAC/CI/ARFCN | |

Both cells the SDR decoded were in the phone's neighbour list with exactly the same identity and channel. The phone also listed 12 more GSM cells (ARFCN 1000–1003 and 1018–1023) that the SDR never decoded, mostly at −87 to −97 dBm. A phone modem is a far better GSM receiver than an SDR on a generic antenna, so that didn't surprise me.

What this cross-check can't tell you:

- `grgsm_scanner` doesn't print BSIC, so BSIC was never compared against the SDR at all.
- The SDR's `Pwr` is relative, so signal strength can't be compared between the two devices.
- The laptop clock ran about 7 seconds ahead of the Windows workstation. Both were NTP-synced, but the matching was done by session window, not by the second.

## The lab cell: four views of one cell (22 Nov)

This is the screen the app showed at 13:21 local time while the phone was camped on the lab cell:

![[lab-cell-verdict.png]]

The lab cell is the one place I had more than two observers, so here's what each of them reported side by side:

![[three-observers.svg]]

**The BSC** knows the truth, because it's the config: CI 1, LAC 1, BSIC 63, ARFCN 512, empty neighbour list.

**The HackRF**, in its one good debug run (Part 2):

```text
ARFCN:  512, Freq: 1805.2M, CID:     1, LAC:     1, MCC:   1, MNC:   1, Pwr: -24
```

**The Android OS.** `dumpsys telephony.registry` for the attached SIM:

```text
CellIdentityGsm:{ mLac=1 mCid=1 mArfcn=2147483647 mBsic=0xffffffff mMcc=null mMnc=01 mAlphaLong=00101 mAlphaShort=00101}
```

This is an OPPO CPH1989 on Android 9, and it shows the classic vendor problem. `2147483647` is `Integer.MAX_VALUE`, which is Android's way of saying "unavailable". `0xffffffff` means the same for BSIC. MCC comes out as `null`, even though `00101` is printed right next to it.

**The CellShield app.** The row the backend stored for this cell has MCC 001, MNC 01, LAC 1, CI 1, ARFCN 512, BSIC 63 and −51 dBm. Field for field, that matches the config. That comes from the session's results file, written from a read-only backend query. I haven't re-run the query for this post. I also can't yet explain why the app got an ARFCN and BSIC when `dumpsys` didn't show them. `dumpsys` and `getAllCellInfo()` go through different code paths, and Android 9 vendors fill them in differently, but I haven't traced it properly.

The phone's other SIM stayed on its normal LTE operator the whole time. Each scan therefore had exactly one GSM row (the lab cell) and one LTE row, which is why the screen says "2 cell(s) observed, 2 registered".

## The signal tells its own story

| | Real GSM cells (21 Nov) | Lab cell (22 Nov) |
|---|---|---|
| Phone RSSI | −75 to −97 dBm | **−51 dBm** |
| GSM neighbours reported | 14 distinct over the session | **0** |
| PLMN | 502/13 | **001/01** |

The lab cell was much louder than any real GSM cell nearby, and it advertised no neighbours. Both make sense for one test cell a few metres from the phone. Both are also exactly what a fake base station tends to look like. That overlap is where two of the rules in Part 5 come from, and also where their false positives come from, since a phone standing next to a real mast is loud too.

## Proving the phone actually attached

Seeing a cell isn't the same as being on it. The evidence that the phone actually attached:

- The OsmoMSC subscriber list showed the phone attached on LAC/CI 1/1, and a test SMS sent from the lab core arrived on the phone. I have this as a screenshot, but it isn't in the shared evidence set because it shows subscriber identifiers. A redacted copy is on my to-do list for this series.
- Android listed the lab cell as the registered cell for that SIM.

The BSC logs were at `notice` level, so the attach isn't in them. Next time `mm` and `rr` logging go up for the session, and get redacted before anything leaves the laptop.

## What I deliberately didn't look at

There was no control-channel or traffic decoding in the guarded sessions. The guard refuses `grgsm_livemon`, `grgsm_decode` and GSMTAP output on purpose, because on a real network the paging channel is full of other people's identities, and you don't need them to identify a cell.

[[fake-bts-05-detecting-fake-bts|Part 5]] turns these observations into detection rules, and looks hard at what Android simply won't tell you.

### References

- 3GPP TS 45.005, Radio transmission and reception, clause 2
- Android `CellIdentityGsm` and `CellInfo` reference, developer.android.com
