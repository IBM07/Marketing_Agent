import { LegalPage } from "@/components/marketing/LegalPage";

export const metadata = {
  title: "Privacy Policy | HyperDrive AI",
  description: "Privacy policy for HyperDrive AI.",
};

const sections: [string, string][] = [
  [
    "Information We Collect",
    "We collect information you provide directly to us, such as when you create or modify your account, use our services, or communicate with us. This includes names, emails, and any data input into our AI generation tools.",
  ],
  [
    "How We Use Information",
    "We use the information we collect to provide, maintain, and improve our services, to develop new ones, and to protect HyperDrive AI and our users. We also use this information to offer you tailored content, such as more relevant AI outputs.",
  ],
  [
    "Information Sharing",
    "We do not share your personal information with companies, organizations, or individuals outside of HyperDrive AI except in the following cases: with your consent, for external processing, or for legal reasons.",
  ],
  [
    "Data Security",
    "We work hard to protect our users from unauthorized access to or unauthorized alteration, disclosure, or destruction of information we hold. In particular, we encrypt many of our services using SSL and encrypt passwords in transit and at rest.",
  ],
  [
    "Your Keys and Leads",
    "Search, AI and email keys you add in Settings are encrypted before they are stored, are used only for the runs and campaigns you start, and are never shown again. To do that work, your prompts, the public pages found and your emails are sent to the providers whose keys you added, such as Serper, Cerebras, Groq, Google or your mail service. You can remove a key in Settings at any time. Leads and campaigns are visible only in your own workspace.",
  ],
  [
    "Your Choices",
    "You may update, correct, or delete your account information at any time by logging into your online account. You can also contact us to request access to, correction, or deletion of any personal information that you have provided to us.",
  ],
  [
    "Changes",
    "We may change this Privacy Policy from time to time. We will not reduce your rights under this Privacy Policy without your explicit consent. We always indicate the date the last changes were published.",
  ],
];

export default function PrivacyPage() {
  return <LegalPage title="Privacy Policy" sections={sections} />;
}
