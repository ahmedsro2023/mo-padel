/**
 * Free photos from Unsplash (Unsplash License: free to use, no attribution required).
 * Source pages are kept so the photographers can be credited.
 */
const u = (id: string, w = 1600) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=75`;

export const PHOTOS = {
  /** Two men playing padel on a blue court — unsplash.com/photos/Stb4Tx7YqXI */
  hero: u("photo-1770230901556-4e1c0bacfb09", 2000),
  /** Four padel rackets in a circle — unsplash.com/photos/wLAtpQ53Pfw */
  rackets: u("photo-1658723826297-fe4d1b1e6600"),
  /** Orange and blue racket on court — unsplash.com/photos/zTwzxr4BbTA */
  racketCourt: u("photo-1612534847738-b3af9bc31f0c"),
  /** Man with racket overhead — unsplash.com/photos/cosoQpE-4iM */
  overhead: u("photo-1767128890439-1af9ca2ff1ac"),
  /** Indoor padel shot — unsplash.com/photos/OjbTWGZGX28 */
  indoor: u("photo-1767128890583-b3f8dc30bdbc"),
  /** Man hitting the ball — unsplash.com/photos/1snWmSfIKHw */
  hitting: u("photo-1759355456246-6937354a395d"),
  /** Racket and ball on grey court — unsplash.com/photos/0mANKAqH87U */
  racketBall: u("photo-1657704358775-ed705c7388d2"),
  /** Rackets and balls on a blue court — unsplash.com/photos/Cj35lHL4atY */
  blueCourt: u("photo-1646649853703-7645147474ba"),
  /** Sign-up page and the social example: Mo Padel's own players (the old stock close-up was retired) */
  player: "/photos/social-celebration.webp",
  /** Mo Padel's own community nights on outdoor courts in Dubai (public/photos) */
  community: "/photos/community-night.webp",
  celebration: "/photos/social-celebration.webp",
  socialGroup: "/photos/social-group.webp",
  mixedPair: "/photos/mixed-pair.webp",
} as const;

/** Covers organizers can pick when they don't upload their own. */
export const COVER_CHOICES = [PHOTOS.community, PHOTOS.celebration, PHOTOS.mixedPair, PHOTOS.indoor, PHOTOS.hitting, PHOTOS.overhead, PHOTOS.rackets, PHOTOS.blueCourt, PHOTOS.racketCourt];

/** Stock photos taken off the site; events saved with one show a real community photo instead. */
const RETIRED = ["photo-1767128890954-20ce481be8f0"];
export const coverOf = (url: string | null | undefined): string =>
  !url ? PHOTOS.rackets : RETIRED.some(id => url.includes(id)) ? PHOTOS.community : url;
