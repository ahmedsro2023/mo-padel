import type { Dict } from "./ar";

export const en: Dict = {
  app: { name: "Mo Padel", tagline: "Padel tournaments. Sign up with your phone in under a minute." },
  home: {
    title: "Padel tournaments near you",
    sub: "Open any tournament and sign up in under a minute, with just your phone number.",
    featured: "Featured tournaments",
    empty: "No tournaments here right now",
    emptyHint: "Try another filter",
  },
  filter: { all: "All", open: "Open", running: "Live", closed: "Finished" },
  status: { draft: "Draft", pending_review: "In review", open: "Sign-up open", running: "Live now", closed: "Finished", full: "Full" },
  t: {
    when: "When", where: "Where", level: "Level", teams: "Teams",
    format: "Format", match: "Match", teamCap: "Team rating cap", prize: "Prizes", none: "None", tba: "To be announced",
    link: "Link", details: "Details", placesLeft: "places left", champion: "Champions", running: "Matches are being played now",
    applySoon: "Signing up from here opens in the next step of the app",
  },
  format: { league: "League, then semi-finals", knockout: "Knockout", groups_knockout: "Groups, then knockout" },
  matchFormat: { oneSet: "One set to 6", bo3: "Best of 3 sets" },
  share: {
    copy: "Copy link", copied: "Link copied", whatsapp: "Send on WhatsApp", share: "Share tournament",
    copyFallback: "Select the link and copy it",
  },
  back: "Back",
  levels: [
    { name: "Total beginner", desc: "Learning the rules, grip and walls" },
    { name: "Beginner", desc: "Rallies from the back; volleys are reactive" },
    { name: "Intermediate", desc: "Consistent from the back, learning the net" },
    { name: "Club player", desc: "Complete game; competitive in club leagues" },
    { name: "Advanced", desc: "Builds points, controls the net" },
    { name: "Elite", desc: "Tournament level up to pro" },
  ],
  sides: { right: "Right", left: "Left", both: "Both" },
};
