import React, { useState, useEffect, useCallback, useRef } from 'react';
import { sourcesAPI, type Source, MAX_SOURCES } from '@/lib/api/sources';
import { AddSourcesSheet } from '../sources';
import { ScrollArea } from '../ui/scroll-area';
import { Button } from '../ui/button';
import {
  MagnifyingGlass, CircleNotch, FileText, FilePdf, FileDoc, FileImage,
  MusicNote, Table, GlobeSimple, ArrowsDownUp, Eye, Plus, UploadSimple,
  ArrowsClockwise, ShareNetwork, DotsThree, CaretDown, CaretRight,
  Link as LinkIcon, Flask, DownloadSimple, Check
} from '@phosphor-icons/react';

/**
 * MyDocumentsPanel Component
 * SharePoint-style document library view showing uploaded sources
 * in a professional table layout with functional toolbar buttons:
 * New (paste text) | Upload (files) | Sync | Share (copy summary) | More (URL, Research, Download)
 */

interface MyDocumentsPanelProps {
  projectId: string;
  onViewExtract?: (sourceId: string, sourceName: string) => void;
  onSourcesChange?: () => void;
}

/** Format ISO date to a readable format like "February 21, 2025 10:30 AM" */
const formatDate = (dateStr: string): string => {
  try {
    const date = new Date(dateStr);
    return new Intl.DateTimeFormat('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return dateStr;
  }
};

/** Get icon for file type */
const getFileIcon = (source: Source) => {
  const ext = source.file_extension?.toLowerCase() || '';
  if (ext === '.pdf') return <FilePdf size={20} className="text-red-500" weight="duotone" />;
  if (['.doc', '.docx', '.pptx', '.txt'].includes(ext)) return <FileDoc size={20} className="text-blue-500" weight="duotone" />;
  if (['.png', '.jpg', '.jpeg', '.gif', '.webp'].includes(ext)) return <FileImage size={20} className="text-green-500" weight="duotone" />;
  if (['.mp3', '.wav', '.m4a', '.aac', '.flac'].includes(ext)) return <MusicNote size={20} className="text-purple-500" weight="duotone" />;
  if (ext === '.csv') return <Table size={20} className="text-emerald-500" weight="duotone" />;
  if (source.category === 'link') return <GlobeSimple size={20} className="text-sky-500" weight="duotone" />;
  return <FileText size={20} className="text-muted-foreground" weight="duotone" />;
};

/** Check if a source has viewable extracted content */
const isViewable = (source: Source): boolean => {
  if (source.status !== 'ready') return false;
  const nonViewable = ['.mp3', '.wav', '.m4a', '.aac', '.flac', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.csv'];
  return !nonViewable.includes(source.file_extension?.toLowerCase() || '');
};

/** Format file size */
const formatSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/** Truncate text to a max length with ellipsis */
const truncateText = (text: string, maxLen: number): string => {
  if (text.length <= maxLen) return text;
  return text.substring(0, maxLen).trimEnd() + '...';
};

type SortField = 'name' | 'modified';
type SortDir = 'asc' | 'desc';

export const MyDocumentsPanel: React.FC<MyDocumentsPanelProps> = ({
  projectId,
  onViewExtract,
  onSourcesChange,
}) => {
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<SortField>('modified');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  // Extract content loading and data per source
  const [extractLoading, setExtractLoading] = useState<Record<string, boolean>>({});
  const [extractContent, setExtractContent] = useState<Record<string, string>>({});
  // Track which rows have their extract content expanded to full view
  const [expandedExtracts, setExpandedExtracts] = useState<Record<string, boolean>>({});

  // AddSourcesSheet state
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [addSheetDefaultTab, setAddSheetDefaultTab] = useState('upload');
  const [uploading, setUploading] = useState(false);

  // More dropdown state
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  // Share copied feedback
  const [shareCopied, setShareCopied] = useState(false);

  const loadSources = useCallback(async () => {
    try {
      setLoading(true);
      const data = await sourcesAPI.listSources(projectId);
      setSources(data);
    } catch (err) {
      console.error('Error loading sources:', err);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadSources();
  }, [loadSources]);

  /**
   * Auto-load extract content for all viewable sources after sources load.
   */
  useEffect(() => {
    if (sources.length === 0) return;

    const viewableSources = sources.filter(s => isViewable(s));
    viewableSources.forEach(async (source) => {
      if (extractContent[source.id]) return;

      setExtractLoading(prev => ({ ...prev, [source.id]: true }));
      try {
        const data = await sourcesAPI.getProcessedContent(projectId, source.id);
        setExtractContent(prev => ({ ...prev, [source.id]: data.content }));
      } catch (err) {
        console.error(`Error loading extract for ${source.id}:`, err);
        setExtractContent(prev => ({ ...prev, [source.id]: '' }));
      } finally {
        setExtractLoading(prev => ({ ...prev, [source.id]: false }));
      }
    });
  }, [sources, projectId]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Close More dropdown when clicking outside */
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    if (moreOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [moreOpen]);

  /** Toggle sort */
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir(field === 'name' ? 'asc' : 'desc');
    }
  };

  /** Toggle expand/collapse of extract content for a row */
  const toggleExtractExpand = (sourceId: string) => {
    setExpandedExtracts(prev => ({ ...prev, [sourceId]: !prev[sourceId] }));
  };

  /** Open source in the side viewer panel */
  const handleOpenViewer = (source: Source) => {
    if (onViewExtract) {
      onViewExtract(source.id, source.name || source.original_filename);
    }
  };

  /** Refresh sources */
  const handleSync = () => {
    setExtractContent({});
    setExtractLoading({});
    loadSources();
  };

  // ===== TOOLBAR BUTTON HANDLERS =====

  /** NEW — opens AddSourcesSheet on paste tab to create a text document */
  const handleNew = () => {
    setAddSheetDefaultTab('paste');
    setAddSheetOpen(true);
  };

  /** UPLOAD — opens AddSourcesSheet on upload tab */
  const handleUpload = () => {
    setAddSheetDefaultTab('upload');
    setAddSheetOpen(true);
  };

  /** SHARE — copies document summary to clipboard */
  const handleShare = async () => {
    if (sources.length === 0) return;
    const summary = sources.map((s, i) =>
      `${i + 1}. ${s.name || s.original_filename} (${s.file_extension?.replace('.', '').toUpperCase() || 'Unknown'}, ${formatSize(s.file_size)}, ${s.status})`
    ).join('\n');
    const text = `Document Library Summary — ${sources.length} document(s)\n\n${summary}`;
    try {
      await navigator.clipboard.writeText(text);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      console.error('Failed to copy to clipboard');
    }
  };

  /** MORE > Add URL — opens AddSourcesSheet on link tab */
  const handleAddUrl = () => {
    setMoreOpen(false);
    setAddSheetDefaultTab('link');
    setAddSheetOpen(true);
  };

  /** MORE > Deep Research — opens AddSourcesSheet on research tab */
  const handleResearch = () => {
    setMoreOpen(false);
    setAddSheetDefaultTab('research');
    setAddSheetOpen(true);
  };

  /** MORE > Download All — downloads each source file */
  const handleDownloadAll = () => {
    setMoreOpen(false);
    const readySources = sources.filter(s => s.status === 'ready');
    readySources.forEach(source => {
      const url = sourcesAPI.getDownloadUrl(projectId, source.id);
      window.open(url, '_blank');
    });
  };

  // ===== AddSourcesSheet handlers =====

  const handleFileUpload = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (sources.length + fileArray.length > MAX_SOURCES) return;
    setUploading(true);
    try {
      for (const file of fileArray) {
        await sourcesAPI.uploadSource(projectId, file);
      }
      await loadSources();
      setAddSheetOpen(false);
      onSourcesChange?.();
    } catch (err) {
      console.error('Error uploading files:', err);
    } finally {
      setUploading(false);
    }
  };

  const handleAddUrlSource = async (url: string) => {
    if (sources.length >= MAX_SOURCES) return;
    try {
      await sourcesAPI.addUrlSource(projectId, url);
      await loadSources();
      setAddSheetOpen(false);
      onSourcesChange?.();
    } catch (err) {
      console.error('Error adding URL source:', err);
    }
  };

  const handleAddTextSource = async (content: string, name: string) => {
    if (sources.length >= MAX_SOURCES) return;
    try {
      await sourcesAPI.addTextSource(projectId, content, name);
      await loadSources();
      setAddSheetOpen(false);
      onSourcesChange?.();
    } catch (err) {
      console.error('Error adding text source:', err);
    }
  };

  const handleAddResearchSource = async (topic: string, description: string, links: string[]) => {
    if (sources.length >= MAX_SOURCES) return;
    try {
      await sourcesAPI.addResearchSource(projectId, topic, description, links);
      await loadSources();
      setAddSheetOpen(false);
      onSourcesChange?.();
    } catch (err) {
      console.error('Error starting research:', err);
    }
  };

  const handleImportComplete = () => {
    loadSources();
    onSourcesChange?.();
  };

  // Filter and sort
  const filtered = sources
    .filter(s => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        s.name?.toLowerCase().includes(q) ||
        s.original_filename?.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') {
        cmp = (a.name || a.original_filename || '').localeCompare(b.name || b.original_filename || '');
      } else {
        cmp = new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime();
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col h-full">
      {/* Header bar */}
      <div className="px-6 pt-6 pb-3 border-b border-border/60">
        <h2 className="text-lg font-semibold mb-1">All Documents</h2>
        <p className="text-xs text-muted-foreground mb-3">
          {sources.length} document{sources.length !== 1 ? 's' : ''} in this project
        </p>

        {/* Toolbar buttons — connected to real functionality */}
        <div className="flex items-center gap-2 mb-3">
          {/* NEW — create new text document */}
          <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 font-medium" onClick={handleNew}>
            <Plus size={14} weight="bold" />
            New
          </Button>

          {/* UPLOAD — upload files from computer */}
          <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 font-medium" onClick={handleUpload}>
            <UploadSimple size={14} weight="bold" />
            Upload
          </Button>

          {/* SYNC — refresh sources list */}
          <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 font-medium" onClick={handleSync}>
            <ArrowsClockwise size={14} weight="bold" />
            Sync
          </Button>

          {/* SHARE — copy document summary to clipboard */}
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs gap-1.5 font-medium"
            onClick={handleShare}
            disabled={sources.length === 0}
          >
            {shareCopied ? <Check size={14} weight="bold" className="text-green-500" /> : <ShareNetwork size={14} weight="bold" />}
            {shareCopied ? 'Copied!' : 'Share'}
          </Button>

          {/* MORE — dropdown with extra actions */}
          <div className="relative" ref={moreRef}>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1.5 font-medium"
              onClick={() => setMoreOpen(prev => !prev)}
            >
              <DotsThree size={14} weight="bold" />
              More
            </Button>

            {moreOpen && (
              <div className="absolute top-full left-0 mt-1 z-50 min-w-[180px] rounded-md border border-border bg-background shadow-lg py-1">
                <button
                  onClick={handleAddUrl}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-foreground hover:bg-muted transition-colors text-left"
                >
                  <LinkIcon size={14} className="text-sky-500" />
                  Add URL / Website
                </button>
                <button
                  onClick={handleResearch}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-foreground hover:bg-muted transition-colors text-left"
                >
                  <Flask size={14} className="text-purple-500" />
                  Deep Research
                </button>
                <div className="h-px bg-border my-1" />
                <button
                  onClick={handleDownloadAll}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-foreground hover:bg-muted transition-colors text-left"
                  disabled={sources.filter(s => s.status === 'ready').length === 0}
                >
                  <DownloadSimple size={14} className="text-emerald-500" />
                  Download All
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Search bar */}
        <div className="relative">
          <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search documents..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full h-9 pl-9 pr-4 rounded-md border border-border bg-background text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
          />
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <CircleNotch size={24} className="mx-auto mb-3 text-muted-foreground animate-spin" />
            <p className="text-sm text-muted-foreground">Loading documents...</p>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <FileText size={32} className="mx-auto mb-3 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              {search ? 'No documents match your search.' : 'No documents uploaded yet.'}
            </p>
          </div>
        </div>
      ) : (
        <ScrollArea className="flex-1">
          <div className="px-6">
            {/* Table header — 5 columns with Extract Content getting most space */}
            <div className="grid grid-cols-[minmax(150px,1fr)_150px_100px_minmax(250px,2fr)_50px] gap-4 py-3 border-b border-border/60 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              <button
                onClick={() => handleSort('name')}
                className="flex items-center gap-1 text-left hover:text-foreground transition-colors"
              >
                Name
                {sortField === 'name' && <ArrowsDownUp size={12} />}
              </button>
              <button
                onClick={() => handleSort('modified')}
                className="flex items-center gap-1 text-left hover:text-foreground transition-colors"
              >
                Modified
                {sortField === 'modified' && <ArrowsDownUp size={12} />}
              </button>
              <div>Modified By</div>
              <div>Extract Content</div>
              <div className="text-center">View</div>
            </div>

            {/* Table rows */}
            {filtered.map(source => {
              const viewable = isViewable(source);
              const contentLoading = extractLoading[source.id];
              const content = extractContent[source.id] || '';
              const isExpanded = expandedExtracts[source.id] || false;

              return (
                <React.Fragment key={source.id}>
                  <div className="grid grid-cols-[minmax(150px,1fr)_150px_100px_minmax(250px,2fr)_50px] gap-4 py-3 border-b border-border/30 items-start hover:bg-muted/30 transition-colors group">
                    {/* Name */}
                    <div className="flex items-center gap-3 min-w-0">
                      {getFileIcon(source)}
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate" title={source.name || source.original_filename}>
                          {source.name || source.original_filename}
                        </p>
                        <p className="text-[11px] text-muted-foreground/60">
                          {formatSize(source.file_size)} {source.file_extension ? `\u00B7 ${source.file_extension.replace('.', '').toUpperCase()}` : ''}
                        </p>
                      </div>
                    </div>

                    {/* Modified */}
                    <div className="text-xs text-muted-foreground pt-0.5">
                      {formatDate(source.updated_at)}
                    </div>

                    {/* Modified By */}
                    <div className="text-xs text-muted-foreground pt-0.5">
                      System
                    </div>

                    {/* Extract Content — show actual OCR/extracted data */}
                    <div className="min-w-0">
                      {!viewable ? (
                        <span className="text-[11px] text-muted-foreground/50 italic">
                          {source.status === 'ready' ? 'N/A' : source.status}
                        </span>
                      ) : contentLoading ? (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <CircleNotch size={12} className="animate-spin flex-shrink-0" />
                          <span>Loading...</span>
                        </div>
                      ) : content ? (
                        <div className="min-w-0">
                          <p className="text-xs text-foreground/70 leading-5 break-words whitespace-pre-wrap">
                            {isExpanded ? content : truncateText(content, 200)}
                          </p>
                          {content.length > 200 && (
                            <button
                              onClick={() => toggleExtractExpand(source.id)}
                              className="mt-1 flex items-center gap-0.5 text-[11px] text-primary hover:text-primary/80 font-medium transition-colors"
                            >
                              {isExpanded ? (
                                <>
                                  <CaretDown size={10} />
                                  Show less
                                </>
                              ) : (
                                <>
                                  <CaretRight size={10} />
                                  Show more
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-muted-foreground/50 italic">
                          No content extracted
                        </span>
                      )}
                    </div>

                    {/* View button — opens in side panel */}
                    <div className="text-center">
                      {viewable && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0"
                          onClick={() => handleOpenViewer(source)}
                          title="Open in viewer"
                        >
                          <Eye size={14} />
                        </Button>
                      )}
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        </ScrollArea>
      )}

      {/* AddSourcesSheet — reuses the existing full-featured add sources component */}
      <AddSourcesSheet
        open={addSheetOpen}
        onOpenChange={setAddSheetOpen}
        projectId={projectId}
        sourcesCount={sources.length}
        onUpload={handleFileUpload}
        onAddUrl={handleAddUrlSource}
        onAddText={handleAddTextSource}
        onAddResearch={handleAddResearchSource}
        onImportComplete={handleImportComplete}
        uploading={uploading}
        defaultTab={addSheetDefaultTab}
      />
    </div>
  );
};
