// Site settings. Edit this file to rename the collection or connect the Google Sheet (see SETUP.md).
window.SITE = {
  name: "AfterBots",
  slug: "afterbots",
  // Google Apps Script web app URL (SETUP.md). Until it's set, the form says applications open soon.
  sheetEndpoint: 'https://script.google.com/macros/s/AKfycbyaqUMn_eRMLBK-uddU-yomUDcI65u_SPMsKo_NhDAv6qWgk4LagWSE8aCOYUhtiw0/exec',
  // set to false to close applications
  open: true,
  // links shown in the top bar (leave empty to hide)
  xUrl: '',
  discordUrl: '',
  // optional: when the list comes out, shown to applicants, e.g. 'Dec 20'
  resultsDate: '',
  question: "Why do you want an AfterBot?",
  // ---- requirements (SETUP.md step 3). The backend reads this file too, so the checks can't be skipped. ----
  // your collection's X account applicants must follow, e.g. 'yourcollection'
  xHandle: '',
  // posts applicants must like and repost, e.g. ['https://x.com/yourcollection/status/1234567890']
  pinnedPosts: [],
  // X accounts younger than this can't apply (0 turns the check off)
  minXAgeDays: 30,
  // optional word shown in step 3, e.g. 'Ordinals' gives "Submit your Ordinals wallet"
  walletLabel: ''
  // applicants log in by proving their X account (a one-time code they post), then come back any time to check their status
};
