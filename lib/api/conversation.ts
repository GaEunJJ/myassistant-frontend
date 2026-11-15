import apiClient from "./client";
import type { Message, SourceInfo } from "@/store/chatStore";

/** 대화 목록 항목 */
export interface ConversationItem {
  id: number;
  title: string;
  createdAt: string;
  updatedAt: string;
}

/** 서버에 저장된 대화 메시지 */
interface ChatMessageItem {
  id: number;
  role: "USER" | "ASSISTANT";
  content: string;
  sources: SourceInfo[];
  createdAt: string;
}

/**
 * 내 대화 목록을 최근 활동 순으로 조회한다.
 *
 * @returns 대화 목록
 */
export const fetchConversations = async (): Promise<ConversationItem[]> => {
  const response = await apiClient.get<ConversationItem[]>("/api/conversations");
  return response.data;
};

/**
 * 대화의 메시지를 시간순으로 조회해 화면용 Message 형태로 변환한다.
 *
 * @param conversationId 대화 ID
 * @returns 화면에 그릴 메시지 목록
 */
export const fetchMessages = async (conversationId: number): Promise<Message[]> => {
  const response = await apiClient.get<ChatMessageItem[]>(`/api/conversations/${conversationId}/messages`);
  if (!Array.isArray(response.data)) {
    throw new Error("대화 메시지 응답 형식이 올바르지 않습니다.");
  }
  return response.data.map((message) => ({
    id: `saved-${message.id}`,
    role: message.role === "USER" ? "user" : "assistant",
    content: message.content,
    sources: message.sources,
  }));
};

/**
 * 대화와 그 메시지를 삭제한다.
 *
 * @param conversationId 삭제할 대화 ID
 */
export const deleteConversation = async (conversationId: number): Promise<void> => {
  await apiClient.delete(`/api/conversations/${conversationId}`);
};
