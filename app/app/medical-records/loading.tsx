import { Skeleton } from "@/components/ui/skeleton";

export default function MedicalRecordsLoading() {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <Skeleton className="h-40 w-full rounded-card" />
      <div className="grid gap-4 xl:grid-cols-4">
        <Skeleton className="h-[520px] rounded-card xl:row-span-3" />
        <Skeleton className="h-56 rounded-card" />
        <Skeleton className="h-56 rounded-card" />
        <Skeleton className="h-56 rounded-card" />
        <Skeleton className="h-56 rounded-card" />
        <Skeleton className="h-56 rounded-card" />
        <Skeleton className="h-56 rounded-card" />
        <Skeleton className="h-72 rounded-card xl:col-span-3" />
      </div>
    </div>
  );
}
