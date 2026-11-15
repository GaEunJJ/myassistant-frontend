"use client";

import { useDocumentStore } from "@/store/documentStore";
import { isInProgress } from "@/lib/api/document";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import DocumentUploadArea from "./DocumentUploadArea";
import DocumentListItem from "./DocumentListItem";

/**
 * 문서 업로드와 내 문서 목록(상태 확인/삭제)을 한 곳에서 관리하는 다이얼로그.
 * 목록 데이터와 polling은 상위(useDocumentPolling)에서 관리하므로,
 * 다이얼로그를 닫아도 인덱싱 진행 상황이 버튼 배지에 반영된다.
 */
export default function DocumentManagerDialog() {
  const documents = useDocumentStore((state) => state.documents);
  const isLoading = useDocumentStore((state) => state.isLoading);
  const error = useDocumentStore((state) => state.error);

  const inProgressCount = documents.filter((document) => isInProgress(document.status)).length;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          내 문서
          {inProgressCount > 0 ? (
            <span className="ml-1 inline-flex items-center gap-1 text-xs text-primary">
              <span className="size-1.5 rounded-full bg-current animate-pulse" />
              {inProgressCount}
            </span>
          ) : (
            documents.length > 0 && (
              <span className="ml-1 text-xs text-muted-foreground">{documents.length}</span>
            )
          )}
        </Button>
      </DialogTrigger>

      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>내 문서</DialogTitle>
          <DialogDescription>
            업로드한 문서를 기반으로 답변합니다. 인덱싱이 완료된 문서만 검색에 사용됩니다.
          </DialogDescription>
        </DialogHeader>

        <DocumentUploadArea />

        <div className="min-h-0 flex-1 overflow-y-auto">
          {error && <p className="mb-2 text-sm text-destructive">{error}</p>}

          {documents.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {isLoading ? "불러오는 중..." : "아직 업로드한 문서가 없습니다."}
            </p>
          ) : (
            <ul className="space-y-2">
              {documents.map((document) => (
                <DocumentListItem key={document.id} document={document} />
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
