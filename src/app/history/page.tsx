import { HistoryTable } from "@/components/HistoryTable";
import { listRuns } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export default function HistoryPage() {
  const runs = listRuns({ limit: 100 });
  return <HistoryTable initialRuns={runs} />;
}
