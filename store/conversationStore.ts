import { create } from "zustand";
import {
  deleteConversation as deleteConversationApi,
  fetchConversations as fetchConversationsApi,
} from "@/lib/api/conversation";
import type { ConversationItem } from "@/lib/api/conversation";
import { getErrorMessage } from "@/lib/api/document";

interface ConversationState {
  conversations: ConversationItem[];
  isLoading: boolean;
  error: string | null;

  fetchConversations: () => Promise<void>;
  touchConversation: (id: number, title: string) => void;
  removeConversation: (id: number) => Promise<void>;
  reset: () => void;
}

export const useConversationStore = create<ConversationState>((set) => ({
  conversations: [],
  isLoading: false,
  error: null,

  /**
   * 서버에서 내 대화 목록을 불러온다.
   */
  fetchConversations: async () => {
    set({ isLoading: true });
    try {
      const conversations = await fetchConversationsApi();
      if (!Array.isArray(conversations)) {
        set({ error: "대화 목록 응답 형식이 올바르지 않습니다. 다시 로그인해주세요." });
        return;
      }
      set({ conversations, error: null });
    } catch (error) {
      set({ error: getErrorMessage(error, "대화 목록을 불러오지 못했습니다.") });
    } finally {
      set({ isLoading: false });
    }
  },

  /**
   * 질문을 보낸 대화를 목록 맨 위로 올린다. (새 대화면 추가)
   * 목록을 다시 조회하지 않고 SSE conversation 이벤트만으로 사이드바를 갱신하기 위함.
   */
  touchConversation: (id, title) =>
    set((state) => {
      const now = new Date().toISOString();
      const existing = state.conversations.find((conversation) => conversation.id === id);
      const updated: ConversationItem = existing
        ? { ...existing, updatedAt: now }
        : { id, title, createdAt: now, updatedAt: now };
      return {
        conversations: [updated, ...state.conversations.filter((conversation) => conversation.id !== id)],
      };
    }),

  /**
   * 대화를 삭제하고 목록에서 제거한다.
   * 실패 시 서버 메시지를 담아 예외를 다시 던져 호출부에서 표시할 수 있게 한다.
   */
  removeConversation: async (id) => {
    try {
      await deleteConversationApi(id);
      set((state) => ({
        conversations: state.conversations.filter((conversation) => conversation.id !== id),
      }));
    } catch (error) {
      throw new Error(getErrorMessage(error, "대화 삭제에 실패했습니다."));
    }
  },

  /**
   * 로그아웃 시 다른 사용자에게 이전 목록이 보이지 않도록 초기화한다.
   */
  reset: () => set({ conversations: [], isLoading: false, error: null }),
}));
