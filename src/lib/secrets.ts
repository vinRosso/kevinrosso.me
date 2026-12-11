// Contact details kept out of the repository (it is public): read at build time from GitHub
// secrets / .env and shipped scrambled (reversed + base64), so they are not in the page source.
// The page unscrambles them when a real visitor first moves the mouse, touches the screen or
// presses a key (EmailLink.astro, RevealText.astro), so crawlers and simple scrapers miss them.

export type SecretName = 'CONTACT_EMAIL' | 'VAT_NUMBER' | 'ADDRESS';

// Each name written out in full: in `astro dev`, Vite only fills in import.meta.env.NAME when the
// name appears literally in the code, so a lookup by variable name would find nothing.
const fromEnv: Record<SecretName, string | undefined> = {
  CONTACT_EMAIL: import.meta.env.CONTACT_EMAIL,
  VAT_NUMBER: import.meta.env.VAT_NUMBER,
  ADDRESS: import.meta.env.ADDRESS,
};

export function secretValue(name: SecretName): string {
  return ((fromEnv[name] ?? process.env[name] ?? '') as string).trim();
}

export function scramble(value: string): string {
  return value ? Buffer.from([...value].reverse().join('')).toString('base64') : '';
}
