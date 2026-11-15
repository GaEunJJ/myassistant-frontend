"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchMessages } from "@/lib/api/conversation";
import { getErrorMessage } from "@/lib/api/document";
import { useChatStore } from "@/store/chatStore";
import { useConversationStore } from "@/store/conversationStore";

/**
 * 사용자별로 마지막으로 보던 대화 ID를 저장하는 localStorage 키를 만든다.
 *
 * @param username 사용자 아이디
 * @returns localStorage 키
 */
const lastConversationKey = (username: string) => `lastConversationId:${username}`;

/**
 * localStorage 접근은 사생활 보호 모드 등에서 예외가 날 수 있으므로 감싸서 사용한다.
 *
 * @param action localStorage 작업
 * @returns 작업 결과, 실패 시 null
 */
function safeStorage<T>(action: () => T): T | null {
  try {
    return action();
  } catch {
    return null;
  }
}

/**
 * 대화 목록 조회, 대화 열기/새 대화 시작, 새로고침 시 마지막 대화 복원을 담당하는 훅.
 *
 * @param username 로그인한 사용자 아이디 (비로그인이면 null → 아무것도 하지 않음)
 * @returns 대화 전환 함수와 메시지 로딩 상태
 */
export function useConversationSession(username: string | null) {
  const fetchConversations = useConversationStore((state) => state.fetchConversations);
  const conversationId = useChatStore((state) => state.conversationId);
  const setConversation = useChatStore((state) => state.setConversation);

  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  /**
   * 저장된 대화를 열어 메시지를 화면에 복원한다.
   */
  const openConversation = useCallback(
    async (id: number) => {
      setIsLoadingMessages(true);
      setLoadError(null);
      try {
        const messages = await fetchMessages(id);
        setConversation(id, messages);
      } catch (error) {
        setLoadError(getErrorMessage(error, "대화를 불러오지 못했습니다."));
        setConversation(null, []);
      } finally {
        setIsLoadingMessages(false);
      }
    },
    [setConversation]
  );

  /**
   * 빈 화면으로 새 대화를 시작한다. (대화는 첫 질문을 보낼 때 서버에서 생성됨)
   */
  const startNewConversation = useCallback(() => {
    setLoadError(null);
    setConversation(null, []);
  }, [setConversation]);

  // 현재 대화 ID를 기억해 두었다가 새로고침 시 복원
  useEffect(() => {
    if (!username) return;
    safeStorage(() => {
      if (conversationId == null) {
        localStorage.removeItem(lastConversationKey(username));
      } else {
        localStorage.setItem(lastConversationKey(username), String(conversationId));
      }
    });
  }, [username, conversationId]);

  // 로그인 직후: 대화 목록을 불러오고, 마지막으로 보던 대화가 목록에 있으면 다시 연다
  useEffect(() => {
    if (!username) return;

    const restore = async () => {
      await fetchConversations();
      const savedId = Number(safeStorage(() => localStorage.getItem(lastConversationKey(username))));
      const exists = useConversationStore
        .getState()
        .conversations.some((conversation) => conversation.id === savedId);
      // 이미 다른 대화를 보고 있으면(사용자가 먼저 선택) 덮어쓰지 않는다
      if (savedId && exists && useChatStore.getState().conversationId == null) {
        await openConversation(savedId);
      }
    };
    restore();
  }, [username, fetchConversations, openConversation]);

  return { openConversation, startNewConversation, isLoadingMessages, loadError };
}
