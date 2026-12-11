// Documents shown in the tabbed viewer of the About section. Kept apart from site.ts so the build
// integration (src/integrations/self-host.mjs) can read it without loading the poster images.
//
// They are downloaded from Google Drive when the site is built and served by the site itself, so
// visitors never connect to Google. To update one, replace the file on Drive keeping the same link
// (right click > Manage versions > Upload new version); the site picks it up at the next deploy
// (weekly rebuild, or run the workflow by hand). The files must be shared as "Anyone with the link: Viewer".
export const documents = [
  { id: 'resume', label: 'Resume', fileId: '13sH9EtUJQd3JMTsrTn_S0Zl7RrK3B4VO' },
  { id: 'portfolio', label: 'Portfolio', fileId: '1I5REFrkIN40TamqfPeJyszqIjQQMSwos' },
];
