import { notFound } from "next/navigation";
import { EventView } from "@/components/EventView";

export default async function EventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) notFound();
  return <EventView id={n} />;
}
