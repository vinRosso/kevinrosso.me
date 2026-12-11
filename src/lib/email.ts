// The contact address is not in the repository nor in the page source: it is read at build
// time (CONTACT_EMAIL secret / .env) and shipped scrambled (reversed + base64). EmailLink.astro
// unscrambles it when a real visitor first moves the mouse, touches the screen or presses a key.

export function contactEmail(): string {
  return ((import.meta.env.CONTACT_EMAIL ?? process.env.CONTACT_EMAIL ?? '') as string).trim();
}

export function scrambledEmail(): string {
  const email = contactEmail();
  return email ? Buffer.from([...email].reverse().join('')).toString('base64') : '';
}
