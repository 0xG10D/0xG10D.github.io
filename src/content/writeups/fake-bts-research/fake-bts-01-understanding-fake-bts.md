---
slug: "fake-bts-01-understanding-fake-bts"
event: "fake-bts-research"
title: "Investigating Fake Base Stations, Part 1: Understanding Fake BTS"
summary: "How a GSM phone decides which cell to trust, why it can't check the network back, and what that leaves an Android app able to see. Part 1 of my CellShield 2.0 research series."
date: 2026-11-30
tags:
  - gsm
  - cellular-security
  - fake-bts
  - imsi-catcher
  - 3gpp
  - cellshield
category: "research"
difficulty: "info"
platform: "research"
draft: false
boxImage: "/images/writeups/fake-bts-01-understanding-fake-bts/cover-part-01.webp"
---

> **Part 1 of 6** · Next: [[fake-bts-02-exploring-sdr-hardware|Exploring SDR Hardware]]

In September 2025, MCMC and the police ran Op Pancing against a syndicate sending scam SMS through fake base stations, and found them modifying the kit to run from moving vehicles. On 19 January 2026, an MCMC team in Genting Highlands tracked down two vehicles carrying a fake base station and using it to push scam SMS at nearby phones. In February there was another in Johor Bahru, and in July another one there: a man driving around with fake BTS equipment in his car, sending phishing links. By mid-2026 MCMC said it had run five operations against these devices, three in Genting and two in Johor. Stories like that are why this project exists.

The project is **CellShield 2.0**: an Android app and a Supabase backend that look at the cells your phone can see and try to spot ones that don't belong. Over the last two months I ran a receive-only SDR survey, put up a tiny 2G test cell in a controlled lab, and replayed a pile of attack scenarios against the production scoring code. Some of it worked. Some of it failed in ways I didn't expect, and those failures turned out to be the most useful part.

This series is the write-up. Six posts, from protocol basics to the final numbers. CellShield had nothing to do with either MCMC case, by the way. It didn't catch them and was never near them.

This first post has no hardware in it. It's the GSM background that every later result leans on.

## Thank you, CSM and MyCERT

Before anything else: a big thank you to **CyberSecurity Malaysia (CSM)** and **MyCERT** for giving me the opportunity to research this side of security. Telco isn't an area most students get to touch, and this series wouldn't exist without that chance.

Shout out as well to **Nadhirah (akak Nad), Ash and Ammar**, whose past FYP project was handed over to me. I started from their work, not from zero.

![[mycert-visit-web.jpg]]

*At MyCERT, CyberSecurity Malaysia.*

## In the news

![[fake-bts-news-timeline.svg]]

This isn't a theoretical threat in Malaysia. A few of the reports, in English and Malay:

![[news-bernama-oppancing-wide.png]]

*Bernama, 6 Sep 2025. [Read the article](https://bernama.com/en/crime_courts/news.php?id=2464475)*

![[news-bernama-genting-wide.png]]

*Bernama, 31 Jan 2026. [Read the article](https://bernama.com/en/news.php?id=2518976)*

![[news-malaymail-jb-wide.png]]

*Malay Mail, 29 Jul 2026. [Read the article](https://www.malaymail.com/news/malaysia/2026/07/29/mcmc-busts-fake-mobile-tower-sms-scam-syndicate-in-johor-bahru/229478)*

![[fake-bts-news-cards.svg]]

**Read the articles:**

- 📰 **Bernama**, 6 Sep 2025 (Shah Alam, Op Pancing): [MCMC, Police Bust SMS Scam Syndicate Using Fake BTS](https://bernama.com/en/crime_courts/news.php?id=2464475)
- 📰 **Bernama**, 31 Jan 2026 (Genting Highlands): [MCMC Detects, Shuts Down Fake Base Transceiver Station Sending Scam SMS](https://bernama.com/en/news.php?id=2518976)
- 📰 **The Star**, 31 Jan 2026 (Genting Highlands): [MCMC shuts down illegal transceiver station used to send scam messages](https://www.thestar.com.my/news/nation/2026/01/31/mcmc-shuts-down-illegal-transceiver-station-used-to-send-scam-messages-in-genting)
- 📰 **Sinar Harian**, 31 Jan 2026 (Genting Highlands): [MCMC tumpaskan kegiatan pemancar stesen pangkalan palsu hantar SMS scam](https://www.sinarharian.com.my/article/766303/berita/semasa/mcmc-tumpaskan-kegiatan-pemancar-stesen-pangkalan-palsu-hantar-sms-scam)
- 📰 **The Star**, 10 Feb 2026 (Johor Bahru): [BTS syndicate nabbed by MCMC in JB](https://www.thestar.com.my/news/nation/2026/02/10/bts-syndicate-nabbed-by-mcmc-in-jb)
- 📰 **Malay Mail**, 29 Jul 2026 (Johor Bahru): [MCMC busts fake mobile tower SMS scam syndicate in Johor Bahru](https://www.malaymail.com/news/malaysia/2026/07/29/mcmc-busts-fake-mobile-tower-sms-scam-syndicate-in-johor-bahru/229478)
- 📰 **Berita RTM**, 29 Jul 2026 (Johor Bahru): [MCMC tumpas sindiket guna Fake BTS hantar SMS penipuan](https://berita.rtm.gov.my/kes/senarai-berita-kes/senarai-artikel/mcmc-tumpas-sindiket-guna-fake-bts-hantar-sms-penipuan/)
- 📰 **The Star**, 30 Jul 2026 (Johor Bahru): [QuickCheck: Are scammers using fake BTS to send fake SMS messages?](https://www.thestar.com.my/news/true-or-not/2026/07/30/quickcheck-are-scammers-using-fake-bts-to-send-fake-sms-messages)

The cases follow the same pattern. The equipment sits in a vehicle, and phones nearby get scam SMS with links in them. In Johor Bahru, MCMC said the syndicate went for public hotspots at peak hours. In Genting, MCMC seized the fake BTS equipment and its control devices. In Johor Bahru, RTM reports four GSM modules seized.

## Who's who in a GSM network

![[gsm-trust-model.svg]]

There are five boxes worth knowing:

| Element | What it does | Can an attacker fake it? |
|---|---|---|
| **MS** (phone + SIM) | Picks a cell, camps on it, talks to the network | It's the victim |
| **BTS** | The radio. Transmits and receives for one or more cells | Yes, that's the whole point |
| **BSC** | Manages radio resources for a group of BTSs | Yes, they run their own |
| **MSC/VLR** | Handles mobility, calls, SMS | Yes, they run their own |
| **HLR/AuC** | Stores subscriber data and the secret key Ki | No |

An attacker can stand up every one of those except the last. In 4G and 5G that matters a lot. In GSM it barely matters at all, and the rest of this post is about why.

## The numbers a phone sees

Every cell shouts a set of identifiers into the air (3GPP TS 23.003 defines them). You'll see these all through the series:

| Identifier | Made of | From my lab cell |
|---|---|---|
| PLMN | MCC + MNC | `001/01`, the ITU test network |
| LAI | PLMN + LAC | `001/01`, LAC 1 |
| CGI | LAI + CI | `001/01`, LAC 1, CI 1 |
| BSIC | NCC (3 bits) + BCC (3 bits) | 63, so NCC 7 and BCC 7 |
| ARFCN | Channel number | 512, which is 1805.2 MHz downlink |

On the subscriber side there's the IMSI, which is permanent and lives on your SIM, and the TMSI, a temporary alias the network hands out so the IMSI doesn't have to travel over the air too often. "IMSI catcher" means exactly what it sounds like. Whenever an IMSI, TMSI or phone number turns up in my logs, it gets redacted before anything leaves the lab laptop.

None of the cell identifiers are signed. A cell's MCC, LAC and Cell ID are simply whatever its operator typed into a config file. A fake cell can type in the same values.

## How a phone picks a cell

![[cell-selection-sequence.svg]]

The short version, from TS 45.008 and TS 44.018:

1. The phone scans its bands and looks for carriers with a frequency correction burst (FCCH). That's how it finds a cell and tunes to it.
2. It reads the sync burst (SCH) for frame timing and the BSIC.
3. It reads the broadcast channel (BCCH). System Information type 3 has the Cell ID and LAI. Type 2 has the list of neighbour cells.
4. It ranks every suitable cell by signal level (the C1 and C2 criteria) and camps on the best one.
5. If the LAI is new to it, it sends a location update.
6. The network can answer with an Identity Request, and the phone sends its IMSI.

Step 4 is why fake base stations are loud: the strongest cell usually wins. Step 5 is why they choose a LAC your phone hasn't seen before, since a fresh LAI forces a location update. Step 6 is the payoff.

## The gap

GSM authentication (TS 43.020) runs one way. The network sends a random number, RAND. The SIM mixes it with Ki using the A3 algorithm and sends back SRES. The network checks it against the value its AuC worked out. At the end of that exchange the network knows the SIM is real. The phone has learned nothing about the network, because there's no step where the network proves it knows Ki.

So a fake BTS can skip authentication altogether, or start it and ignore the answer. It also decides whether to encrypt. The network chooses the cipher, and A5/0 means none. Most phones won't tell you.

3G fixed this with mutual authentication (UMTS AKA, TS 33.102). That's why real attacks on modern phones usually start by pushing the phone down to 2G, with jamming or with messages a phone will accept before it has authenticated anything, and only then exploit the GSM gap.

## What an app actually gets to see

This is the box CellShield lives in. Through `TelephonyManager.getAllCellInfo()`, an Android app gets each visible cell's radio type, whether it's the serving cell, MCC/MNC, LAC/TAC, Cell ID, ARFCN, BSIC, signal level and sometimes timing advance. That's when the modem and phone vendor bother to fill them in, which isn't always.

It doesn't get the System Information messages themselves. It doesn't know which cipher is in use, and it can't tell whether the network just asked for the IMSI. It gets no raw radio data at all.

Tools that do see those things, SnoopSnitch for example, need a rooted phone with a specific Qualcomm chipset. A normal app on a normal phone is blind to the exact moment an IMSI catcher does its job. All CellShield can do is look at the identity and signal of each cell and ask whether it fits.

## Weird isn't the same as hostile

Your phone reporting an unknown Cell ID is ordinary. Operators add sectors, change LACs and re-plan frequencies all the time, and any cell registry is behind reality. Near a border you'll see a foreign network. In my own data, the first false alarms came from the phone itself, not from any attacker: an OPPO handset making up placeholder identities, and a dual-SIM phone with one SIM roaming. Part 6 goes through both.

So CellShield never says "fake BTS detected". The best it says is "suspicious indicators", and the backend writes `confirmed_rogue = false` on every single assessment. Nothing in this series claims to have caught a real IMSI catcher.

Next up, [[fake-bts-02-exploring-sdr-hardware|Part 2]]: the two radios I used, a LimeSDR Mini and a HackRF One, and how one of them quietly did something my own report said it hadn't.

### References

- 3GPP TS 23.003, Numbering, addressing and identification
- 3GPP TS 43.020, Security-related network functions
- 3GPP TS 44.018, Radio Resource Control protocol
- 3GPP TS 45.008, Radio subsystem link control
- 3GPP TS 33.102, 3G security architecture
- S. Park, A. Shaik, R. Borgaonkar, A. Martin, J.-P. Seifert, "White-Stingray: Evaluating IMSI Catchers Detection Applications", USENIX WOOT 2017
- P. Ney, I. Smith, G. Cadamuro, T. Kohno, "SeaGlass: Enabling City-Wide IMSI-Catcher Detection", PoPETs 2017(3)
- "MCMC shuts down illegal transceiver station used to send scam messages", The Star, 31 Jan 2026
- "MCMC tumpaskan kegiatan pemancar stesen pangkalan palsu hantar SMS scam", Sinar Harian, 31 Jan 2026
- "MCMC tumpas sindiket guna Fake BTS hantar SMS penipuan", Berita RTM, 29 Jul 2026
- "QuickCheck: Are scammers using fake BTS to send fake SMS messages?", The Star, 30 Jul 2026
