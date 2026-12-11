// The contact address: see src/lib/secrets.ts.
import { scramble, secretValue } from './secrets';

export const contactEmail = (): string => secretValue('CONTACT_EMAIL');
export const scrambledEmail = (): string => scramble(contactEmail());
