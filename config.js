// Site settings. Edit this file to rename the collection or connect the Google Sheet (see SETUP.md).
window.SITE = {
  name: "AfterBots",
  slug: "afterbots",
  // Google Apps Script web app URL (SETUP.md). Until it's set, the form says applications open soon.
  sheetEndpoint: '',
  // set to false to close applications
  open: true,
  // links shown in the top bar (leave empty to hide)
  xUrl: '',
  discordUrl: '',
  // Discord login (SETUP.md step 2): your Discord app's Client ID. Empty keeps a plain username box.
  discordClientId: '',
  // optional: your Discord server ID, to show players whether they've joined it
  discordServerId: '',
  // optional: when the list comes out, shown to players who applied, e.g. 'Dec 20'
  resultsDate: '',
  question: "Why do you want an AfterBot?",
  // ---- requirements (SETUP.md step 3). The backend reads this file too, so the checks can't be skipped. ----
  // your collection's X account applicants must follow, e.g. 'driftersnft'
  xHandle: '',
  // posts applicants must like and repost, e.g. ['https://x.com/driftersnft/status/1234567890']
  pinnedPosts: [],
  // applicants prove their X account by posting a one-time code (checked through X's public embed)
  linkX: true,
  // shown in the checklist, e.g. 'the Drifters Discord'
  discordServerName: '',
  // optional role gate, any one is enough: ['123456789012345678:Holder', '234567890123456789:OG']
  discordRoles: [],
  // Discord account must be at least this many days old (blocks fresh alts). 0 turns it off
  minAccountAgeDays: 30
};
