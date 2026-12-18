import Dashboard from "@/apartment/Dashboard";

export const dynamic = "force-dynamic";

export default function Home() {
  return <Dashboard modelAvailable={process.env.BUDDY_MODEL === "1"}/>;
}
