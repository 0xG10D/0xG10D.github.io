---
slug: "hackthebox/pro-labs/puppet"
event: "hack-the-box-pro-labs"
title: "HTB Puppet"
summary: "Completion notes from HTB's Puppet Mini Pro Lab, covering Active Directory, DevOps security, evidence quality, and lessons from a constrained network."
date: 2026-12-10
tags: [htb, pro-lab, active-directory, puppet, windows, linux, devops]
category: "hack-the-box"
difficulty: "info"
platform: "hackthebox"
boxImage: "/images/writeups/hackthebox/puppet/cover.png"
draft: false
---

# Lab Overview

I completed Hack The Box's Puppet Mini Pro Lab on 9 December 2026. The lab combines Active Directory with a DevOps-managed Windows and Linux environment.

| Item | Details |
|------|---------|
| Platform | Hack The Box |
| Lab | Puppet Mini Pro Lab |
| Public difficulty | Intermediate |
| Machines | 3 |
| Flags | 4; values withheld |
| Completion | 9 December 2026 |

These are spoiler-free completion notes. The step-by-step solution, internal topology, account details, and flag locations remain in my private lab notebook.

---

# What I Practiced

The certificate covers enumeration, Active Directory enumeration and attacks, DevOps infrastructure, local privilege escalation, lateral movement, situational awareness, and C2 operations.

The useful part for me was keeping track of what each identity could actually do. An account name suggests a role; permissions and observed access establish it. I had to keep those separate in my notes.

Puppet also made configuration management harder to overlook. In a hybrid environment, the systems that administer other hosts belong in the security assessment. Their identity boundaries and audit trail matter alongside those of the directory itself.

---

# Working Through Tooling Failures

My notes contain plenty of failed commands. Quoting, damaged file transfers, tool-version differences, and unreliable transport all consumed time.

A failed connection was only an observation about that attempt. I needed to distinguish an unavailable service from a transport problem before drawing a conclusion. File transfers needed the same discipline: check the artifact before assuming the tool or destination was broken.

I also ran into commands whose names existed in both a client interface and the remote operating system. The error came from the command parser I was using. Knowing which side handled the command saved more time than repeating it with different arguments.

---

# Evidence Quality

The detailed notebook comes from my terminal transcript of 9–10 December. I did not capture every transition well enough to reconstruct it confidently.

I kept those gaps explicit. Existing access does not prove how that access was obtained. A configured action does not establish when it ran. A failed attempt cannot explain a later result without supporting evidence.

That distinction matters when writing the report. I can describe an observed result, state an inference, and leave the missing step unresolved.

---

# Defensive Lessons

Configuration-management infrastructure needs privileged administration controls, restricted service identities, and reviewed changes. A system that can administer other hosts deserves protection appropriate to that authority.

Reusable credentials and private keys need controlled storage. Service accounts need permissions tied to their purpose, and administrative access needs a clear boundary between systems with different levels of trust.

For monitoring, I would prioritise changes to configuration-management policy, privileged execution, credential-store access, and unexpected administrative sessions. Those are useful review points across hybrid environments.

---

# References

- [Hack The Box: Puppet lab overview](https://www.hackthebox.com/business/professional-labs/intermediate)
- [Hack The Box: Professional Labs scenarios](https://enterprise-help.hackthebox.com/en/articles/13185385-professional-labs-prolabs-scenarios)
