"use client";

import { usePathname } from "next/navigation";

export default function TrainingNote() {
  const path = usePathname();
  if (path === "/") return null;
  return <aside style={{ padding: 14, background: "#f2efff", color: "#292548", font: "15px/1.6 system-ui" }}>
    <a href="/">← Apartment 4B</a> · Deliberately vulnerable local training app. Use fictional data and passwords only.
  </aside>;
}
