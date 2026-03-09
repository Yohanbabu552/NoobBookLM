/**
 * ChatMessages Component
 * Educational Note: Displays the conversation message list with user and AI messages.
 * - User messages: Right-aligned, simple styling
 * - AI messages: Left-aligned with markdown rendering and citation support
 * - Citations appear as hoverable badges that show source content
 * - Shows a loading indicator when waiting for AI response
 */

import React, { useRef, useEffect, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CircleNotch, FileText, Copy, Check, DownloadSimple, Globe } from '@phosphor-icons/react';
import type { Message } from '../../lib/api/chats';
import { parseCitations } from '../../lib/citations';
import { CitationBadge } from './CitationBadge';
import { sourcesAPI } from '../../lib/api/sources';
import { Button } from '../ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../ui/tooltip';

interface ChatMessagesProps {
  messages: Message[];
  sending: boolean;
  projectId: string;
  /** Called when a citation or source is clicked — opens source in right panel */
  onViewSource?: (sourceId: string, sourceName?: string) => void;
}

/**
 * Shared markdown component configurations
 * Educational Note: These define how different markdown elements are rendered.
 * Extracted as a constant to be reused across text segments.
 * Using 'as const' and explicit any typing for react-markdown compatibility.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const markdownComponents: Record<string, React.FC<any>> = {
  // Headers
  h1: ({ children }: { children: React.ReactNode }) => (
    <h1 className="text-lg font-bold mt-4 mb-2 first:mt-0">{children}</h1>
  ),
  h2: ({ children }: { children: React.ReactNode }) => (
    <h2 className="text-base font-bold mt-4 mb-2 first:mt-0">{children}</h2>
  ),
  h3: ({ children }: { children: React.ReactNode }) => (
    <h3 className="text-sm font-bold mt-3 mb-1 first:mt-0">{children}</h3>
  ),
  // Paragraphs - inline-block allows citations to sit next to text
  p: ({ children }: { children: React.ReactNode }) => (
    <p className="text-sm mb-2 last:mb-0">{children}</p>
  ),
  // Lists
  ul: ({ children }: { children: React.ReactNode }) => (
    <ul className="text-sm list-disc pl-4 mb-2 space-y-1">{children}</ul>
  ),
  ol: ({ children }: { children: React.ReactNode }) => (
    <ol className="text-sm list-decimal pl-4 mb-2 space-y-1">{children}</ol>
  ),
  li: ({ children }: { children: React.ReactNode }) => (
    <li className="text-sm">{children}</li>
  ),
  // Code blocks
  code: ({ className, children, ...props }: { className?: string; children: React.ReactNode }) => {
    const content = String(children).replace(/\n$/, '');
    const hasNewlines = content.includes('\n');
    const isBlock = className || hasNewlines;

    if (!isBlock) {
      return (
        <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono break-all">
          {children}
        </code>
      );
    }
    return (
      <code className="text-xs font-mono whitespace-pre" {...props}>
        {children}
      </code>
    );
  },
  pre: ({ children }: { children: React.ReactNode }) => (
    <pre className="my-2 overflow-x-auto max-w-full !bg-stone-900 !text-stone-100 p-3 rounded-lg">
      {children}
    </pre>
  ),
  // Links — only open external (http/https) links in new tab
  a: ({ href, children }: { href?: string; children: React.ReactNode }) => {
    const isExternal = href?.startsWith('http://') || href?.startsWith('https://');
    return (
      <a
        href={href}
        target={isExternal ? '_blank' : undefined}
        rel={isExternal ? 'noopener noreferrer' : undefined}
        className="text-primary underline hover:no-underline break-all"
      >
        {children}
      </a>
    );
  },
  // Bold and italic
  strong: ({ children }: { children: React.ReactNode }) => (
    <strong className="font-semibold">{children}</strong>
  ),
  em: ({ children }: { children: React.ReactNode }) => (
    <em className="italic">{children}</em>
  ),
  // Blockquotes
  blockquote: ({ children }: { children: React.ReactNode }) => (
    <blockquote className="border-l-2 border-primary/50 pl-3 italic text-muted-foreground my-2">
      {children}
    </blockquote>
  ),
  // Horizontal rule
  hr: () => <hr className="border-border my-4" />,
  // Tables
  table: ({ children }: { children: React.ReactNode }) => (
    <div className="overflow-x-auto my-3 max-w-full">
      <table className="min-w-full text-sm border-collapse border border-border rounded-lg">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }: { children: React.ReactNode }) => (
    <thead className="bg-muted/70">{children}</thead>
  ),
  tbody: ({ children }: { children: React.ReactNode }) => (
    <tbody className="divide-y divide-border">{children}</tbody>
  ),
  tr: ({ children }: { children: React.ReactNode }) => (
    <tr className="hover:bg-muted/30">{children}</tr>
  ),
  th: ({ children }: { children: React.ReactNode }) => (
    <th className="px-3 py-2 text-left font-semibold border-b border-border">
      {children}
    </th>
  ),
  td: ({ children }: { children: React.ReactNode }) => (
    <td className="px-3 py-2 border-b border-border">{children}</td>
  ),
  // Images
  img: ({ src, alt }: { src?: string; alt?: string }) => (
    <img
      src={src}
      alt={alt || ''}
      className="max-w-full h-auto rounded-lg my-2"
    />
  ),
  // Strikethrough
  del: ({ children }: { children: React.ReactNode }) => (
    <del className="line-through text-muted-foreground">{children}</del>
  ),
};

/**
 * User Message Component
 * Educational Note: Right-aligned with light tint background, no avatar
 */
const UserMessage: React.FC<{ content: string }> = ({ content }) => (
  <div className="flex justify-end w-full">
    <div className="max-w-[75%] min-w-0">
      <div className="bg-primary/10 text-foreground rounded-2xl rounded-tr-sm px-4 py-2.5 min-w-0">
        <p className="text-sm whitespace-pre-wrap break-words">{content}</p>
      </div>
    </div>
  </div>
);

/**
 * AI Message Component
 * Educational Note: Left-aligned with full markdown rendering support.
 * Now handles citations with [[cite:CHUNK_ID]] format.
 * Chunk ID format: {source_id}_page_{page}_chunk_{n} OR web_{index}_{hash}
 *
 * Citation Strategy:
 * 1. Pre-process content: Convert [[cite:chunk_id]] to markdown links [#N](cite:chunk_id)
 * 2. Render through single ReactMarkdown instance (preserves inline flow)
 * 3. Custom 'a' component detects cite: links and renders CitationBadge
 * 4. For web citations, pass URL and title from metadata
 */
interface AIMessageProps {
  message: Message;
  projectId: string;
  onViewSource?: (sourceId: string, sourceName?: string) => void;
}

/**
 * Message Action Buttons Component
 * Educational Note: Copy and Download buttons for AI messages,
 * similar to ChatGPT/Gemini UX pattern.
 */
interface MessageActionsProps {
  content: string;
}

const MessageActions: React.FC<MessageActionsProps> = ({ content }) => {
  const [copied, setCopied] = useState(false);

  /**
   * Copy message content to clipboard
   * Educational Note: Uses modern Clipboard API with visual feedback
   */
  const handleCopy = async () => {
    try {
      // Remove citation markers for cleaner copied text
      const cleanContent = content.replace(/\[\[cite:[^\]]+\]\]/g, '');
      await navigator.clipboard.writeText(cleanContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  /**
   * Download message as markdown file
   * Educational Note: Creates a blob and triggers download
   */
  const handleDownload = () => {
    // Remove citation markers for cleaner downloaded text
    const cleanContent = content.replace(/\[\[cite:[^\]]+\]\]/g, '');
    const blob = new Blob([cleanContent], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `response-${Date.now()}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <TooltipProvider>
      <div className="flex items-center gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCopy}
              className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
            >
              {copied ? (
                <Check size={14} weight="bold" className="text-green-600" />
              ) : (
                <Copy size={14} />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <p className="text-xs">{copied ? 'Copied!' : 'Copy'}</p>
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDownload}
              className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
            >
              <DownloadSimple size={14} />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <p className="text-xs">Download</p>
          </TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
};

/**
 * Source Footer Item Component
 * Educational Note: Fetches and displays a source name for source-level citations.
 * Source-level citations use the bare source UUID (not chunk_id) when the AI
 * answers from source summaries instead of embedded chunks.
 */
interface SourceFooterItemProps {
  citationNumber: number;
  sourceId: string;
  projectId: string;
  onViewSource?: (sourceId: string, sourceName?: string) => void;
}

const SourceFooterItem: React.FC<SourceFooterItemProps> = ({
  citationNumber,
  sourceId,
  projectId,
  onViewSource,
}) => {
  const [sourceName, setSourceName] = useState<string | null>(null);

  useEffect(() => {
    // Fetch source metadata to get the display name
    sourcesAPI.listSources(projectId).then((sources) => {
      const source = sources.find((s: { id: string }) => s.id === sourceId);
      if (source) {
        setSourceName(source.name || source.original_filename || sourceId);
      }
    }).catch(() => {
      // Silently fail — will just show the citation number
    });
  }, [sourceId, projectId]);

  return (
    <button
      onClick={() => {
        if (onViewSource) {
          onViewSource(sourceId, sourceName || undefined);
        }
      }}
      className="flex items-center gap-1 text-[11px] text-muted-foreground/60 hover:text-primary transition-colors cursor-pointer"
    >
      <FileText size={10} />
      <span className="font-medium">[{citationNumber}]</span>
      {sourceName && (
        <span className="truncate max-w-[200px]">{sourceName}</span>
      )}
    </button>
  );
};

const AIMessage: React.FC<AIMessageProps> = ({ message, projectId, onViewSource }) => {
  const content = message.content;
  const citationMetadata = message.metadata?.citation_metadata || {};

  // Parse citations from content to get citation numbers
  const { uniqueCitations, markerToNumber } = useMemo(
    () => parseCitations(content),
    [content]
  );

  // Pre-process content: Convert citations and images to markdown format
  const processedContent = useMemo(() => {
    let processed = content;

    // Replace citation markers with markdown hash links
    // [[cite:CHUNK_ID]] -> [N](#cite-CHUNK_ID)
    // Supports two formats:
    // 1. Document: {source_id}_page_{page}_chunk_{n}
    // 2. Web: web_{index}_{hash}
    processed = processed.replace(
      /\[\[cite:([a-zA-Z0-9_-]+)\]\]/g,
      (match, citationId) => {
        const citationNumber = markerToNumber.get(match) || 0;
        return `[${citationNumber}](#cite-${citationId})`;
      }
    );

    // Replace image markers with markdown images
    // [[image:FILENAME]] -> ![Chart](URL)
    // Educational Note: AI agents generate charts/plots saved to ai_outputs/images
    processed = processed.replace(
      /\[\[image:([^\]]+)\]\]/g,
      (_match, filename) => {
        const imageUrl = sourcesAPI.getAIImageUrl(projectId, filename);
        return `![${filename}](${imageUrl})`;
      }
    );

    return processed;
  }, [content, markerToNumber, projectId]);

  // Create markdown components with citation-aware link handler
  const componentsWithCitations = useMemo(() => ({
    ...markdownComponents,
    // Override 'a' to handle citation links
    a: ({ href, children }: { href?: string; children?: React.ReactNode }) => {
      // Check if this is a citation link — handle both "#cite-ID" and "cite-ID" formats
      // ReactMarkdown may or may not preserve the # prefix depending on version
      const citationId = href
        ? href.startsWith('#cite-')
          ? href.slice(6)
          : href.startsWith('cite-')
            ? href.slice(5)
            : null
        : null;

      if (citationId) {
        const citationNumber = typeof children === 'string' ? parseInt(children, 10) : 0;

        // Web citation format: web_{index}_{hash}
        if (citationId.startsWith('web_')) {
          const metadata = citationMetadata[citationId] || {};
          return (
            <CitationBadge
              citationNumber={citationNumber}
              citationId={citationId}
              citationType="web"
              projectId={projectId}
              webUrl={metadata.url}
              webTitle={metadata.title}
              onViewSource={onViewSource}
            />
          );
        }

        // Document citation format: {source_id}_page_{page}_chunk_{n}
        const docMatch = citationId.match(/^(.+)_page_(\d+)_chunk_(\d+)$/);
        if (docMatch) {
          const sourceId = docMatch[1];
          const pageNumber = parseInt(docMatch[2], 10);
          return (
            <CitationBadge
              citationNumber={citationNumber}
              citationId={citationId}
              citationType="document"
              sourceId={sourceId}
              pageNumber={pageNumber}
              projectId={projectId}
              onViewSource={onViewSource}
            />
          );
        }

        // Fallback: if citationId exists but doesn't match known patterns,
        // still render as a CitationBadge (don't fall through to regular link)
        return (
          <CitationBadge
            citationNumber={citationNumber}
            citationId={citationId}
            citationType="document"
            sourceId={citationId}
            projectId={projectId}
            onViewSource={onViewSource}
          />
        );
      }

      // Regular link (NOT a citation) — only open external links in new tab
      const isExternal = href?.startsWith('http://') || href?.startsWith('https://');
      return (
        <a
          href={href}
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noopener noreferrer' : undefined}
          className="text-primary underline hover:no-underline break-all"
        >
          {children}
        </a>
      );
    },
  }), [projectId, citationMetadata, onViewSource]);

  return (
    <div className="flex justify-start w-full max-w-full group">
      <div className="max-w-[85%] min-w-0">
        <div className="px-1 py-1 min-w-0">
          {/* Single ReactMarkdown instance - preserves inline flow */}
          <div className="prose prose-sm prose-stone max-w-none min-w-0 overflow-x-auto prose-pre:bg-stone-900 prose-pre:text-stone-100 prose-code:text-stone-100 prose-code:bg-transparent">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={componentsWithCitations}
            >
              {processedContent}
            </ReactMarkdown>
          </div>

          {/* Sources footer - only show if there are citations */}
          {uniqueCitations.length > 0 && (
            <div className="mt-3 pt-3 border-t border-border/40">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground/70">
                  <FileText size={10} />
                  <span>Sources</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {uniqueCitations.map((citation) => {
                    // Handle web, document chunk, and source-level citations in footer
                    if (citation.citationType === 'web') {
                      // Web citation - open in right-side panel via onViewSource
                      const metadata = citationMetadata[citation.citationId] || {};
                      return (
                        <button
                          key={`footer-${citation.citationNumber}`}
                          onClick={() => {
                            if (metadata.url && onViewSource) {
                              onViewSource(metadata.url, metadata.title || metadata.url);
                            }
                          }}
                          className="flex items-center gap-1 text-[11px] text-muted-foreground/60 hover:text-primary transition-colors cursor-pointer"
                        >
                          <Globe size={10} />
                          <span className="font-medium">[{citation.citationNumber}]</span>
                          {metadata.title && (
                            <span className="truncate max-w-[200px]">{metadata.title}</span>
                          )}
                        </button>
                      );
                    } else if (citation.citationType === 'source') {
                      // Source-level citation (from summary) - clickable, opens source in right panel
                      const sourceId = citation.sourceId || citation.citationId;
                      return (
                        <SourceFooterItem
                          key={`footer-${citation.citationNumber}`}
                          citationNumber={citation.citationNumber}
                          sourceId={sourceId}
                          projectId={projectId}
                          onViewSource={onViewSource}
                        />
                      );
                    } else {
                      // Document chunk citation - clickable, opens source in right panel
                      const docMatch = citation.citationId.match(/^(.+)_page_(\d+)_chunk_\d+$/);
                      const sourceId = docMatch ? docMatch[1] : '';
                      return (
                        <button
                          key={`footer-${citation.citationNumber}`}
                          onClick={() => {
                            if (sourceId && onViewSource) {
                              onViewSource(sourceId);
                            }
                          }}
                          className="flex items-center gap-1 text-[11px] text-muted-foreground/60 hover:text-primary transition-colors cursor-pointer"
                        >
                          <FileText size={10} />
                          <span className="font-medium">[{citation.citationNumber}]</span>
                          <span>Page {citation.pageNumber}</span>
                          {(citation.chunkIndex ?? 0) > 1 && <span>, Section {citation.chunkIndex}</span>}
                        </button>
                      );
                    }
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Action buttons - Copy & Download (appear on hover) */}
          <MessageActions content={content} />
        </div>
      </div>
    </div>
  );
};

/**
 * Loading Indicator
 * Educational Note: Shows when AI is processing/thinking - simplified, no avatar
 */
const LoadingIndicator: React.FC = () => (
  <div className="flex justify-start">
    <div className="flex items-center gap-2 px-1 py-2 text-sm text-muted-foreground">
      <CircleNotch size={14} className="animate-spin" />
      <span>Thinking...</span>
    </div>
  </div>
);

export const ChatMessages: React.FC<ChatMessagesProps> = ({
  messages,
  sending,
  projectId,
  onViewSource,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Track if user has manually scrolled away from bottom
  const userScrolledAwayRef = useRef(false);

  // Track previous message count to detect initial load
  const prevMessageCountRef = useRef(0);

  /**
   * Smart Auto-Scroll Logic
   * - On initial load (messages go from 0 to N): always scroll to bottom
   * - On new messages: only scroll if user hasn't scrolled away
   * - This respects users who scroll up to read history
   */
  useEffect(() => {
    const isInitialLoad = prevMessageCountRef.current === 0 && messages.length > 0;

    // Always scroll on initial load, otherwise only if user is at bottom
    if (isInitialLoad) {
      // Instant scroll for initial load (no animation needed)
      messagesEndRef.current?.scrollIntoView({ behavior: 'instant' });
      userScrolledAwayRef.current = false;
    } else if (!userScrolledAwayRef.current) {
      // Smooth scroll for new messages when user is at bottom
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }

    prevMessageCountRef.current = messages.length;
  }, [messages, sending]);

  // Track when user scrolls away from bottom
  const handleScroll = () => {
    const container = containerRef.current;
    if (!container) return;

    const { scrollTop, scrollHeight, clientHeight } = container;
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;

    // User is "scrolled away" if more than 150px from bottom
    // User is "back at bottom" if within 50px (with some tolerance)
    if (distanceFromBottom > 150) {
      userScrolledAwayRef.current = true;
    } else if (distanceFromBottom < 50) {
      userScrolledAwayRef.current = false;
    }
  };

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="flex-1 min-h-0 min-w-0 w-full overflow-y-auto overflow-x-hidden"
    >
      <div className="py-6 px-6 space-y-4 w-full">
        {messages.map((msg) => (
          <div key={msg.id}>
            {msg.role === 'user' ? (
              <UserMessage content={msg.content} />
            ) : (
              <AIMessage
                message={msg}
                projectId={projectId}
                onViewSource={onViewSource}
              />
            )}
            {msg.error && (
              <p className="text-xs text-destructive text-center mt-1">
                This message had an error
              </p>
            )}
          </div>
        ))}

        {/* Show loading indicator when sending */}
        {sending && <LoadingIndicator />}

        {/* Invisible element to scroll to */}
        <div ref={messagesEndRef} />
      </div>
    </div>
  );
};