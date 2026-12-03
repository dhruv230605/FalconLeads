import { notFound } from "next/navigation";
import { getRunDetail } from "@/lib/db/repository";
import { RunWorkspace } from "@/components/RunWorkspace";

export const dynamic = "force-dynamic";

export default async function RunDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = getRunDetail(id);
  if (!detail) {
    notFound();
  }

  return <RunWorkspace initialData={detail} />;
}
