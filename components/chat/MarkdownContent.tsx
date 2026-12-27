import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

interface MarkdownContentProps {
  /** 마크다운 원문 (스트리밍 중에는 일부만 도착한 상태일 수 있음) */
  content: string;
  /** 마지막 블록 끝에 스트리밍 커서를 표시할지 여부 */
  showCursor?: boolean;
}

/**
 * 마크다운 요소별 Tailwind 스타일.
 * - typography 플러그인 없이 말풍선 크기(text-sm)에 맞춰 직접 지정한다.
 * - 원문 HTML은 react-markdown 기본 설정대로 실행하지 않고 글자로 보여준다 (XSS 방지).
 */
const markdownComponents: Components = {
  p: ({ children }) => <p className="leading-relaxed">{children}</p>,
  h1: ({ children }) => <h1 className="text-base font-semibold">{children}</h1>,
  h2: ({ children }) => <h2 className="text-base font-semibold">{children}</h2>,
  h3: ({ children }) => <h3 className="font-semibold">{children}</h3>,
  h4: ({ children }) => <h4 className="font-semibold">{children}</h4>,
  ul: ({ children }) => <ul className="list-disc space-y-1 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal space-y-1 pl-5">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-border pl-3 text-muted-foreground">{children}</blockquote>
  ),
  hr: () => <hr className="border-border" />,
  // 외부 링크는 새 탭으로 열고, 열린 페이지가 이 탭을 조작하지 못하게 noopener 지정
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
      {children}
    </a>
  ),
  // 이미지는 렌더링하지 않고 대체 텍스트만 표시한다.
  // 문서에 심어진 지시로 AI가 외부 이미지 URL을 만들면, 화면에 표시되는 순간 그 서버로 요청이 나가 정보가 샐 수 있기 때문
  img: ({ alt }) => <span className="text-muted-foreground">[이미지{alt ? `: ${alt}` : ""}]</span>,
  // 코드 블록(pre > code)은 가로 스크롤, 인라인 코드는 배경만 살짝 준다
  pre: ({ children }) => (
    <pre className="overflow-x-auto rounded-lg bg-background p-3 text-xs [&_code]:bg-transparent [&_code]:p-0">
      {children}
    </pre>
  ),
  code: ({ children }) => <code className="rounded bg-background px-1 py-0.5 font-mono text-xs">{children}</code>,
  // 표가 말풍선보다 넓으면 표만 가로 스크롤 (모바일 대응)
  table: ({ children }) => (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-xs">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="border border-border px-2 py-1 text-left font-semibold">{children}</th>,
  td: ({ children }) => <td className="border border-border px-2 py-1">{children}</td>,
};

/**
 * AI 답변(마크다운)을 HTML 요소로 렌더링한다. (GFM: 표, 취소선, 체크리스트 지원)
 * - 스트리밍 중 아직 닫히지 않은 `**굵` 같은 문법은 닫히는 토큰이 도착하면 자동으로 다시 그려진다.
 *
 * @param content 마크다운 원문
 * @param showCursor 스트리밍 커서 표시 여부
 * @return 렌더링된 답변 본문
 */
export default function MarkdownContent({ content, showCursor = false }: MarkdownContentProps) {
  return (
    <div
      className={cn(
        "space-y-3 break-words",
        // 커서를 마지막 블록(문단/목록 등) 끝에 붙여 글자를 따라 움직이게 한다
        showCursor &&
          "[&>:last-child]:after:ml-0.5 [&>:last-child]:after:inline-block [&>:last-child]:after:h-4 [&>:last-child]:after:w-1 [&>:last-child]:after:animate-pulse [&>:last-child]:after:bg-current [&>:last-child]:after:align-middle [&>:last-child]:after:content-['']"
      )}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
