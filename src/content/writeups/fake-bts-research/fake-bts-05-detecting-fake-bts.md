---
slug: "fake-bts-05-detecting-fake-bts"
event: "fake-bts-research"
title: "Investigating Fake Base Stations, Part 5: Detecting Fake BTS"
summary: "Sensor networks, phone apps, and CellShield's server-side rules: what Android's telephony API exposes, where it lies, and why each detection indicator exists."
date: 2026-11-30
tags:
  - fake-bts
  - imsi-catcher
  - detection-engineering
  - android
  - supabase
  - cellshield
category: "research"
difficulty: "info"
platform: "research"
draft: false
boxImage: "/images/writeups/fake-bts-05-detecting-fake-bts/cover-part-05.webp"
---

> **Part 5 of 6** · Previous: [[fake-bts-04-analyzing-gsm-signals|Analyzing GSM Signals]] · Next: [[fake-bts-06-cellshield-results-and-limitations|CellShield 2.0 Results]]

Before writing any detection rules, I read what had already been tried. There are roughly three approaches, and CellShield ends up somewhere in the middle.

## Approach 1: put sensors everywhere

**SeaGlass** (Ney et al., PoPETs 2017) put sensors into 15 ride-share cars across two cities and ran them for two months in each city. Each sensor had a Raspberry Pi, a cellular modem scanning the spectrum, GPS, and a bait phone. With hundreds of channels measured per scan, all over a city, they could learn what normal looked like and flag broadcasts that didn't fit.

You get a great baseline and huge coverage. You also need hardware and a deployment that almost nobody else can run.

## Approach 2: put an app on the phone

**White-Stingray** (Park et al., WOOT 2017) built a 2G/3G IMSI catcher test framework and pointed it at five free Android detection apps. None of them held up against basic identity-catching. The apps did flag some things: a downgrade to 2G, missing encryption, silent SMS, a tower not on any map. But the researchers got around each check by changing technique. Their conclusion matches Part 1. The GSM/3G design is weak, and apps can't see enough of the baseband to compensate. One app developer disputed how realistic the evasions were, which is worth knowing.

## Approach 3: lots of phones, one server

CellShield sits between the two. The phone is an ordinary handset reporting whatever Android allows. The server keeps a registry of known cells and the scoring rules, so it can compare a scan against history and against what other users have seen.

It can't do what SeaGlass does, because it has no spectrum scanning and no bait phone. And it inherits every limitation White-Stingray found in apps.

## What Android hands an app

![[android-visibility.svg]]

Everything starts with `TelephonyManager.getAllCellInfo()`. Here's how CellShield's scanner handles a GSM cell (from `CellScanner.kt`):

```kotlin
/** Generic Android API sentinel for unavailable fields. */
private const val UNAVAILABLE = Int.MAX_VALUE

/**
 * All-ones identity values: 16-bit LAC/TAC and GSM CID, 28-bit LTE ECI and UMTS CID.
 * Android devices may expose these all-ones identifiers instead of Int.MAX_VALUE.
 * On a neighbour cell they are vendor placeholders and must not become valid cell
 * identifiers. ... on the registered cell they are kept.
 */
private const val AREA_CODE_ALL_ONES = 0xFFFF
private const val GSM_CID_ALL_ONES = 0xFFFF
private const val LONG_CID_ALL_ONES = 0x0FFFFFFF

private fun extractGsm(info: CellInfoGsm): ScannedCell {
    val id: CellIdentityGsm = info.cellIdentity
    return ScannedCell(
        cellId = normalizeIdentityComponent(id.cid, GSM_CID_ALL_ONES, info.isRegistered),
        lacTac = normalizeIdentityComponent(id.lac, AREA_CODE_ALL_ONES, info.isRegistered),
        mcc = safeMcc(info),
        mnc = safeMnc(info),
        radioType = "GSM",
        signalDbm = normalizeSignalDbm(info.cellSignalStrength.dbm),
        isRegistered = info.isRegistered,
        arfcn = safeInt(id.arfcn)?.toIntOrNull(),
        bsic = safeInt(id.bsic)?.toIntOrNull(),
        timingAdvance = normalizeBoundedInt(
            info.cellSignalStrength.timingAdvance, 0, MAX_TIMING_ADVANCE
        )
    )
}
```

Most of that code exists because the API is messy:

**Permissions.** From Android 10 (API 29), `getAllCellInfo()` quietly returns an empty list unless `ACCESS_FINE_LOCATION` has been granted at runtime. Having it in the manifest isn't enough.

**Fake values.** Missing fields come back as `Integer.MAX_VALUE`, `-1`, or all-ones, depending on the vendor. My OPPO reports LTE neighbours with TAC 65535 and ECI 268435455. Treating those as real cells caused the project's first false alarms (Part 6).

**Serving versus neighbour.** All-ones on a neighbour is a placeholder. All-ones on the serving cell might be what a hostile cell actually broadcasts. The scanner throws away the first and keeps the second, so the server can judge it.

**Stale data.** The list can be the modem's last measurement rather than a fresh one. Android 9 has no measurement-age field, so you can't always tell.

**Dual SIM.** The list includes the serving cell of every modem. But the scan sends one "my operator" value, so two cells can be registered against a single operator. Keep that in mind for Part 6.

What the API never gives you is the stuff that actually exposes a 2G IMSI catcher: the cipher mode, the System Information messages, or whether the network just asked for an IMSI. Every CellShield rule is built from identity, channel, signal and context, and nothing else.

## The pipeline

![[detection-pipeline.svg]]

A scan only runs when the user taps "Run safety scan". The app sends its observations plus an envelope saying which operator the phone thinks it belongs to. An edge function checks auth and payload shape. Then a single SQL function, `server_process_scan_submission`, scores each row and writes the result to `detection_logs`, plus an alert if anything comes out High.

Scoring in SQL on the server was a deliberate choice. The rules live in one place, they have a migration history, and they can be replayed offline. Every non-live result in Part 6 comes from replaying this exact SQL body in a local PostgreSQL (PGlite), after checking its `md5(prosrc)` against the production function.

## Why each rule exists

**`CELL_NOT_IN_TRUSTED_REGISTRY` (+20).** The cell isn't in `trusted_cells`, a registry built from public data (the references are prefixed `ocid:`, i.e. OpenCelliD). On 29 Oct it held 95,671 rows, all for Malaysia (MCC 502). It's a weak signal, since registries always lag behind operators, so on its own it stays Low.

**`CELL_IDENTITY_INCOMPLETE` (+15).** Some identity fields are missing. It can't stack with the registry rule, so a single missing field can never push a cell to Medium.

**`OPERATOR_NETWORK_MISMATCH` (+50).** The serving cell's MCC doesn't match your operator's MCC. Combined with a registry miss, that's 70, which is High. The first version compared MNC too, and that flagged ordinary national roaming, so it was cut back to MCC only.

**`RESERVED_TEST_PLMN` (+50).** The serving cell uses MCC 001 or 999, which no commercial network uses. Added on 30 Nov after a live miss. Part 6 tells that story.

**`RF_FINGERPRINT_MISMATCH` (+50).** This cell identity has been seen at least three times in the last 30 days on a different ARFCN or BSIC, and the current combination makes up less than a quarter of those sightings. It's aimed at a fake cell that copies a real cell's identity but not its channel. The risk is false alarms when an operator re-plans frequencies.

**`ISOLATED_STRONG_CELL` (+30).** An untrusted GSM serving cell at −55 dBm or stronger, with no other GSM cell in the scan. That's the lab cell's signature from Part 4: loud and alone. The first draft used −60 dBm, but at that level one labelled test case (a real sector missing from the registry) had exactly the same inputs as a labelled impostor, so the threshold moved to −55. The risk is someone standing right next to a real mast.

The bands are Low below 30, Medium from 30, High from 70, with the score capped at 100.

Two rules hold for all of these:

- **Nothing gets confirmed.** `confirmed_rogue` is always false. The strongest thing the system says is "High risk / Suspicious indicators", and that's the wording the phone shows too.
- **"Confidence" isn't confidence.** The `confidence` column is just `100 − risk_score`, so "High 70, confidence 30" is one number shown twice. It needs renaming before someone reads it as a probability.

## The phone's own opinion is an input

The "my operator" value in the envelope comes from the phone. A tampered client can make the mismatch rule vanish. An offline probe showed that sending `operatorMcc` equal to the cell's MCC, or `registered=false`, turns a High 70 into a Low 20.

In CellShield's threat model the client is your own phone, so a fake BTS doesn't get to write the payload. What the attacker can influence is what your phone believes its operator is. That isn't theoretical. It's exactly what happened on 30 Nov, and it's the first thing in Part 6.

## The case none of this catches

Imagine a fake cell that copies a real operator's identity, uses the real cell's ARFCN and BSIC, transmits at a believable level, and advertises real neighbours. To every rule above it looks like the real cell. Offline, that case (S4 in Part 6) still scores Low.

Telling it apart needs either data Android doesn't expose (cipher mode, identity requests) or evidence no single phone has (where the transmitter physically is, from several observers). The scanner does collect GSM timing advance when the modem reports it. No rule uses it yet, and it's usually only there for the serving cell while a channel is active.

That's roughly where the line falls between what an app-based detector can do and what SeaGlass-style sensors or the operators themselves can do.

[[fake-bts-06-cellshield-results-and-limitations|Part 6]] has the numbers: the live baseline, the lab detections, the miss, the replays, and the false positives along the way.

### References

- P. Ney, I. Smith, G. Cadamuro, T. Kohno, "SeaGlass: Enabling City-Wide IMSI-Catcher Detection", PoPETs 2017(3), https://doi.org/10.1515/popets-2017-0027
- S. Park, A. Shaik, R. Borgaonkar, A. Martin, J.-P. Seifert, "White-Stingray: Evaluating IMSI Catchers Detection Applications", USENIX WOOT 2017
- Android `TelephonyManager.getAllCellInfo()` reference, developer.android.com
- ITU-T E.212, test network codes
