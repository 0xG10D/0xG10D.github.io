import type { CollectionEntry } from 'astro:content';

type WriteupEntry = CollectionEntry<'writeups'>;

const eventLabels: Record<string, string> = {
  'bahtera-3108-2025': 'Bahtera 3108 2025',
  'cybergame-sk': 'CyberGame.sk',
  'dfir-labs': 'DFIR Labs',
  'dicectf-2026': 'DiceCTF 2026',
  'hack-the-box-machines': 'Hack The Box Machines',
  'hack-the-box-sherlocks': 'Hack The Box Sherlocks',
  'iboh-2025': 'IBOH 2025',
  'international-hack10-ctf-2026': 'International Hack10 CTF 2026',
  'knightctf-2026': 'KnightCTF 2026',
  'letsdefend-jetbrains': 'LetsDefend JetBrains',
  'ligactf-2026': 'LigaCTF 2026',
  'malware-analysis': 'Malware Analysis',
  tryhackme: 'TryHackMe',
  'umassctf-2026': 'UMassCTF 2026',
  'umcs-preliminary': 'UMCS Preliminary',
  'fake-bts-research': 'Investigating Fake Base Stations',
  'wireless-labs': 'Wireless Network Labs'
};

const categoryLabels: Record<string, string> = {
  'active-directory': 'Active Directory',
  'binary-exploitation': 'Binary',
  cloud: 'Cloud',
  cryptography: 'Cryptography',
  forensics: 'Forensics',
  'hack-the-box': 'Machine',
  'international-ctf': 'CTF',
  'local-ctf': 'CTF',
  misc: 'Misc',
  mobile: 'Mobile',
  network: 'Network',
  research: 'Research',
  tryhackme: 'Room',
  'web-exploitation': 'Web'
};

const difficultyLabels: Record<string, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  insane: 'Insane',
  info: 'Info'
};

export function getCategoryLabel(category: string) {
  return categoryLabels[category] ?? category.replaceAll('-', ' ');
}

export function getWriteupSlug(post: WriteupEntry) {
  return post.data.slug ?? post.id;
}

export function getWriteupUrl(post: WriteupEntry) {
  return `/writeups/${getWriteupSlug(post)}/`;
}

export function getEventSlug(post: WriteupEntry) {
  if (post.data.event) return post.data.event;
  return post.id.split('/')[0] ?? 'other';
}

export function getEventName(eventSlug: string) {
  return eventLabels[eventSlug] ?? eventSlug.split('-').map((part) => part[0]?.toUpperCase() + part.slice(1)).join(' ');
}

export function formatArchiveDate(date: Date) {
  return date.toLocaleDateString('en', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

export function formatDifficulty(value: string) {
  return difficultyLabels[value] ?? value;
}

export function getChallengeType(post: WriteupEntry) {
  const eventSlug = getEventSlug(post);
  const category = categoryLabels[post.data.category] ?? post.data.category.replaceAll('-', ' ');

  if (eventSlug === 'hack-the-box-machines') {
    return category === 'Machine' ? 'Machine' : `Machine / ${category}`;
  }

  if (eventSlug === 'hack-the-box-sherlocks') {
    return category === 'Forensics' ? 'Sherlock / Forensics' : `Sherlock / ${category}`;
  }

  if (eventSlug === 'dfir-labs') {
    return 'DFIR';
  }

  if (eventSlug === 'malware-analysis') {
    return 'Malware';
  }

  if (eventSlug === 'wireless-labs') {
    return 'Wireless Lab';
  }

  return category;
}

export function sortWriteupsNewestFirst(a: WriteupEntry, b: WriteupEntry) {
  return b.data.date.valueOf() - a.data.date.valueOf();
}

export function sortEventsByName(a: { name: string }, b: { name: string }) {
  return a.name.localeCompare(b.name);
}

export type Section = 'htb' | 'sherlock' | 'ctf' | 'lab';

export const sectionLabels: Record<Section, string> = {
  htb: 'HTB Machines',
  sherlock: 'HTB Sherlocks',
  ctf: 'CTF Events',
  lab: 'Labs & Research'
};

const labEvents = new Set(['dfir-labs', 'wireless-labs', 'malware-analysis', 'letsdefend', 'tryhackme']);

export function getSection(post: WriteupEntry): Section {
  const eventSlug = getEventSlug(post);
  if (eventSlug === 'hack-the-box-machines') return 'htb';
  if (eventSlug === 'hack-the-box-sherlocks') return 'sherlock';
  if (labEvents.has(eventSlug) || post.data.category === 'research') return 'lab';
  return 'ctf';
}

export function getReadMinutes(post: WriteupEntry) {
  const words = post.body ? post.body.trim().split(/\s+/).filter(Boolean).length : 0;
  return Math.max(1, Math.round(words / 200));
}

export function formatShortDate(date: Date) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${date.getUTCDate()} ${months[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function getSearchText(post: WriteupEntry) {
  return [post.data.title, post.data.summary ?? '', post.data.tags.join(' '), getEventName(getEventSlug(post)), getCategoryLabel(post.data.category)]
    .join(' ')
    .toLowerCase();
}
