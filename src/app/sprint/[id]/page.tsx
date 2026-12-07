import { Room } from "@/components/room/Room";

export default async function SprintPage({ params }: PageProps<"/sprint/[id]">) {
  const { id } = await params;
  return <Room key={id} sprintId={id} />;
}
