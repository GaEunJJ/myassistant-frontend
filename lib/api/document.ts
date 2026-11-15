import axios from "axios";
import apiClient from "./client";

/** 문서 인덱싱 상태 (백엔드 DocumentStatus와 동일) */
export type DocumentStatus = "PENDING" | "INDEXING" | "DONE" | "FAILED";

/** 문서 목록/업로드 응답 항목 */
export interface DocumentItem {
  id: number;
  filename: string;
  status: DocumentStatus;
  chunkCount: number | null;
  errorMessage: string | null;
  createdAt: string;
}

interface UploadResponse {
  message: string;
  document: DocumentItem;
}

/**
 * 인덱싱이 아직 끝나지 않은 상태인지 확인한다.
 *
 * @param status 문서 상태
 * @returns PENDING 또는 INDEXING이면 true
 */
export const isInProgress = (status: DocumentStatus): boolean =>
  status === "PENDING" || status === "INDEXING";

/**
 * 문서 파일을 업로드한다. 인덱싱은 백그라운드에서 비동기 처리된다.
 *
 * @param file 업로드할 파일
 * @returns 안내 메시지와 생성된 문서(status: PENDING)
 */
export const uploadDocument = async (file: File): Promise<UploadResponse> => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await apiClient.post<UploadResponse>("/api/documents/upload", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
  return response.data;
};

/**
 * 내 문서 목록을 최신 업로드 순으로 조회한다.
 *
 * @returns 문서 목록
 */
export const fetchDocuments = async (): Promise<DocumentItem[]> => {
  const response = await apiClient.get<DocumentItem[]>("/api/documents");
  return response.data;
};

/**
 * 문서와 해당 문서의 벡터 데이터를 삭제한다.
 *
 * @param id 삭제할 문서 ID
 */
export const deleteDocument = async (id: number): Promise<void> => {
  await apiClient.delete(`/api/documents/${id}`);
};

/**
 * API 오류에서 사용자에게 보여줄 메시지를 꺼낸다.
 *
 * @param error catch로 받은 오류
 * @param fallback 서버 메시지가 없을 때 사용할 기본 메시지
 * @returns 표시할 오류 메시지
 */
export const getErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError<{ message?: string }>(error) && error.response?.data?.message) {
    return error.response.data.message;
  }
  return fallback;
};
