"use client";

import { useState } from "react";
import { isInProgress } from "@/lib/api/document";
import type { DocumentItem } from "@/lib/api/document";
import { useDocumentStore } from "@/store/documentStore";
import { Button } from "@/components/ui/button";
import DocumentStatusBadge from "./DocumentStatusBadge";

const dateFormatter = new Intl.DateTimeFormat("ko-KR", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

interface DocumentListItemProps {
  document: DocumentItem;
}

/**
 * 문서 1건을 표시하는 행.
 * 삭제는 실수 방지를 위해 "삭제" → "확인" 2단계로 진행한다.
 *
 * @param document 표시할 문서
 */
export default function DocumentListItem({ document }: DocumentListItemProps) {
  const removeDocument = useDocumentStore((state) => state.removeDocument);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // 인덱싱 중 삭제는 서버에서 409로 막으므로 버튼도 비활성화
  const deletable = !isInProgress(document.status);

  const handleDelete = async () => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await removeDocument(document.id);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "문서 삭제에 실패했습니다.");
      setIsDeleting(false);
      setIsConfirming(false);
    }
  };

  return (
    <li className="flex flex-col gap-1 rounded-lg border px-3 py-2.5">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-sm font-medium" title={document.filename}>
          {document.filename}
        </span>
        <DocumentStatusBadge status={document.status} />
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          {dateFormatter.format(new Date(document.createdAt))}
          {document.status === "DONE" && document.chunkCount != null && ` · 청크 ${document.chunkCount}개`}
        </span>

        {isConfirming ? (
          <div className="flex gap-1">
            <Button variant="ghost" size="xs" onClick={() => setIsConfirming(false)} disabled={isDeleting}>
              취소
            </Button>
            <Button variant="destructive" size="xs" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? "삭제 중..." : "삭제 확인"}
            </Button>
          </div>
        ) : (
          <Button
            variant="ghost"
            size="xs"
            onClick={() => setIsConfirming(true)}
            disabled={!deletable}
            title={deletable ? undefined : "인덱싱이 끝난 후 삭제할 수 있습니다"}
          >
            삭제
          </Button>
        )}
      </div>

      {document.status === "FAILED" && document.errorMessage && (
        <p className="text-xs text-destructive">{document.errorMessage}</p>
      )}
      {deleteError && <p className="text-xs text-destructive">{deleteError}</p>}
    </li>
  );
}
