import { create } from "zustand";
import {
  deleteDocument as deleteDocumentApi,
  fetchDocuments as fetchDocumentsApi,
  getErrorMessage,
} from "@/lib/api/document";
import type { DocumentItem } from "@/lib/api/document";

interface DocumentState {
  documents: DocumentItem[];
  isLoading: boolean;
  error: string | null;

  fetchDocuments: () => Promise<void>;
  addDocument: (document: DocumentItem) => void;
  removeDocument: (id: number) => Promise<void>;
  reset: () => void;
}

export const useDocumentStore = create<DocumentState>((set) => ({
  documents: [],
  isLoading: false,
  error: null,

  /**
   * 서버에서 내 문서 목록을 다시 불러온다. (인덱싱 상태 polling에도 사용)
   */
  fetchDocuments: async () => {
    set({ isLoading: true });
    try {
      const documents = await fetchDocumentsApi();
      // 인증 리다이렉트 HTML 등 배열이 아닌 응답이 와도 화면이 깨지지 않도록 방어
      if (!Array.isArray(documents)) {
        set({ error: "문서 목록 응답 형식이 올바르지 않습니다. 다시 로그인해주세요." });
        return;
      }
      set({ documents, error: null });
    } catch (error) {
      set({ error: getErrorMessage(error, "문서 목록을 불러오지 못했습니다.") });
    } finally {
      set({ isLoading: false });
    }
  },

  /**
   * 업로드 직후 응답으로 받은 문서를 목록 맨 앞에 추가한다.
   * polling 결과를 기다리지 않고 바로 PENDING 상태를 보여주기 위함.
   */
  addDocument: (document) =>
    set((state) => ({
      documents: [document, ...state.documents.filter((d) => d.id !== document.id)],
    })),

  /**
   * 문서를 삭제하고 목록에서 제거한다.
   * 실패 시 서버 메시지를 담아 예외를 다시 던져 호출부에서 표시할 수 있게 한다.
   */
  removeDocument: async (id) => {
    try {
      await deleteDocumentApi(id);
      set((state) => ({ documents: state.documents.filter((d) => d.id !== id) }));
    } catch (error) {
      throw new Error(getErrorMessage(error, "문서 삭제에 실패했습니다."));
    }
  },

  /**
   * 로그아웃 시 다른 사용자에게 이전 목록이 보이지 않도록 초기화한다.
   */
  reset: () => set({ documents: [], isLoading: false, error: null }),
}));
