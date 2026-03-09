/**
 * CitationBadge Component
 * Displays an inline citation number that opens source in right-side panel on click.
 *
 * Click behavior:
 * - Document citations: Opens source in right-side panel via onViewSource
 * - Web citations: Opens source in right-side panel via onViewSource (URL as sourceId)
 *
 * Hover behavior:
 * - Shows a tooltip-style popover via React Portal (escapes overflow-hidden ancestors)
 * - Document citations: Shows chunk content preview
 * - Web citations: Shows URL and title
 *
 * IMPORTANT: The hover popover uses createPortal to render at document.body,
 * so it is never clipped by ancestor overflow-hidden containers.
 */

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/card';
import { FileText, CircleNotch, Globe } from '@phosphor-icons/react';
import { sourcesAPI, type ChunkContent } from '../../lib/api/sources';

interface CitationBadgeProps {
  /** The citation number to display (e.g., 1, 2, 3) */
  citationNumber: number;
  /** The full citation ID (format varies by type) */
  citationId: string;
  /** Citation type: 'document' or 'web' */
  citationType: 'document' | 'web';
  /** The project ID for API calls */
  projectId: string;

  // Document citation props (only for citationType='document')
  /** The source UUID (extracted from chunk_id) */
  sourceId?: string;
  /** The page number (extracted from chunk_id) */
  pageNumber?: number;
  /** Optional source name (if already known) */
  sourceName?: string;

  // Web citation props (only for citationType='web')
  /** Web source URL (for web citations) */
  webUrl?: string;
  /** Web source title (for web citations) */
  webTitle?: string;

  /** Called when citation is clicked — opens source in right panel */
  onViewSource?: (sourceId: string, sourceName?: string) => void;
}

export const CitationBadge: React.FC<CitationBadgeProps> = ({
  citationNumber,
  citationId,
  citationType,
  projectId,
  sourceId: _sourceId,
  pageNumber,
  sourceName,
  webUrl,
  webTitle,
  onViewSource,
}) => {
  const [chunkContent, setChunkContent] = useState<ChunkContent | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [hoverOpen, setHoverOpen] = useState(false);

  // Position for the portal-based popover
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number } | null>(null);

  const hoverTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leaveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLSpanElement>(null);

  /**
   * Fetch chunk content when hover opens (document citations only)
   */
  const fetchContent = useCallback(async () => {
    if (hasLoaded || loading || citationType !== 'document') return;
    setLoading(true);
    setError(null);
    try {
      const content = await sourcesAPI.getCitationContent(projectId, citationId);
      setChunkContent(content);
      setHasLoaded(true);
    } catch (err) {
      console.error('Error fetching citation content:', err);
      setError('Failed to load citation content');
    } finally {
      setLoading(false);
    }
  }, [hasLoaded, loading, citationType, projectId, citationId]);

  /**
   * Calculate popover position based on trigger element's bounding rect.
   * Positions the popover above the badge, aligned to its left edge.
   */
  const updatePopoverPosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    setPopoverPos({
      top: rect.top + window.scrollY, // top of the trigger in page coords
      left: rect.left + window.scrollX, // left of the trigger in page coords
    });
  }, []);

  const handleMouseEnter = useCallback(() => {
    if (leaveTimeout.current) {
      clearTimeout(leaveTimeout.current);
      leaveTimeout.current = null;
    }
    hoverTimeout.current = setTimeout(() => {
      updatePopoverPosition();
      setHoverOpen(true);
      fetchContent();
    }, 300);
  }, [fetchContent, updatePopoverPosition]);

  const handleMouseLeave = useCallback(() => {
    if (hoverTimeout.current) {
      clearTimeout(hoverTimeout.current);
      hoverTimeout.current = null;
    }
    leaveTimeout.current = setTimeout(() => {
      setHoverOpen(false);
    }, 150);
  }, []);

  const handlePopoverEnter = useCallback(() => {
    if (leaveTimeout.current) {
      clearTimeout(leaveTimeout.current);
      leaveTimeout.current = null;
    }
  }, []);

  const handlePopoverLeave = useCallback(() => {
    leaveTimeout.current = setTimeout(() => {
      setHoverOpen(false);
    }, 150);
  }, []);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (hoverTimeout.current) clearTimeout(hoverTimeout.current);
      if (leaveTimeout.current) clearTimeout(leaveTimeout.current);
    };
  }, []);

  /**
   * Clean content for display
   */
  const cleanContent = (content: string): string => {
    return content
      .replace(/\n{3,}/g, '\n\n')
      .replace(/[ \t]+/g, ' ')
      .split('\n')
      .map(line => line.trim())
      .join('\n')
      .trim();
  };

  /**
   * Handle click — open source in right-side panel for BOTH document and web citations.
   */
  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // Close hover popover immediately
    setHoverOpen(false);
    if (hoverTimeout.current) {
      clearTimeout(hoverTimeout.current);
      hoverTimeout.current = null;
    }
    if (leaveTimeout.current) {
      clearTimeout(leaveTimeout.current);
      leaveTimeout.current = null;
    }
    // Trigger the action
    if (citationType === 'document' && onViewSource) {
      const sid = _sourceId || citationId.replace(/_page_\d+_chunk_\d+$/, '');
      onViewSource(sid, chunkContent?.source_name || sourceName);
    } else if (citationType === 'web' && onViewSource && webUrl) {
      onViewSource(webUrl, webTitle || webUrl);
    }
  };

  /**
   * Render the hover popover content (used inside the portal)
   */
  const renderPopoverContent = () => (
    <Card className="border-0 shadow-none">
      <CardHeader className="p-3 pb-2">
        <div className="flex items-center gap-2">
          {citationType === 'document' ? (
            <FileText size={16} className="text-primary flex-shrink-0" />
          ) : (
            <Globe size={16} className="text-primary flex-shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            {citationType === 'document' ? (
              <>
                <CardTitle className="text-sm font-medium truncate">
                  {chunkContent?.source_name || sourceName || 'Source'}
                </CardTitle>
                <CardDescription className="text-xs">
                  Page {pageNumber}
                  {chunkContent && chunkContent.chunk_index > 1 && `, Section ${chunkContent.chunk_index}`}
                </CardDescription>
              </>
            ) : (
              <>
                <CardTitle className="text-sm font-medium truncate">
                  {webTitle || 'Web Source'}
                </CardTitle>
                <CardDescription className="text-xs truncate">
                  {webUrl || 'Loading...'}
                </CardDescription>
              </>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-3 pt-0 max-h-72 overflow-y-auto">
        {citationType === 'document' ? (
          loading ? (
            <div className="flex items-center gap-2 text-muted-foreground py-2">
              <CircleNotch size={14} className="animate-spin" />
              <span className="text-xs">Loading...</span>
            </div>
          ) : error ? (
            <p className="text-xs text-destructive">{error}</p>
          ) : chunkContent ? (
            <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">
              {cleanContent(chunkContent.content)}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Hover to load content...
            </p>
          )
        ) : (
          <p className="text-xs text-muted-foreground">
            Click to view this web source in the side panel.
          </p>
        )}
      </CardContent>
    </Card>
  );

  return (
    <>
      {/* Citation number badge — always inline, always clickable */}
      <span
        ref={triggerRef}
        role="button"
        tabIndex={0}
        onClick={handleClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            handleClick(e as unknown as React.MouseEvent);
          }
        }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className="cursor-pointer inline-flex items-center justify-center text-[10px] font-semibold text-primary/80 hover:text-primary hover:bg-primary/10 rounded px-[3px] py-[1px] align-super -mt-1 transition-colors leading-none min-w-[14px]"
      >
        {citationNumber}
      </span>

      {/* Hover popover — rendered via Portal at document.body to escape overflow-hidden */}
      {hoverOpen && popoverPos && createPortal(
        <div
          ref={popoverRef}
          onMouseEnter={handlePopoverEnter}
          onMouseLeave={handlePopoverLeave}
          onClick={handleClick}
          className="fixed z-[9999] w-[28rem] rounded-md border bg-popover text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 cursor-pointer"
          style={{
            top: popoverPos.top - 8, // 8px gap above the trigger
            left: popoverPos.left,
            transform: 'translateY(-100%)', // position fully above the trigger
          }}
        >
          {renderPopoverContent()}
        </div>,
        document.body
      )}
    </>
  );
};
