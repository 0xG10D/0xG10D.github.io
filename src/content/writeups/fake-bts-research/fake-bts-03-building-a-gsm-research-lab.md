---
slug: "fake-bts-03-building-a-gsm-research-lab"
event: "fake-bts-research"
title: "Investigating Fake Base Stations, Part 3: Building a GSM Research Lab"
summary: "What a controlled GSM lab session recorded, how I handled the evidence, and what the setup could establish."
date: 2026-11-30
tags:
  - osmocom
  - gsm
  - limesdr
  - lab-setup
  - rf-safety
  - cellshield
category: "research"
difficulty: "info"
platform: "research"
draft: false
boxImage: "/images/writeups/fake-bts-03-building-a-gsm-research-lab/cover-part-03.webp"
---

> **Part 3 of 6** · [Previous: Exploring SDR Hardware](/writeups/fake-bts-02-exploring-sdr-hardware/) · [Next: Analyzing GSM Signals](/writeups/fake-bts-04-analyzing-gsm-signals/)

I ran one GSM lab session with a designated test handset and my supervisor's authorization. The lab records gave me a point of comparison for what the handset and the separate SDR reported in Part 4.

## Lab scope

I kept receive-only sessions separate from the transmit test. I used a designated test network identity and tested real-operator scenarios offline. [Part 6](/writeups/fake-bts-06-cellshield-results-and-limitations/) has the offline results.

## Evidence handling

Every session ended up as three things:

- The raw capture on the lab laptop.
- A sanitized copy with subscriber and device identifiers removed and a SHA-256 manifest.
- An archive with its SHA-256 recorded in the session results.

While writing this series I re-checked one of those hashes, the HackRF debug log from Part 2. It matched.

## Limits of the lab

I recorded one test handset. I did not use RF shielding or measure radiated power or coverage. The session results record supervisor authorization. The evidence set contains no written spectrum authorization reference. These limits matter when interpreting the observations from this setup.

[Part 4](/writeups/fake-bts-04-analyzing-gsm-signals/) puts the SDR, the phone, and the lab records side by side and checks where they agree.
