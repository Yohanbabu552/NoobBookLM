import React, { useState, useCallback, useRef, useEffect } from 'react';
import { SourcesPanel } from '../sources';
import { ChatPanel } from '../chat';
import { StudioPanel, type StudioSignal } from '../studio';
import { ProjectHeader } from './ProjectHeader';
import { MyDocumentsPanel } from './MyDocumentsPanel';
import { Warning, CircleNotch, Globe, ArrowSquareOut, FileText, X, DotsSixVertical, File, Info, CodeBlock } from '@phosphor-icons/react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '../ui/sheet';
import { ScrollArea } from '../ui/scroll-area';
import { Button } from '../ui/button';
import { sourcesAPI, type Source } from '@/lib/api/sources';

/**
 * ProjectWorkspace Component
 * Single-column layout with full-width chat (Zete Graph style).
 * Sources and Studio accessible via slide-out Sheets from header buttons.
 * Source viewer opens as a right-side Sheet when citations are clicked.
 */

interface ProjectWorkspaceProps {
  project: {
    id: string;
    name: string;
    description: string;
  };
  onBack: () => void;
  onDeleteProject: (projectId: string) => void;
}

/**
 * MyDocsDrawer — a resizable right-side drawer for My Documents.
 * User can drag the left edge to resize the panel width.
 */
const MyDocsDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
  projectId: string;
  onViewExtract: (sourceId: string, sourceName: string) => void;
  onSourcesChange?: () => void;
}> = ({ open, onClose, projectId, onViewExtract, onSourcesChange }) => {
  const MIN_WIDTH = 500;
  const DEFAULT_WIDTH = Math.min(window.innerWidth * 0.8, 1400);
  const MAX_WIDTH = window.innerWidth - 60;

  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const isDragging = useRef(false);
  const startX = useRef(0);
  const startWidth = useRef(0);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isDragging.current = true;
    startX.current = e.clientX;
    startWidth.current = width;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }, [width]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return;
      const delta = startX.current - e.clientX; // drag left = increase width
      const newWidth = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, startWidth.current + delta));
      setWidth(newWidth);
    };

    const handleMouseUp = () => {
      if (!isDragging.current) return;
      isDragging.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [MAX_WIDTH]);

  if (!open) return null;

  return (
    <>
      {/* Backdrop overlay */}
      <div
        className="fixed inset-0 z-40 bg-black/40 transition-opacity"
        onClick={onClose}
      />

      {/* Resizable panel */}
      <div
        className="fixed top-0 right-0 bottom-0 z-50 bg-background shadow-2xl border-l border-border flex"
        style={{ width: `${width}px` }}
      >
        {/* Drag handle — left edge */}
        <div
          className="w-3 flex-shrink-0 cursor-col-resize flex items-center justify-center hover:bg-primary/10 active:bg-primary/20 transition-colors group"
          onMouseDown={handleMouseDown}
          title="Drag to resize"
        >
          <DotsSixVertical size={14} className="text-muted-foreground/40 group-hover:text-primary/60" />
        </div>

        {/* Panel content */}
        <div className="flex-1 flex flex-col min-w-0 relative">
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 z-10 p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          >
            <X size={16} />
          </button>

          <MyDocumentsPanel
            projectId={projectId}
            onViewExtract={onViewExtract}
            onSourcesChange={onSourcesChange}
          />
        </div>
      </div>
    </>
  );
};

export const ProjectWorkspace: React.FC<ProjectWorkspaceProps> = ({
  project,
  onBack,
  onDeleteProject
}) => {
  // Sheet open states
  const [sourcesSheetOpen, setSourcesSheetOpen] = useState(false);
  const [studioSheetOpen, setStudioSheetOpen] = useState(false);
  const [myDocsSheetOpen, setMyDocsSheetOpen] = useState(false);

  // Source viewer state (right-side sheet for citation clicks)
  const [sourceViewerOpen, setSourceViewerOpen] = useState(false);
  const [sourceViewerName, setSourceViewerName] = useState('');
  const [sourceViewerLoading, setSourceViewerLoading] = useState(false);
  // Source viewer type and URL (both document and web sources use iframe now)
  const [sourceViewerType, setSourceViewerType] = useState<'document' | 'web'>('document');
  const [sourceViewerUrl, setSourceViewerUrl] = useState('');
  // Source viewer tabs: File | Metadata | Extracted Data
  const [sourceViewerTab, setSourceViewerTab] = useState<'file' | 'metadata' | 'extracted'>('file');
  const [sourceViewerId, setSourceViewerId] = useState('');
  const [sourceMetadata, setSourceMetadata] = useState<Source | null>(null);
  const [extractedContent, setExtractedContent] = useState('');
  const [extractedLoading, setExtractedLoading] = useState(false);

  const [costsVersion, setCostsVersion] = useState(0);
  const handleCostsChange = useCallback(() => {
    setCostsVersion(v => v + 1);
  }, []);

  const [sourcesVersion, setSourcesVersion] = useState(0);
  const handleSourcesChange = useCallback(() => {
    setSourcesVersion(v => v + 1);
    setCostsVersion(v => v + 1);
  }, []);

  // Studio signals state - receives signals from ChatPanel, passes to StudioPanel
  const [studioSignals, setStudioSignals] = useState<StudioSignal[]>([]);
  const handleSignalsChange = useCallback((signals: StudioSignal[]) => {
    setStudioSignals(signals);
  }, []);

  /**
   * Handle viewing a source from citation click.
   * Supports BOTH document sources (fetches content) and web sources (shows URL + iframe).
   *
   * For document citations: sourceId is the document UUID, sourceName is display name
   * For web citations: sourceId is the URL, sourceName is the page title
   */
  const handleViewSource = useCallback(async (sourceId: string, sourceName?: string) => {
    // Detect web source: sourceId will be a URL (starts with http:// or https://)
    const isWebSource = sourceId.startsWith('http://') || sourceId.startsWith('https://');

    // Reset tab to File and clear previous data
    setSourceViewerTab('file');
    setSourceMetadata(null);
    setExtractedContent('');
    setSourceViewerId(sourceId);

    if (isWebSource) {
      // Web source — show URL info and iframe in the Sheet
      setSourceViewerType('web');
      setSourceViewerUrl(sourceId);
      setSourceViewerName(sourceName || sourceId);
      setSourceViewerLoading(false);
      setSourceViewerOpen(true);
    } else {
      // Document source — show actual file (PDF, DOCX, etc.) via inline view URL
      setSourceViewerType('document');
      setSourceViewerOpen(true);
      setSourceViewerLoading(true);

      try {
        // Fetch source metadata to get the real name AND store full metadata
        const source = await sourcesAPI.getSource(project.id, sourceId);
        const displayName = source.name || source.original_filename || sourceName || 'Source';
        setSourceViewerName(displayName);
        setSourceMetadata(source);
        // Use the inline view URL — browser renders PDF natively in iframe
        const viewUrl = sourcesAPI.getViewUrl(project.id, sourceId);
        setSourceViewerUrl(viewUrl);
      } catch (err) {
        console.error('Error loading source:', err);
        setSourceViewerName(sourceName || 'Error');
        setSourceViewerUrl('');
      } finally {
        setSourceViewerLoading(false);
      }
    }
  }, [project.id]);

  /** Load extracted/OCR content when user clicks "Extracted Data" tab */
  const handleLoadExtracted = useCallback(async () => {
    if (extractedContent || extractedLoading || !sourceViewerId) return;
    setExtractedLoading(true);
    try {
      const data = await sourcesAPI.getProcessedContent(project.id, sourceViewerId);
      setExtractedContent(data.content);
    } catch (err) {
      console.error('Error loading extracted content:', err);
      setExtractedContent('Failed to load extracted content.');
    } finally {
      setExtractedLoading(false);
    }
  }, [project.id, sourceViewerId, extractedContent, extractedLoading]);

  return (
    <div className="h-screen flex flex-col bg-background">
      <ProjectHeader
        project={project}
        onBack={onBack}
        onDelete={() => onDeleteProject(project.id)}
        costsVersion={costsVersion}
        onOpenSources={() => setSourcesSheetOpen(true)}
        onOpenStudio={() => setStudioSheetOpen(true)}
        onOpenMyDocs={() => setMyDocsSheetOpen(true)}
      />

      {/* Full-width Chat Panel */}
      <div className="flex-1 min-h-0 overflow-hidden">
        <ChatPanel
          projectId={project.id}
          projectName={project.name}
          sourcesVersion={sourcesVersion}
          onCostsChange={handleCostsChange}
          onSignalsChange={handleSignalsChange}
          onViewSource={handleViewSource}
        />
      </div>

      {/* Footer disclaimer */}
      <div className="flex items-center justify-center gap-1.5 py-2 text-[11px] text-muted-foreground/60">
        <Warning size={10} />
        <span>AI can make mistakes. Verify important info.</span>
      </div>

      {/* Sources Sheet (slides from left) */}
      <Sheet open={sourcesSheetOpen} onOpenChange={setSourcesSheetOpen}>
        <SheetContent side="left" className="w-[400px] sm:max-w-[450px] p-0">
          <SourcesPanel
            projectId={project.id}
            isCollapsed={false}
            onSourcesChange={handleSourcesChange}
          />
        </SheetContent>
      </Sheet>

      {/* Studio Sheet (slides from right) */}
      <Sheet open={studioSheetOpen} onOpenChange={setStudioSheetOpen}>
        <SheetContent side="right" className="w-[500px] sm:max-w-[550px] p-0">
          <StudioPanel
            projectId={project.id}
            signals={studioSignals}
            isCollapsed={false}
          />
        </SheetContent>
      </Sheet>

      {/* My Documents Resizable Drawer (slides from right, drag left edge to resize) */}
      <MyDocsDrawer
        open={myDocsSheetOpen}
        onClose={() => setMyDocsSheetOpen(false)}
        projectId={project.id}
        onViewExtract={handleViewSource}
        onSourcesChange={handleSourcesChange}
      />

      {/* Source Viewer Sheet with 3 Tabs: File | Metadata | Extracted Data */}
      <Sheet open={sourceViewerOpen} onOpenChange={setSourceViewerOpen}>
        <SheetContent side="right" className="w-[95vw] sm:w-[600px] lg:w-[700px] max-w-[800px] flex flex-col pr-0">
          <SheetHeader className="pb-0 pr-6">
            <div className="flex items-center gap-2">
              {sourceViewerType === 'web' ? (
                <Globe size={18} className="text-primary flex-shrink-0" />
              ) : (
                <FileText size={18} className="text-primary flex-shrink-0" />
              )}
              <SheetTitle className="text-base font-semibold pr-8 truncate" title={sourceViewerName}>
                {sourceViewerName}
              </SheetTitle>
            </div>
            {sourceViewerType === 'web' && sourceViewerUrl && (
              <div className="flex items-center gap-2 mt-2">
                <p className="text-xs text-muted-foreground truncate flex-1" title={sourceViewerUrl}>
                  {sourceViewerUrl}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-shrink-0 h-7 text-xs gap-1"
                  onClick={() => window.open(sourceViewerUrl, '_blank', 'noopener,noreferrer')}
                >
                  <ArrowSquareOut size={12} />
                  Open in tab
                </Button>
              </div>
            )}
          </SheetHeader>

          {/* 3-Tab Navigation: File | Metadata | Extracted Data */}
          {sourceViewerType === 'document' && !sourceViewerLoading && (
            <div className="flex items-center gap-1 px-6 pt-3 pb-0 border-b border-border/60">
              <button
                onClick={() => setSourceViewerTab('file')}
                className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-t-md transition-colors border-b-2 ${
                  sourceViewerTab === 'file'
                    ? 'text-primary border-primary bg-primary/5'
                    : 'text-muted-foreground border-transparent hover:text-foreground hover:bg-muted/50'
                }`}
              >
                <File size={15} />
                File
              </button>
              <button
                onClick={() => setSourceViewerTab('metadata')}
                className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-t-md transition-colors border-b-2 ${
                  sourceViewerTab === 'metadata'
                    ? 'text-primary border-primary bg-primary/5'
                    : 'text-muted-foreground border-transparent hover:text-foreground hover:bg-muted/50'
                }`}
              >
                <Info size={15} />
                Metadata
              </button>
              <button
                onClick={() => {
                  setSourceViewerTab('extracted');
                  handleLoadExtracted();
                }}
                className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-t-md transition-colors border-b-2 ${
                  sourceViewerTab === 'extracted'
                    ? 'text-primary border-primary bg-primary/5'
                    : 'text-muted-foreground border-transparent hover:text-foreground hover:bg-muted/50'
                }`}
              >
                <CodeBlock size={15} />
                Extracted Data
              </button>
            </div>
          )}

          {/* Tab Content */}
          {sourceViewerLoading ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <CircleNotch size={24} className="mx-auto mb-3 text-muted-foreground animate-spin" />
                <p className="text-sm text-muted-foreground">Loading source...</p>
              </div>
            </div>
          ) : sourceViewerTab === 'file' ? (
            /* FILE TAB — PDF/document iframe or web iframe */
            sourceViewerUrl ? (
              <div className="flex-1 mt-4 pr-6 pb-4 flex flex-col min-h-0">
                {sourceViewerType === 'web' ? (
                  <iframe
                    src={sourceViewerUrl}
                    title={sourceViewerName}
                    className="flex-1 w-full border border-border rounded-lg"
                    sandbox="allow-scripts allow-same-origin allow-popups"
                  />
                ) : (
                  <iframe
                    src={sourceViewerUrl}
                    title={sourceViewerName}
                    className="flex-1 w-full border border-border rounded-lg"
                  />
                )}
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center">
                  <FileText size={24} className="mx-auto mb-3 text-muted-foreground/50" />
                  <p className="text-sm text-muted-foreground">Unable to load source file.</p>
                </div>
              </div>
            )
          ) : sourceViewerTab === 'metadata' ? (
            /* METADATA TAB — show file details */
            <ScrollArea className="flex-1 mt-4 pr-6 pb-4">
              <div className="px-6 space-y-4">
                {sourceMetadata ? (
                  <>
                    <h3 className="text-sm font-semibold text-foreground mb-3">File Information</h3>
                    <div className="rounded-lg border border-border overflow-hidden">
                      {[
                        { label: 'File Name', value: sourceMetadata.original_filename },
                        { label: 'Display Name', value: sourceMetadata.name },
                        { label: 'Source ID', value: sourceMetadata.id },
                        { label: 'Category', value: sourceMetadata.category?.charAt(0).toUpperCase() + sourceMetadata.category?.slice(1) },
                        { label: 'MIME Type', value: sourceMetadata.mime_type },
                        { label: 'File Extension', value: sourceMetadata.file_extension?.toUpperCase().replace('.', '') },
                        { label: 'File Size', value: sourceMetadata.file_size < 1024 * 1024 ? `${(sourceMetadata.file_size / 1024).toFixed(1)} KB` : `${(sourceMetadata.file_size / (1024 * 1024)).toFixed(1)} MB` },
                        { label: 'Status', value: sourceMetadata.status?.charAt(0).toUpperCase() + sourceMetadata.status?.slice(1) },
                        { label: 'Active', value: sourceMetadata.active ? 'Yes' : 'No' },
                        { label: 'Created', value: new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(sourceMetadata.created_at)) },
                        { label: 'Last Modified', value: new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(sourceMetadata.updated_at)) },
                      ].map((row, i) => (
                        <div key={row.label} className={`flex items-start gap-4 px-4 py-3 ${i % 2 === 0 ? 'bg-muted/30' : 'bg-background'}`}>
                          <span className="text-xs font-medium text-muted-foreground w-[120px] flex-shrink-0 pt-0.5">{row.label}</span>
                          <span className="text-sm text-foreground break-all">{row.value || '—'}</span>
                        </div>
                      ))}
                    </div>

                    {/* Processing Info */}
                    {sourceMetadata.processing_info && Object.keys(sourceMetadata.processing_info).length > 0 && (
                      <>
                        <h3 className="text-sm font-semibold text-foreground mt-6 mb-3">Processing Details</h3>
                        <div className="rounded-lg border border-border overflow-hidden">
                          {Object.entries(sourceMetadata.processing_info).map(([key, val], i) => (
                            <div key={key} className={`flex items-start gap-4 px-4 py-3 ${i % 2 === 0 ? 'bg-muted/30' : 'bg-background'}`}>
                              <span className="text-xs font-medium text-muted-foreground w-[120px] flex-shrink-0 pt-0.5">
                                {key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                              </span>
                              <span className="text-sm text-foreground break-all">{String(val)}</span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}

                    {/* Embedding Info */}
                    {sourceMetadata.embedding_info && Object.keys(sourceMetadata.embedding_info).length > 0 && (
                      <>
                        <h3 className="text-sm font-semibold text-foreground mt-6 mb-3">Embedding Details</h3>
                        <div className="rounded-lg border border-border overflow-hidden">
                          {Object.entries(sourceMetadata.embedding_info).map(([key, val], i) => (
                            <div key={key} className={`flex items-start gap-4 px-4 py-3 ${i % 2 === 0 ? 'bg-muted/30' : 'bg-background'}`}>
                              <span className="text-xs font-medium text-muted-foreground w-[120px] flex-shrink-0 pt-0.5">
                                {key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                              </span>
                              <span className="text-sm text-foreground break-all">{String(val)}</span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </>
                ) : (
                  <div className="flex items-center justify-center py-12">
                    <p className="text-sm text-muted-foreground">No metadata available.</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          ) : (
            /* EXTRACTED DATA TAB — show OCR/extracted text */
            <ScrollArea className="flex-1 mt-4 pr-6 pb-4">
              <div className="px-6">
                {extractedLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="text-center">
                      <CircleNotch size={24} className="mx-auto mb-3 text-muted-foreground animate-spin" />
                      <p className="text-sm text-muted-foreground">Loading extracted content...</p>
                    </div>
                  </div>
                ) : extractedContent ? (
                  <pre className="text-sm text-foreground/80 whitespace-pre-wrap break-words leading-7 font-sans">
                    {extractedContent}
                  </pre>
                ) : (
                  <div className="flex items-center justify-center py-12">
                    <div className="text-center">
                      <CodeBlock size={24} className="mx-auto mb-3 text-muted-foreground/50" />
                      <p className="text-sm text-muted-foreground">No extracted content available.</p>
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};
