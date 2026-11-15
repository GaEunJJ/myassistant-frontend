"use client";

import { useRef, useState } from "react";
import { getErrorMessage, MAX_FILE_SIZE_MB, uploadDocument, validateUploadFile } from "@/lib/api/document";
import { useDocumentStore } from "@/store/documentStore";

type UploadStatus = "idle" | "uploading" | "success" | "error";

/**
 * 파일 선택 및 업로드 영역.
 * 업로드 성공 시 응답으로 받은 문서를 목록 스토어에 바로 추가한다.
 */
export default function DocumentUploadArea() {
  const addDocument = useDocumentStore((state) => state.addDocument);
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [message, setMessage] = useState("");
  const [fileName, setFileName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);

    // 형식/크기 사전 검사: 통과하지 못하면 서버로 전송하지 않음
    const validationError = validateUploadFile(file);
    if (validationError) {
      setStatus("error");
      setMessage(validationError);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    setStatus("uploading");
    setMessage("");

    try {
      const response = await uploadDocument(file);
      addDocument(response.document);
      setStatus("success");
      setMessage(response.message);
    } catch (error) {
      setStatus("error");
      setMessage(getErrorMessage(error, "업로드에 실패했습니다. 다시 시도해주세요."));
    } finally {
      // 같은 파일 재업로드를 위해 input 초기화
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        className="flex w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/30 px-4 py-6 transition-colors hover:border-muted-foreground/60 disabled:cursor-not-allowed disabled:opacity-60"
        onClick={() => inputRef.current?.click()}
        disabled={status === "uploading"}
      >
        <span className="text-sm text-muted-foreground">클릭하여 파일 선택</span>
        <span className="mt-1 text-xs text-muted-foreground/60">PDF, DOCX, TXT 지원 · 최대 {MAX_FILE_SIZE_MB}MB</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx,.txt"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* 상태 메시지 */}
      {status === "uploading" && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="inline-block size-3 rounded-full bg-primary animate-pulse" />
          <span className="truncate">{fileName} 업로드 중...</span>
        </div>
      )}
      {status === "success" && <p className="text-sm text-green-600">{message}</p>}
      {status === "error" && <p className="text-sm text-destructive">{message}</p>}
    </div>
  );
}
