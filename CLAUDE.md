# CLAUDE.md — 0xG10D Writeups & Blog

Repo guidance for Claude Code. Read this before writing, editing, publishing, or reviewing any writeup.

## Repo at a glance

- Astro blog + writeup site. The GitHub Pages workflow runs on pushes to `master` or by manual dispatch.
- Published content: `src/content/writeups/**/*.md` (Astro content collection, 102 files).
- Obsidian vault (source of truth for drafting): `WriteUp/**` — **gitignored** via `.gitignore:41` (`*WriteUp/`). Vault edits never get committed.
- Schema: `src/content.config.ts` (zod). Renderers: `src/layouts/WriteupLayout.astro`, link rewriting in `src/plugins/remark-obsidian-links.mjs`.

Commands:

```bash
npm run dev
npx astro check            # validates frontmatter/schema
npm run validate:images    # boxImage + image paths
npm run build              # source checks, Astro build, and generated writeup link/image validation
```

Pre-push hook runs its own verification. Do not skip it.

## Folder map

| Path | What lives there | Published? |
|---|---|---|
| `WriteUp/Hack The Box/Machines` | HTB machine notes, Obsidian style | no |
| `WriteUp/Hack The Box/Sherlock` | DFIR Sherlock notes | no |
| `WriteUp/LetsDefense`, `WriteUp/Malops` | blue-team lab answers | no |
| `WriteUp/Capture_The_Flag` | CTF challenges | no |
| `WriteUp/Notes`, `WriteUp/Threat Intelligence` | research, GSM/SDR lab, TI reports | no |
| `src/content/writeups/<category>/` | published markdown | yes |
| `public/images/writeups/<group>/<slug>/` | published images | yes |

## Frontmatter (site only)

Canonical values. The schema enum is narrow; do not invent values.

```yaml
---
slug: "hackthebox/machines/htb-<machine>"   # <series>/<event or tool>/<slug>, lowercase
event: "hack-the-box-machines"              # kebab-case, matches folder intent
title: "HTB <Machine> Writeup"
summary: "One sentence, factual, < 220 chars."
date: 2026-12-04
tags: [htb, linux, web, privilege-escalation]   # lowercase kebab-case only
category: "hack-the-box"
difficulty: "easy"        # easy|medium|hard|insane|info; "info" means lab/handout, not a rating
platform: "hackthebox"    # hackthebox|tryhackme|portswigger|picoctf|research|ctf|other
boxImage: "/images/writeups/hackthebox/<slug>/card.png"   # optional
draft: false
---
```

Rules:

- Local `boxImage` must exist on disk under `public/`, forward slashes, no `/public` prefix. Remote `https` URLs are tolerated but local is preferred.
- Defence labs use `category: "forensics"`, `platform: "other"`. CTF uses `category: "local-ctf"` or `"international-ctf"`, `platform: "ctf"`.
- Do not add fields the schema rejects. Do not leave `draft: true` on a finished piece.

## Section skeletons

Follow the house skeleton for the content type. These mirror the vault and the published set.

**Offensive (HTB machine)**

```
# Machine Information        ← 2-col table: Item | Value
# Summary
# Attack Chain               ← fenced text ASCII chain
# Recon
# Initial Access
# Privilege Escalation
# Flags                      ← ## User / ## Root, redacted
# Detection / Remediation    ← short, honest
```

**Defensive (DFIR / Sherlock / LetsDefend / Malops)**

```
# Case / Scenario
# Tools Used
# Question N — <question>    ← or # Task N
### Answer
## Investigation / Evidence
# Timeline                   ← table: Time | Event | Evidence
# MITRE ATT&CK Mapping       ← table: Observed activity | Technique
# Indicators                 ← table: Type | Value
# Detection                  ← KQL / Sigma / YARA when relevant
# Limitations
# Conclusion
```

**CTF**

```
# Challenge Overview         ← table: Field | Value (category, points, author)
# Initial Analysis
# Vulnerability
# Exploitation
# Flag
# Takeaways
```

**Threat intel**

```
Executive summary (paragraph, no list)
Numbered findings
IOCs
MITRE mapping
Hunt queries
Response actions
Confidence and limitations
Sources
```

Use `---` between top-level sections. Do not exceed two heading levels below H1 unless a sub-step needs it; the corpus drifts into 17 H1s and that is not a pattern to copy.

## Voice

Mixed narrator, chosen per content type. Match the author, not a template.

- Offensive: first person, past tense, chronological. "I added the target to `/etc/hosts`" then the output, then a one-line inference. Declarative, no hype.
- Defensive: measured, evidence-first. Separate observation from inference. Say "moderate confidence" when it is moderate. "The evidence does not demonstrate malware" is a valid finding.
- Research (SDR/GSM/hardware): first-person lab notebook. State the rig, the constraint (receive-only, no transmission), the measurement, the result.
- CTF: impersonal is fine, but the solver code must be explained line-by-line where it is non-obvious.

Keep the author's flaws. Dead ends, misconfiguration, and "I fumbled this" are content, not embarrassment. They are the most quoted part of the better writeups.

## Formatting

- `bash` fence for commands, `text` fence for terminal output, `python`/`c`/`powershell` for code, `json` for API bodies.
- Trim output: keep the decisive lines, cut the rest with `...` or a one-line note ("60 lines of logging settings cut"). Never paste a full nmap verbose dump.
- Tables for machine facts, flags, IOCs, timelines, MITRE. Two columns usually; three when a row needs evidence.
- Inline code for paths, flags, hashes, usernames, endpoints.
- Bold only for key terms and verdicts. Not for whole sentences.
- Images: `/images/writeups/<group>/<slug>/<file>.png`, descriptive alt text. `_Figure N: caption_` for DFIR evidence shots. Obsidian `![[Pasted image ...]]` embeds must be converted on publish; raster files are copied, never hotlinked.
- Do not leave Obsidian markup in published markdown.

## Redaction policy

Default, in this order:

1. Flags: always `[REDACTED_FLAG]`. No exceptions, even on retired machines.
2. Machine secrets (PSK, PIN, password recovered from the box): allowed only when HTB shows the machine **Retired**. Otherwise `[REDACTED_*]`.
3. Attacker infrastructure (LHOST, VPN IP, MAC): keep. It is the author's own lab, and it makes the commands reproducible.
4. Target IP: keep for retired machines; redact for anything current.
5. Real third-party personal data in DFIR material (names, emails, real accounts): always redact. Keep synthetic identities and related screenshots when the author confirms they are lab data and approves publication. The M57-Jean, Autopsy First Image Analysis, and AXIOM First Image Analysis assessments are approved synthetic lab cases.

One policy per series. The corpus currently mixes "everything redacted" (Checkpoint) with "only IPs redacted" (Fragnesia). Pick the strictest applicable rule and stay consistent within the piece.

## AI-writing check (required pass before delivering prose)

Source: Wikipedia, [Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing). Treat it as a descriptive field guide, not a detector. Density and co-occurrence matter; one word proves nothing.

Run this pass on every draft, then on every rewrite of an existing piece.

**Vocabulary clusters (rewrite, do not synonym-swap)**

`delve, crucial, pivotal, robust, seamless, leverage, showcase, underscore, highlight, testament, landscape, tapestry, intricate, meticulous, multifaceted, foster, bolster, garner, align with, enhance, nuanced, comprehensive, holistic, vital, key, profound, evolving, enduring, vibrant, boasts, serves as, stands as, functions as, represents`

The last five are copula avoidance: write `is`, `has`, `runs`, `sends`.

**Structural tells to remove**

- Negative parallelism: "not just X, but Y", "it's not X, it's Y", "X rather than Y".
- Rule of three everywhere: three adjectives, three bullets, three-part closers. Break the symmetry.
- Participle tails that assert significance: "highlighting that…", "underscoring…", "ensuring…", "reflecting…", "contributing to…".
- Significance inflation: "a pivotal moment", "a testament to", "underscores the importance of".
- Vague attribution: "experts argue", "industry reports suggest", "observers have noted". Name the source or cut the claim.
- Formulaic closer: "Despite these challenges…", "Challenges and Future Prospects", optimistic wrap-up after a problem list.
- Section summary that repeats the section.
- Assistant voice: "I hope this helps", "Certainly", "it's important to note", "based on available information", "let me know", "would you like".
- Corrective framing: "should be treated as X rather than Y".
- Uniform paragraph length and uniform bullet length. Real posts have one 4-word line and one 40-word line.

**Content and fabrication tells**

- Placeholder dates (`2025-XX-XX`), placeholder URLs, `example.com`.
- Citations that cannot be checked, or identifiers invented for the look of precision.
- Steps that describe a category of action instead of the actual command.

**Do not treat as evidence of AI**

Perfect grammar, technical formality, clinical register mixed with casual asides, a single "Additionally", long words in general, or a tidy structure. All of those appear in the vault's best human-written pieces. The tells are clusters plus genericness, not polish.

**Rewrite procedure**

1. Delete the first paragraph if it only announces what the section will do.
2. Delete the last paragraph if it recaps.
3. Replace every significance claim with the concrete observation that produced it.
4. Vary sentence length deliberately: keep one fragment.
5. Keep the dead end, the wrong turn, the "I missed this at first".
6. Read the test: could this sentence appear, unchanged, in a writeup about a different machine? If yes, it says nothing. Cut or make it specific.

**Corpus-specific AI fingerprints to eliminate**

- The generated summary template: "X cybergame sk, forensics, reverse engineering writeup covering Y with analysis, solution steps, and final recovery notes." 41 files share this shape. Write the summary from the actual chain.
- "This confirms" / "This shows" / "This demonstrates" as the only connective between output and conclusion. Say what the packet, file, or header actually proves.
- "Full Python Solver" as a default section name on every CTF.
- Wrapped aphorisms under a "The most important lesson:" heading.
- Symmetric triads in bullets ("penalize… / push… / bury…").

## Offensive writing norms (pentester)

- Chronology over categories: enumerate, access, escalate, persist, prove.
- Every claim needs the command and its output. No "after some enumeration, credentials were found".
- Name the principal at each hop: which user, which service context, which privilege.
- State when a step is inference, and what would falsify it.
- Failed branches earn a sentence, not a section, unless the failure teaches something.
- Cleanup is part of the job: stop the malicious process, restore the program, remove the payload, say so.
- Close with a short remediation list tied to the actual misconfigurations, not a generic Top 10.
- Never write like a vendor demo. No "weaponized", no "game over", no "the box is now owned by us".

## Defensive writing norms (blue team / DFIR / threat intel)

- Frame the case before the tools. What happened, on which host, from which artifact.
- Evidence before conclusion. Quote the artifact, the hash, the timestamp, the path.
- Separate observation, inference, and hypothesis, visibly. Give confidence when the artifact is partial.
- Timeline is mandatory for incident content. IOCs as `Type | Value` with the artifact that produced them.
- MITRE mapping only for behaviour actually observed.
- Detection content must be runnable (KQL, Sigma, YARA) and scoped; no pseudo-queries.
- Limitations section before the conclusion. What the evidence cannot show.
- No hype, no attribution by vibes, no "likely APT" without the observables that anchor it.
- Never fabricate indicators, hashes, or process trees to make the report look complete. Mark `[UNVERIFIED]` instead.

## Known corpus defects — do not replicate

- Use `UMCS Preliminary` and `International HACK@10 CTF 2026` for new notes. The older vault folders `UMCS Prelimanry` and `HACK@10 CTF 2026` contain distinct files. Compare notes and attachments before merging either pair.
- Literal `Pasted text` artifacts left in bodies (`Layover`, WhatsApp report).
- Untagged fences that let shebangs and `PHP` headers render as headings (`Connected`).
- Flat or missing slugs in `fake-bts-research`, `letsdefend/jetbrains-lab`.
- Inconsistent category/platform pairs (`htb-variatype.md`).
- Empty files (`Forensics - Shadow_Ops.md`) and malformed YAML (`title:"BabyCrypto"`).
- Accidental exposure of real personal data in DFIR writeups.

## Publish workflow (vault → site)

1. Read the vault note at `WriteUp/...`.
2. Create `src/content/writeups/<group>/<slug>.md` with canonical frontmatter.
3. Copy referenced images to `public/images/writeups/<group>/<slug>/`, lowercase kebab filenames. Paths are case-sensitive on the Linux build even though Windows is not.
4. Convert `![[Pasted image ....png]]` to `![descriptive alt](/images/writeups/<group>/<slug>/<file>.png)`.
5. Redact per policy above.
6. Run `npm run build` and review the generated page locally. The build validates image files and internal links in the rendered writeup.
7. Commit only the intended files. Leave unrelated working-tree changes alone. Push only when asked.

## Working style in this repo

- Do not rewrite the author's voice out of a piece. Edit structure, correctness, and correctness of claims; leave the sentences that sound like the person.
- Do not add screenshots, flags, hashes, or tool output that was not actually produced.
- When unsure whether something is a fact from the session or a plausible inference, mark it `[UNVERIFIED]` rather than smoothing it into prose.
