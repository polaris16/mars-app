import { pinyin } from 'pinyin-pro';

export type Contact = {
  id: string;
  note: string;
  starred?: boolean;
  tag?: string;
} & ({ name: string; phone?: string } | { name?: never; phone: string });

export type ContactDirectory = {
  version: 1;
  contacts: Contact[];
  requests: Contact[];
};

export type ContactRequestItem = Contact & { requestId: number };

const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#';

export function getContactLabel(contact: Contact) {
  return contact.name ?? contact.phone;
}

export function normalizeContactPhone(input: string) {
  const phone = input.normalize('NFKC').replace(/[\s()-]/g, '');
  return /^(?:\+[1-9]\d{6,14}|\d{7,15})$/.test(phone) ? phone : null;
}

function normalizeSearch(value: string) {
  return value.normalize('NFKD').replace(/\p{Mark}|[^\p{Letter}\p{Number}]/gu, '').toLowerCase();
}

export function indexName(name: string) {
  const syllables = pinyin(name, { type: 'array', toneType: 'none', surname: 'head', nonZh: 'consecutive' });
  const romanized = normalizeSearch(syllables.join(''));
  return {
    letter: /^[a-z]/.test(romanized) ? romanized[0].toUpperCase() : '#',
    romanized,
    initials: normalizeSearch(syllables.map(syllable => syllable.trim()[0] ?? '').join('')),
  };
}

export function organizeContacts(directory: ContactDirectory, query: string) {
  const search = normalizeSearch(query);
  const indexed = directory.contacts.map(contact => {
    const label = getContactLabel(contact);
    return { contact, label, ...indexName(label) };
  });
  const matching = indexed.filter(({ contact, label, romanized, initials }) => (
    normalizeSearch(`${label} ${contact.note}`).includes(search)
    || (contact.phone && normalizeSearch(contact.phone).includes(search))
    || romanized.includes(search) || initials.includes(search)
  ));
  matching.sort((a, b) => a.romanized.localeCompare(b.romanized) || a.label.localeCompare(b.label));

  const contacts = matching.map(({ contact }) => contact);
  const sections = Array.from(letters, letter => ({
    letter,
    contacts: matching.filter(entry => entry.letter === letter).map(({ contact }) => contact),
  })).filter(section => section.contacts.length > 0);

  return { contacts, sections, starred: contacts.filter(contact => contact.starred) };
}
