import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Leads | HyperDrive AI",
};

export default function LeadsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
