"use client";

import { useEffect } from "react";
import { useDocumentStore } from "@/store/documentStore";
import { isInProgress } from "@/lib/api/document";

// 인덱싱 상태 확인 주기 (ms)
const POLLING_INTERVAL_MS = 3000;

/**
 * 문서 목록을 불러오고, 인덱싱 중인 문서가 있는 동안만 주기적으로 상태를 다시 조회한다.
 * 모든 문서가 DONE/FAILED가 되면 polling을 멈춘다.
 *
 * @param enabled 로그인 상태 등 polling 활성화 조건
 */
export function useDocumentPolling(enabled: boolean) {
  const documents = useDocumentStore((state) => state.documents);
  const fetchDocuments = useDocumentStore((state) => state.fetchDocuments);

  const hasInProgress = documents.some((document) => isInProgress(document.status));

  // 최초 진입 시 목록 1회 조회
  useEffect(() => {
    if (enabled) {
      fetchDocuments();
    }
  }, [enabled, fetchDocuments]);

  // 인덱싱 중인 문서가 있을 때만 interval 실행
  useEffect(() => {
    if (!enabled || !hasInProgress) return;

    const timer = setInterval(fetchDocuments, POLLING_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [enabled, hasInProgress, fetchDocuments]);
}
