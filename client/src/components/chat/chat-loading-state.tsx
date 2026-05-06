import { Skeleton } from "../ui/skeleton";

export default function ChatLoadingState() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-6">
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-24 w-5/6" />
      <Skeleton className="ml-auto h-16 w-2/3" />
    </div>
  );
}
