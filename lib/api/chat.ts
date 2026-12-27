import type { SourceInfo } from "@/store/chatStore";

/** conversation 이벤트 데이터: 답변이 저장되는 대화 정보 */
export interface ConversationEvent {
  conversationId: number;
  title: string;
}

interface StreamChatOptions {
  /** 사용자 질문 */
  message: string;
  /** 이어갈 대화 ID (null이면 서버가 새 대화를 만든다) */
  conversationId: number | null;
  /** 대화 정보 수신 시 호출 (스트림의 첫 이벤트) */
  onConversation: (conversation: ConversationEvent) => void;
  /** 답변에 사용된 출처(파일명/페이지/청크 순번 목록) 수신 시 호출 */
  onSources: (sources: SourceInfo[]) => void;
  /** 답변 토큰 수신 시마다 호출 */
  onChunk: (chunk: string) => void;
  /** 스트리밍 완료 시 호출 */
  onDone: () => void;
  /** 답변 중지용 신호 (abort 시 연결을 끊고, 서버는 받은 데까지의 답변을 저장한다) */
  signal?: AbortSignal;
}

/**
 * fetch API 기반 SSE 스트리밍으로 AI 채팅 응답과 출처를 수신한다.
 * EventSource는 Authorization 헤더와 POST 본문을 지원하지 않아 fetch 방식 사용.
 * 질문은 URL이 아닌 POST 본문으로 보내 접속 로그 · 브라우저 기록에 남지 않게 한다.
 * 이벤트 순서: conversation → sources → token N건 [→ error]
 *
 * @param options 질문, 대화 ID, 이벤트별 콜백, 중지 신호
 * @throws ChatStreamError 서버가 오류 상태(401 포함)로 응답했거나 error 이벤트를 보낸 경우
 * @throws DOMException(name="AbortError") signal로 중지한 경우 (isAbortError로 구분)
 */
export const streamChat = async ({
  message,
  conversationId,
  onConversation,
  onSources,
  onChunk,
  onDone,
  signal,
}: StreamChatOptions): Promise<void> => {
  const token = localStorage.getItem("token");
  const url = `${process.env.NEXT_PUBLIC_API_URL}/api/chat/stream`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    // conversationId가 null이면 생략되어 서버가 새 대화를 만든다
    body: JSON.stringify(conversationId != null ? { message, conversationId } : { message }),
    // abort되면 fetch와 진행 중인 reader.read()가 AbortError로 중단된다
    signal,
  });

  // fetch는 4xx/5xx에서도 예외를 던지지 않으므로 상태 코드를 직접 확인
  if (response.status === 401) {
    // axios 인터셉터와 동일하게 토큰 삭제 후 로그인 페이지로 이동
    localStorage.removeItem("token");
    window.location.href = "/login";
    throw new ChatStreamError("로그인이 만료되었습니다. 다시 로그인해주세요.");
  }
  if (!response.ok) {
    throw new ChatStreamError(await readErrorMessage(response));
  }

  if (!response.body) {
    onDone();
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  // fetch 청크 경계가 SSE 이벤트 경계와 일치하지 않을 수 있어 완전한 이벤트가 쌓일 때까지 버퍼링
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    // SSE 이벤트는 빈 줄("\n\n")로 구분됨
    const rawEvents = buffer.split("\n\n");
    buffer = rawEvents.pop() ?? "";

    for (const rawEvent of rawEvents) {
      const { event, data } = parseEvent(rawEvent);
      if (event === "conversation") {
        onConversation(JSON.parse(data) as ConversationEvent);
      } else if (event === "sources") {
        onSources(JSON.parse(data) as SourceInfo[]);
      } else if (event === "token") {
        onChunk(data);
      } else if (event === "error") {
        // 서버가 답변 생성 중 오류를 SSE 이벤트로 알린 경우
        throw new ChatStreamError(data);
      }
    }
  }

  onDone();
};

/**
 * 채팅 스트리밍 요청 실패 시 사용자에게 보여줄 메시지를 담는 오류.
 */
export class ChatStreamError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ChatStreamError";
  }
}

/**
 * 사용자가 답변을 중지해서(AbortController.abort) 발생한 오류인지 확인한다.
 *
 * @param error catch로 잡은 오류
 * @return 중지로 인한 오류이면 true
 */
export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/**
 * 실패 응답 본문에서 서버 오류 메시지를 꺼낸다. JSON이 아니거나 message가 없으면 기본 메시지를 반환한다.
 *
 * @param response 실패한 fetch 응답
 * @return 표시할 오류 메시지
 */
async function readErrorMessage(response: Response): Promise<string> {
  const fallback = `답변을 받지 못했습니다. 잠시 후 다시 시도해주세요. (오류 코드: ${response.status})`;
  try {
    const text = await response.text();
    // SSE 엔드포인트는 Accept: text/event-stream으로 요청하므로, 서버 오류 본문도
    // `data:{"message":"..."}` 형태의 SSE로 직렬화되어 온다. 일반 JSON 본문도 함께 처리한다.
    const json = text.trimStart().startsWith("data:") ? parseEvent(text.trim()).data : text;
    const body: unknown = JSON.parse(json);
    if (typeof body === "object" && body !== null && "message" in body && typeof body.message === "string") {
      return body.message;
    }
  } catch {
    // 파싱할 수 없는 응답은 기본 메시지 사용
  }
  return fallback;
}

/**
 * SSE 이벤트 블록에서 event 타입과 data 값을 추출한다.
 *
 * @param rawEvent "event: ...\ndata: ..." 형태의 SSE 이벤트 블록
 * @return 이벤트 타입과 data 문자열
 */
function parseEvent(rawEvent: string): { event: string; data: string } {
  let event = "message";
  const dataLines: string[] = [];

  for (const line of rawEvent.split("\n")) {
    if (line.startsWith("event:")) {
      event = line.replace(/^event:\s*/, "");
    } else if (line.startsWith("data:")) {
      // "data:" 만 제거하고 trim 하지 않음 — LLM 토큰은 앞 공백이 단어 구분자
      dataLines.push(line.replace(/^data:/, ""));
    }
  }

  return { event, data: dataLines.join("\n") };
}
