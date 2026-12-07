import type { LegalDoc } from "./types";

const terms: LegalDoc = {
  title: "Terms of use",
  updated: "2026-12-07",
  draft: true,
  summary: [
    "A fan license is a fan-made collectible. It isn't an official artist product, a ticket or a membership, and it has no monetary value.",
    "You must be 13 or older, or 16 or older in the EU and UK.",
    "Only upload photos of you, or photos you have the right to use. Keep it respectful.",
    "You own your content. You let us host and show it so FanSync works, and you can delete it any time.",
    "Your edit link works like a key. Keep it private.",
  ],
  sections: [
    {
      id: "about-these-terms",
      heading: "About these terms",
      body: [
        "FanSync is made by Everyone (Everyone's Radio) and operated by {{COMPANY_LEGAL_NAME}}, {{POSTAL_ADDRESS}}. These terms apply when you use FanSync. By making a fan license, you agree to them and to our privacy policy.",
      ],
    },
    {
      id: "eligibility",
      heading: "Who can use FanSync",
      body: [
        "You must be at least 13 to use FanSync. In the EU and UK, you must be at least 16.",
        "You can make one license per email address for each artist.",
      ],
    },
    {
      id: "what-a-license-is",
      heading: "What a fan license is",
      body: [
        "A fan license is a fan-made collectible. It isn't an official artist product, a ticket, or a membership with benefits. It has no monetary value and can't be exchanged for money or anything else.",
        "Licenses are marked unofficial until the artist claims their page.",
      ],
    },
    {
      id: "not-affiliated",
      heading: "Not affiliated with artists or Spotify",
      body: [
        "FanSync isn't affiliated with or endorsed by any artist or by Spotify, unless an artist claims their page. Claimed pages are marked official.",
        "Artist names, images and music data come from Spotify and belong to their owners.",
        "Artists and rights holders can contact us at {{CONTACT_EMAIL}} to claim, correct or remove a page, or to set up a custom FanSync activation.",
      ],
    },
    {
      id: "content-rules",
      heading: "Content rules",
      body: [
        "Your photo must be of you, or something you have the right to use. Your license must not include:",
      ],
      list: [
        "Nudity or sexual content.",
        "Hate speech or harassment.",
        "Impersonation of another person.",
        "Other people's personal information.",
        "Illegal content.",
        "Spam or advertising.",
      ],
    },
    {
      id: "reports-and-removal",
      heading: "Reports and removal",
      body: [
        "Anyone can report a license. We can hide or remove any license that breaks these terms, or that we reasonably think puts people or FanSync at risk.",
      ],
    },
    {
      id: "your-content",
      heading: "Your content and the license you give us",
      body: [
        "You own what you upload. You give us a non-exclusive, worldwide, royalty-free license to host, display and reproduce your license content to run FanSync. That includes making share images and emailing your license to you.",
        "We show your license on explore only if you opt in.",
        "This license ends when you delete your fan license. Reasonable backups, and copies others already shared, may remain for a while.",
      ],
    },
    {
      id: "edit-links",
      heading: "Your edit link",
      body: [
        "Your edit link works like a key. Anyone who has it can change or delete your license. Keep it private, and contact us if you think someone else has it.",
      ],
    },
    {
      id: "acceptable-use",
      heading: "Using FanSync fairly",
      body: [
        "Don't try to break, overload or scrape FanSync, get around rate limits, or access data that isn't yours.",
      ],
    },
    {
      id: "disclaimers",
      heading: "Disclaimers",
      body: [
        'FanSync is provided "as is" and "as available". We don\'t promise it will always work, be error-free, or keep any feature. Artist and track data comes from third parties and may be wrong or change.',
      ],
    },
    {
      id: "limitation-of-liability",
      heading: "Limitation of liability",
      body: [
        "To the extent the law allows, we aren't liable for indirect, incidental or consequential losses. Our total liability for any claim about FanSync is limited to 100 US dollars. Nothing here limits liability that can't be limited by law.",
      ],
    },
    {
      id: "termination",
      heading: "Ending things",
      body: [
        "You can delete your license at any time. We can suspend or end your access if you break these terms. We may also change or shut down FanSync, and will try to give notice first.",
      ],
    },
    {
      id: "changes",
      heading: "Changes to these terms",
      body: [
        "We'll post updates on this page and change the date at the top. If a change is material, we'll email you before it takes effect. Using FanSync after that means you accept the new terms.",
      ],
    },
    {
      id: "law-and-contact",
      heading: "Governing law and contact",
      body: [
        "These terms are governed by {{GOVERNING_LAW}}. If you live in a country with mandatory consumer protections, those still apply.",
        "Questions go to {{CONTACT_EMAIL}}.",
      ],
    },
  ],
};

export default terms;
