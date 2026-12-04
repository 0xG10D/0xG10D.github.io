---
slug: "fake-bts-02-exploring-sdr-hardware"
event: "fake-bts-research"
title: "Investigating Fake Base Stations, Part 2: Exploring SDR Hardware"
summary: "A LimeSDR Mini and a HackRF One in a GSM lab: what each one decoded, where each one broke, and why the radio running a test cell can't be the one that checks it."
date: 2026-11-30
tags:
  - sdr
  - limesdr
  - hackrf
  - gr-gsm
  - gnu-radio
  - cellshield
category: "research"
difficulty: "info"
platform: "research"
draft: false
boxImage: "/images/writeups/fake-bts-02-exploring-sdr-hardware/cover-part-02.webp"
---

> **Part 2 of 6** · Previous: [[fake-bts-01-understanding-fake-bts|Understanding Fake BTS]] · Next: [[fake-bts-03-building-a-gsm-research-lab|Building a GSM Research Lab]]

If you've never held one, a software-defined radio (SDR) is a box that turns radio waves into numbers a computer can process, and with most of them, numbers back into radio waves. The hardware just tunes and samples. Everything else, like which band you listen to, what you decode and what you transmit, is software. That flexibility is exactly why the same device shows up in research labs and in the back of a scammer's car.

## Meet the hardware

These are the devices on my bench, plus one I didn't have.

![[sdr-gallery-own.jpg]]

*From left: the LimeSDR Mini with antennas on its RX and TX ports, about the size of a USB stick (it ran the lab cell in Part 3); the same LimeSDR next to its case, which carries a MYCERT label; a HackRF One by Great Scott Gadgets, one antenna port, transmits or receives but never both at once (the "independent receiver" in this series); and a PortaPack H4M running Mayhem firmware, an add-on that gives a HackRF a screen, a control wheel and a battery so it works without a laptop.*

![[sdr-gallery-other.jpg]]

*Left: SDRPi. Going by its panel labels, it has two TX ports, two RX ports, GPS and Ethernet; it's in the kit but not used in this series. Right: an Ettus USRP with two RFX900 daughterboards. I didn't have one, but the USRP family is what a lot of published GSM and LTE research is built on, OpenBTS included. USRP photo: AlexanderChemeris, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), via [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:USRP_with_two_RFX900_and_ClockTamer.jpg).*

| Device | In short | Used in this series? |
|---|---|---|
| LimeSDR Mini | Full duplex, small, cheap, works with Osmocom through `osmo-trx-lms` | Yes: ran the lab cell, and did the RX baseline |
| HackRF One | Half duplex, very wide range, huge community | Yes: independent receiver |
| PortaPack + Mayhem | HackRF in a handheld, no laptop needed | No |
| SDRPi | 2 TX + 2 RX, Ethernet, GPS | No |
| USRP | The lab standard, well supported by GNU Radio and UHD | Not available |

Two of these did the work in this project, and both can transmit. That single fact ended up shaping almost every procedure in the lab.

![[sdr-spec-card.svg]]

The range and ADC numbers on that card are datasheet values. I never measured them on my units. The software side, from a package audit on the Ubuntu 24.04.4 laptop on 22 Oct: GNU Radio 3.10.9.2, gr-osmosdr, gr-gsm 1.0.0~20220727, SoapySDR 0.8.1, LimeSuite 23.11.0, and Osmocom `osmo-trx` 1.7.2 on libosmocore 1.13.0.

## The tools that look harmless

Ubuntu packages `grgsm_trx` alongside gr-gsm's receive tools, so it looks like just another scanner. It isn't. It's a transceiver meant to sit under OsmoBTS. `hackrf_transfer -t` transmits. Every `osmo-trx-*` binary transmits once it's driving hardware.

The easy one to miss is LimeSuite's `LimeQuickTest`, which you'd expect to be a harmless self-test. Its RF loopback test switches on the TX chain, and there's no flag to skip that part. So it was never run, which means **the LimeSDR's hardware health was never independently checked**. Everything it received in this project comes with that caveat.

In my lab, "receive-only" was a procedure, not a property of the hardware. Part 3 shows the wrapper script that enforced it.

## LimeSDR Mini: listening to real GSM900 (21 Nov)

This was the first proper receive session. The setup was a 900 MHz antenna on RX, a 50 Ω terminator on TX, and every Osmocom transmit service stopped and masked in systemd. Every SDR command ran through the guard.

The very first guarded scan died. Exit code 1, no output at all; the child process had been killed by a signal. The same command was re-run once outside the wrapper to see what was going on. It completed and decoded two cells, and the session log records it as a diagnostic instead of quietly dropping it.

Then a ppm sweep. A GSM decoder has to lock onto the frequency correction burst, so the receiver's clock error matters:

```bash
grgsm_scanner -b GSM900 --args=soapy=0,driver=lime -g 30 -p 0 --speed 4
# then -p 1, -1, 2, -2
```

Every value from −2 to +2 ppm decoded the same two cells, so the session stuck with 0. A typical pass looked like this (real operator cells, so I've masked part of the LAC and Cell ID):

```text
ARFCN: 1004, Freq:  931.0M, CID: 289xx, LAC: 200xx, MCC: 502, MNC:  13, Pwr: -30
ARFCN: 1017, Freq:  933.6M, CID: 147xx, LAC: 220xx, MCC: 502, MNC:  13, Pwr: -27
```

There were 13 guarded passes, about six minutes apart. ARFCN 1017 showed up in all 13 and ARFCN 1004 in 11. Another eight rows got carrier and sync but never decoded System Information, so they came out as LAC 0 and MCC 0. One thing to keep in mind: `Pwr` is relative to receiver gain. It isn't dBm, and you can't compare it with what a phone reports.

## HackRF One: trying to see the lab cell (22 Nov)

The lab cell (Part 3) ran on the LimeSDR. That made the HackRF the only radio that could look at it from outside the transmit chain. It ran six times through the guard, on DCS1800, at two gains and five ppm offsets:

```bash
grgsm_scanner -b DCS1800 --args=hackrf -g 20 -p 0 --speed 4
grgsm_scanner -b DCS1800 --args=hackrf -g 40 -p 0 --speed 5
# and -g 40 with -p 10, -10, 20, -20
```

Nothing. Not one cell.

![[hackrf-run-timeline.svg]]

Between those runs there were two diagnostic runs outside the wrapper, because the wrapper swallows the exit status and we needed to know why the scanner kept dying. The second one used `--debug`. When I went back through the logs for this series, this is what was in it:

```text
gr::vmcircbuf :error: shmget (2): No space left on device
buffer_double_mapped :error: gr::buffer::allocate_buffer: failed to allocate buffer of size 64 KB
...
ARFCN:  512, Freq: 1805.2M, CID:     1, LAC:     1, MCC:   1, MNC:   1, Pwr: -24
...
MemoryError: std::bad_alloc
```

That's the lab cell, ARFCN 512, 001/01, LAC 1, CI 1, every field matching the config. **The HackRF decoded it once**, and then the scanner crashed.

My own evidence summary from that day says the HackRF "did not decode the lab cell". It's wrong. The guarded runs didn't, but the debug run did, and the log's SHA-256 matches the checksum file written at the time. I'm counting it as one independent observation, not something I can reproduce on demand, and the FYP report is getting corrected.

The crash is a separate problem. GNU Radio's double-mapped circular buffers use System V shared memory by default, and `shmget` was running out. The session notes blame the kernel's segment limit (`kernel.shmmni`, 4096 here). I haven't tested a fix yet. Raising that limit, or telling GNU Radio to use a different buffer factory, are the two things I'll try first.

## The real limitation

The LimeSDR was transmitting the lab cell, so it can't also be an independent witness to it. Its logs only say what it was told to send. The HackRF was supposed to be that witness and managed one decode before falling over.

So the best evidence that the lab cell was actually on air isn't an SDR capture at all. It's the phone, which camped on the cell and reported its identity. Part 4 lines all of those views up next to each other.

If I were doing this again I'd want:

- a second receive-only SDR, so the radio sending and the radio checking are different boxes
- a proper DCS1800 antenna on the HackRF. Which antenna I used for those runs isn't even recorded, and that's a gap in itself.
- a `kal` calibration run at the start of each session, so ppm gets measured instead of swept

[[fake-bts-03-building-a-gsm-research-lab|Part 3]] is the lab itself: the Osmocom stack, the config that defined the cell, and which safety controls were real versus assumed.

### References

- gr-gsm, https://github.com/ptrkrysik/gr-gsm
- Lime Microsystems, LimeSDR Mini v2 documentation
- Great Scott Gadgets, HackRF One documentation
- 3GPP TS 45.005, Radio transmission and reception
