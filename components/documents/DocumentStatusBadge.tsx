import type { DocumentStatus } from "@/lib/api/document";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<DocumentStatus, string> = {
  PENDING: "대기 중",
  INDEXING: "인덱싱 중",
  DONE: "완료",
  FAILED: "실패",
};

const STATUS_CLASS: Record<DocumentStatus, string> = {
  PENDING: "bg-muted text-muted-foreground",
  INDEXING: "bg-primary/10 text-primary",
  DONE: "bg-green-600/10 text-green-700 dark:text-green-400",
  FAILED: "bg-destructive/10 text-destructive",
};

interface DocumentStatusBadgeProps {
  status: DocumentStatus;
}

/**
 * 문서 인덱싱 상태를 색상 배지로 표시한다.
 *
 * @param status 문서 상태
 */
export default function DocumentStatusBadge({ status }: DocumentStatusBadgeProps) {
  const inProgress = status === "PENDING" || status === "INDEXING";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
        STATUS_CLASS[status]
      )}
    >
      {inProgress && <span className="size-1.5 rounded-full bg-current animate-pulse" />}
      {STATUS_LABEL[status]}
    </span>
  );
}
