import type { LegalDoc } from "./types";

const privacy: LegalDoc = {
  title: "Privacy policy",
  updated: "2026-12-07",
  draft: true,
  summary: [
    "We collect what it takes to make your fan license: email, display name, username, city, photo, signature, anthem and artist.",
    "We ask your date of birth only to check your age. We don't store it.",
    "Your public license shows your username, photo, city, anthem, artist, license number and signature. Never your email.",
    "You only appear on explore, and only hear from us by email, if you opt in.",
    "Every email has a link to edit, export or delete your license. We don't sell your data.",
  ],
  sections: [
    {
      id: "who-we-are",
      heading: "Who we are",
      body: [
        "FanSync is made by Everyone (Everyone's Radio), an open ecosystem for music and technology. The legal entity responsible for your data is {{COMPANY_LEGAL_NAME}}, {{POSTAL_ADDRESS}}.",
        "Questions about this policy or your data go to {{CONTACT_EMAIL}}.",
      ],
    },
    {
      id: "what-we-collect",
      heading: "What we collect",
      body: ["When you make a fan license, we collect:"],
      list: [
        "Your email address.",
        "Your display name and @username.",
        "Your city.",
        "A photo you upload.",
        "A signature you draw.",
        "The artist you picked and your anthem from their catalog.",
        "Timestamps for your consents: terms and privacy, marketing emails, and explore visibility.",
        "A hashed version of your edit token, so we can check your edit link without storing the link itself.",
      ],
    },
    {
      id: "age-check",
      heading: "Your date of birth",
      body: [
        "We ask for your date of birth at signup only to check you are old enough. We don't store it. We store only that the age check passed and when.",
      ],
    },
    {
      id: "why-we-use-it",
      heading: "Why we use it",
      body: ["We use your information to:"],
      list: [
        "Make your fan license and show it at its public link.",
        "Email your license to you.",
        "Let you edit, export or delete it.",
        "Show it on the explore page, only if you opt in.",
        "Prevent abuse, spam and fake signups.",
        "Send occasional emails from FanSync and Everyone about the artist and FanSync, only if you opt in.",
        "If you ask to hear when a release is out, store your email for that release and send you one email on release day. If you have a license with that artist, the sign-up shows in your history. Each release email has its own unsubscribe link.",
        "Count clicks on release listen links per streaming service. We don't record who clicked.",
        "If an artist shares an early listen with license holders and you play it from your manage link, record that you listened (and, for audio we host, how far you got), show it to that artist's team by your username, and add it to your history.",
        "If an artist's team sends you a private listen link (for press, curators and collaborators), we store your name, email and outlet as their contact, and log when you opened each track and, for audio we host, how far you got. The team sees that log. Contacts are never mixed with fan data.",
        "If you mark shows you went to, show them on your license and add them to your history. Show dates, venues and setlists come from setlist.fm.",
        "If an artist runs Inner Circle tiers, work out which tiers you're in from your history with them (shows, release sign-ups, early listens, how long you've had your license). Your tier names show on your public license. The artist's team sees members by username, and by name and email only if you chose to share them. When you open a perk, we record it and the code you were given. If you opted into email about the artist, we tell you when a perk opens.",
      ],
    },
    {
      id: "legal-bases",
      heading: "Legal bases",
      body: [
        "If GDPR or UK GDPR applies to you, we rely on contract to make and send your license, consent for explore visibility and marketing emails, and legitimate interests for preventing abuse and keeping the service secure.",
        "You can withdraw consent at any time. It doesn't affect what we did before.",
      ],
    },
    {
      id: "who-sees-what",
      heading: "Who sees what",
      body: [
        "Your public license link, and explore if you opt in, show only your username, photo, city, anthem, artist, license number and signature, plus the shows you've said you went to, if you add any.",
        "We never show your email, date of birth or full name publicly.",
        "Once an artist has claimed their page, you can let their team contact you. Only if you turn that on, on the license form or later from your manage link, do we share your name, email, username, city and FanSync history with that artist's team, who can see it in their dashboard and export it. You can turn it off at any time; that stops new exports but can't recall copies the artist already downloaded.",
        "An artist's team always sees licenses for their page without contact details: license number, username, city, anthem and history.",
        "We don't sell your personal information. We don't share it for cross-context behavioral advertising.",
        "We may disclose information if the law requires it, or to protect people from harm.",
      ],
    },
    {
      id: "service-providers",
      heading: "Services we use",
      body: [
        "We use these providers to run FanSync. They process data for us under their own terms and security practices.",
      ],
      list: [
        "MongoDB Atlas stores license records, including your signature.",
        "SendGrid, by Twilio, sends our emails.",
        "Vercel hosts the site, stores photos in Vercel Blob, and runs Vercel Web Analytics, which is cookieless and doesn't track you across sites.",
        "Private listens can play in a SoundCloud, YouTube, Spotify or Google Drive player. It loads only after you press play, and that service's own privacy policy applies to it.",
        "The Spotify Web API provides artist and track data. There's no Spotify login, so we never receive your Spotify account data.",
        "Song previews come from Spotify or, where enabled, Apple's iTunes Search API. We don't send either any personal data.",
      ],
    },
    {
      id: "retention",
      heading: "How long we keep it",
      body: [
        "We keep your license until you delete it. When you delete it, we remove your photo and signature from storage.",
        "Uploads from signups that were never completed are cleaned up within 7 days.",
        "For rate limiting, we store a hashed version of your IP address briefly. Those keys expire within an hour.",
        "Release sign-ups are kept with the release and deleted when the artist deletes it, or when you unsubscribe from that release.",
        "SendGrid keeps email logs according to its own retention policy.",
      ],
    },
    {
      id: "your-controls",
      heading: "Your controls",
      body: [
        'Every email we send has a "manage your license" link. Use it to edit your license, export it as a JSON download, or delete it. Every email also has an unsubscribe link.',
        "For anything else, email {{CONTACT_EMAIL}}.",
      ],
    },
    {
      id: "your-rights",
      heading: "Your rights",
      body: [
        "If you're in the EU or UK, you have the right to access, correct, erase and port your data, and to object to how we use it. You can also complain to your local data protection authority.",
        "If you're in California, you have the right to know, delete and correct your personal information, and not to be treated differently for using these rights.",
        "To use any right, email {{CONTACT_EMAIL}}. We may need to confirm it's you.",
      ],
    },
    {
      id: "children",
      heading: "Children",
      body: [
        "You must be at least 13 to use FanSync. In the EU and UK, the minimum age is 16. We ask you to confirm your age and may block signups that don't meet it.",
        "If we learn we collected data from a child under the minimum age, we delete it.",
      ],
    },
    {
      id: "cookies",
      heading: "Cookies and local storage",
      body: [
        "We don't use advertising cookies. Vercel Web Analytics is cookieless.",
        "We use local storage on your device to remember your edit link, so you can get back to your license. You can clear it in your browser settings.",
      ],
    },
    {
      id: "international-transfers",
      heading: "International transfers",
      body: [
        "Our providers may process data in the United States and other countries. Where required, we rely on Standard Contractual Clauses or similar safeguards.",
      ],
    },
    {
      id: "changes",
      heading: "Changes to this policy",
      body: [
        "We'll post updates on this page and change the date at the top. If a change is material, we'll email you before it takes effect.",
      ],
    },
  ],
};

export default privacy;
