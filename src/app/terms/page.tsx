import { LegalPage } from "@/components/marketing/LegalPage";

export const metadata = {
  title: "Terms of Service | HyperDrive AI",
  description: "Terms of Service for HyperDrive AI.",
};

const sections: [string, string][] = [
  [
    "Acceptance of Terms",
    "By accessing or using the HyperDrive AI service, you agree to be bound by these Terms. If you disagree with any part of the terms, then you may not access the service.",
  ],
  [
    "Description of Service",
    "HyperDrive AI provides an artificial intelligence-powered marketing infrastructure platform, including content generation, campaign management, and analytics features. You understand and agree that the service is provided \"AS-IS\".",
  ],
  [
    "User Accounts",
    "When you create an account with us, you must provide us information that is accurate, complete, and current at all times. Failure to do so constitutes a breach of the Terms, which may result in immediate termination of your account on our service.",
  ],
  [
    "Acceptable Use",
    "You agree not to use the service to generate content that is unlawful, harmful, threatening, abusive, harassing, defamatory, vulgar, obscene, libelous, or otherwise objectionable. We reserve the right to suspend or terminate accounts that violate this policy.",
  ],
  [
    "Intellectual Property",
    "The Service and its original content, features, and functionality are and will remain the exclusive property of HyperDrive AI and its licensors. You retain all rights to any content you submit, post or display on or through the Service.",
  ],
  [
    "Limitation of Liability",
    "In no event shall HyperDrive AI, nor its directors, employees, partners, agents, suppliers, or affiliates, be liable for any indirect, incidental, special, consequential or punitive damages, including without limitation, loss of profits, data, use, goodwill, or other intangible losses.",
  ],
];

export default function TermsPage() {
  return <LegalPage title="Terms of Service" sections={sections} />;
}
