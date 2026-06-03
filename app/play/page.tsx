import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import GameClient from "@/components/GameClient";

export default async function PlayPage() {
  const session = await getSession();
  if (!session) redirect("/");

  return <GameClient />;
}
