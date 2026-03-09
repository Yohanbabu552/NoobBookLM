import React, { useEffect } from 'react';
import { Button } from '../ui/button';
import { Label } from '../ui/label';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../ui/tooltip';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '../ui/collapsible';
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '../ui/breadcrumb';
import { CircleNotch, CurrencyDollar, Brain, CaretDown, CaretRight, UploadSimple, MagnifyingGlass, ChatCircle, FileText, Robot } from '@phosphor-icons/react';
import { chatsAPI, type PromptConfig } from '../../lib/api/chats';
import { projectsAPI, type CostTracking, type MemoryData } from '../../lib/api';
import { useToast, ToastContainer } from '../ui/toast';

/**
 * ProjectHeader Component
 * Zete Graph style: Logo + Breadcrumb navigation + colored action buttons row.
 * Upload (orange) | Search (blue) | Chat | Graph | Document
 */

interface ProjectHeaderProps {
  project: {
    id: string;
    name: string;
    description?: string;
  };
  onBack: () => void;
  onDelete: () => void;
  costsVersion?: number;
  onOpenSources: () => void;
  onOpenStudio: () => void;
  onOpenMyDocs?: () => void;
}

export const ProjectHeader: React.FC<ProjectHeaderProps> = ({
  project,
  onBack,
  onDelete,
  costsVersion,
  onOpenSources,
  onOpenStudio: _onOpenStudio,
  onOpenMyDocs,
}) => {
  const { toasts, dismissToast, error } = useToast();

  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [settingsDialogOpen, setSettingsDialogOpen] = React.useState(false);

  // Cost tracking state
  const [costs, setCosts] = React.useState<CostTracking | null>(null);

  // Memory state
  const [memoryDialogOpen, setMemoryDialogOpen] = React.useState(false);
  const [memory, setMemory] = React.useState<MemoryData | null>(null);
  const [loadingMemory, setLoadingMemory] = React.useState(false);

  // All prompts state (view-only)
  const [allPrompts, setAllPrompts] = React.useState<PromptConfig[]>([]);
  const [loadingPrompts, setLoadingPrompts] = React.useState(false);
  const [expandedPrompts, setExpandedPrompts] = React.useState<Set<string>>(new Set());

  useEffect(() => {
    loadCosts();
  }, [project.id]);

  useEffect(() => {
    if (costsVersion !== undefined && costsVersion > 0) {
      loadCosts();
    }
  }, [costsVersion]);

  const loadCosts = async () => {
    try {
      const response = await projectsAPI.getCosts(project.id);
      if (response.data.success) {
        setCosts(response.data.costs);
      }
    } catch (err) {
      console.error('Error loading costs:', err);
    }
  };

  const loadMemory = async () => {
    try {
      setLoadingMemory(true);
      const response = await projectsAPI.getMemory(project.id);
      if (response.data.success) {
        setMemory(response.data.memory);
      }
    } catch (err) {
      console.error('Error loading memory:', err);
      error('Failed to load memory');
    } finally {
      setLoadingMemory(false);
    }
  };

  void loadMemory; // Memory dialog kept for future use

  const loadAllPrompts = async () => {
    try {
      setLoadingPrompts(true);
      const prompts = await chatsAPI.getAllPrompts();
      setAllPrompts(prompts);
    } catch (err) {
      console.error('Error loading prompts:', err);
      error('Failed to load prompts');
    } finally {
      setLoadingPrompts(false);
    }
  };

  const togglePromptExpanded = (promptName: string) => {
    setExpandedPrompts((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(promptName)) {
        newSet.delete(promptName);
      } else {
        newSet.add(promptName);
      }
      return newSet;
    });
  };

  const formatPromptName = (name: string): string => {
    return name
      .replace(/_/g, ' ')
      .replace(/prompt$/i, '')
      .trim()
      .split(' ')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const getPromptId = (prompt: PromptConfig): string => {
    return prompt.name || prompt.filename.replace('_prompt.json', '').replace('.json', '');
  };

  const formatCost = (cost: number): string => {
    if (cost < 0.01) return '0.00';
    return cost.toFixed(2);
  };

  const formatCostWithSymbol = (cost: number): string => {
    if (cost < 0.01) return '$0.00';
    return `$${cost.toFixed(2)}`;
  };

  const formatTokens = (tokens: number): string => {
    if (tokens >= 1000) return `${(tokens / 1000).toFixed(1)}K`;
    return tokens.toString();
  };

  void loadAllPrompts; // Settings dialog kept for future use

  return (
    <div className="h-14 flex items-center justify-between px-4 border-b border-border/60 bg-card">
      {/* Left side - Logo + Breadcrumb navigation */}
      <div className="flex items-center gap-3">
        {/* App Logo */}
        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
          <Robot size={18} className="text-primary" weight="duotone" />
        </div>

        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink
                onClick={onBack}
                className="cursor-pointer text-sm"
              >
                Knowledge Intelligence
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="text-sm font-semibold">
                {project.name}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        {/* Cost Display - subtle */}
        {costs && costs.total_cost > 0 && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center gap-1 px-2 py-0.5 cursor-default">
                  <CurrencyDollar size={13} className="text-muted-foreground" />
                  <span className="text-xs text-muted-foreground font-medium">
                    {formatCost(costs.total_cost)}
                  </span>
                </div>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="p-3">
                <div className="space-y-2 text-xs">
                  <p className="font-semibold text-sm mb-2">API Usage Breakdown</p>
                  {(costs.by_model.sonnet.input_tokens > 0 || costs.by_model.sonnet.output_tokens > 0) && (
                    <div className="space-y-1">
                      <p className="font-medium">Sonnet</p>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-muted-foreground">
                        <span>Input:</span>
                        <span>{formatTokens(costs.by_model.sonnet.input_tokens)} tokens</span>
                        <span>Output:</span>
                        <span>{formatTokens(costs.by_model.sonnet.output_tokens)} tokens</span>
                        <span>Cost:</span>
                        <span className="font-medium text-foreground">{formatCostWithSymbol(costs.by_model.sonnet.cost)}</span>
                      </div>
                    </div>
                  )}
                  {(costs.by_model.haiku.input_tokens > 0 || costs.by_model.haiku.output_tokens > 0) && (
                    <div className="space-y-1">
                      <p className="font-medium">Haiku</p>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-muted-foreground">
                        <span>Input:</span>
                        <span>{formatTokens(costs.by_model.haiku.input_tokens)} tokens</span>
                        <span>Output:</span>
                        <span>{formatTokens(costs.by_model.haiku.output_tokens)} tokens</span>
                        <span>Cost:</span>
                        <span className="font-medium text-foreground">{formatCostWithSymbol(costs.by_model.haiku.cost)}</span>
                      </div>
                    </div>
                  )}
                  <div className="border-t pt-2 mt-2">
                    <div className="flex justify-between font-medium">
                      <span>Total:</span>
                      <span>{formatCostWithSymbol(costs.total_cost)}</span>
                    </div>
                  </div>
                </div>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>

      {/* Right side - Zete Graph action buttons */}
      <div className="flex items-center gap-2">
        {/* Upload - Primary orange button */}
        <Button
          size="sm"
          onClick={onOpenSources}
          className="gap-1.5 h-8 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm"
        >
          <UploadSimple size={15} weight="bold" />
          Upload
        </Button>

        {/* Search - Blue/purple accent button */}
        <Button
          size="sm"
          onClick={onOpenSources}
          className="gap-1.5 h-8 bg-[#6366f1] hover:bg-[#5558e6] text-white shadow-sm"
        >
          <MagnifyingGlass size={15} weight="bold" />
          Search
        </Button>

        {/* Chat - Outlined secondary */}
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5 h-8"
        >
          <ChatCircle size={15} />
          Chat
        </Button>

        {/* My Documents - Outlined secondary (opens document library panel) */}
        <Button
          variant="outline"
          size="sm"
          onClick={onOpenMyDocs}
          className="gap-1.5 h-8"
        >
          <FileText size={15} />
          My Documents
        </Button>
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete &quot;{project.name}&quot; and all of its data.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                onDelete();
                setDeleteDialogOpen(false);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete Project
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Project Settings Dialog */}
      <Dialog open={settingsDialogOpen} onOpenChange={setSettingsDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Project Settings</DialogTitle>
            <DialogDescription>
              Configure settings for &quot;{project.name}&quot;
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            <div className="space-y-3">
              <div>
                <Label>All System Prompts</Label>
                <p className="text-xs text-muted-foreground mt-1">
                  View all prompt configurations used by the application (read-only)
                </p>
              </div>

              {loadingPrompts ? (
                <div className="flex items-center justify-center py-4">
                  <CircleNotch size={20} className="animate-spin text-muted-foreground" />
                  <span className="ml-2 text-sm text-muted-foreground">Loading prompts...</span>
                </div>
              ) : allPrompts.length === 0 ? (
                <p className="text-sm text-muted-foreground italic py-4">
                  No prompts found in the prompts folder.
                </p>
              ) : (
                <div className="space-y-2">
                  {allPrompts.map((prompt) => {
                    const promptId = getPromptId(prompt);
                    return (
                      <Collapsible
                        key={prompt.filename}
                        open={expandedPrompts.has(promptId)}
                        onOpenChange={() => togglePromptExpanded(promptId)}
                      >
                        <div className="border rounded-lg">
                          <CollapsibleTrigger asChild>
                            <button className="w-full p-3 hover:bg-muted/50 transition-colors text-left">
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-3 min-w-0">
                                  <div className="pt-0.5">
                                    {expandedPrompts.has(promptId) ? (
                                      <CaretDown size={16} className="text-muted-foreground" />
                                    ) : (
                                      <CaretRight size={16} className="text-muted-foreground" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-medium">{formatPromptName(promptId)}</div>
                                    <div className="text-xs text-muted-foreground">
                                      ({prompt.filename})
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-3 text-xs text-muted-foreground shrink-0 pt-0.5">
                                  {prompt.model && <span>{prompt.model}</span>}
                                  {prompt.temperature !== undefined && <span>temp: {prompt.temperature}</span>}
                                  {prompt.max_tokens !== undefined && <span>max: {prompt.max_tokens.toLocaleString()}</span>}
                                </div>
                              </div>
                            </button>
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <div className="border-t p-3 space-y-4 bg-muted/30">
                              {prompt.description && (
                                <div>
                                  <Label className="text-xs">Description</Label>
                                  <p className="text-sm text-muted-foreground mt-1">{prompt.description}</p>
                                </div>
                              )}
                              <div>
                                <Label className="text-xs">System Prompt</Label>
                                <div className="mt-1 p-2 bg-background rounded border max-h-48 overflow-y-auto">
                                  <pre className="text-xs font-mono whitespace-pre-wrap">{prompt.system_prompt}</pre>
                                </div>
                              </div>
                              {(prompt.user_message || prompt.user_message_template) && (
                                <div>
                                  <Label className="text-xs">
                                    {prompt.user_message_template ? 'User Message Template' : 'User Message'}
                                  </Label>
                                  <div className="mt-1 p-2 bg-background rounded border max-h-32 overflow-y-auto">
                                    <pre className="text-xs font-mono whitespace-pre-wrap">
                                      {prompt.user_message || prompt.user_message_template}
                                    </pre>
                                  </div>
                                </div>
                              )}
                            </div>
                          </CollapsibleContent>
                        </div>
                      </Collapsible>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setSettingsDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Memory Dialog */}
      <Dialog open={memoryDialogOpen} onOpenChange={setMemoryDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Brain size={20} />
              Memory
            </DialogTitle>
            <DialogDescription>
              Information the AI remembers about you and this project
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {loadingMemory ? (
              <div className="flex items-center justify-center py-8">
                <CircleNotch size={24} className="animate-spin text-muted-foreground" />
                <span className="ml-2 text-sm text-muted-foreground">Loading memory...</span>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label>User Memory</Label>
                  <p className="text-xs text-muted-foreground">
                    Preferences and context that persist across all your projects
                  </p>
                  <div className="p-3 bg-muted/50 rounded-md min-h-[80px]">
                    {memory?.user_memory ? (
                      <p className="text-sm whitespace-pre-wrap">{memory.user_memory}</p>
                    ) : (
                      <p className="text-sm text-muted-foreground italic">
                        No user memory stored yet. The AI will remember important details about you as you chat.
                      </p>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Project Memory</Label>
                  <p className="text-xs text-muted-foreground">
                    Context specific to &quot;{project.name}&quot;
                  </p>
                  <div className="p-3 bg-muted/50 rounded-md min-h-[80px]">
                    {memory?.project_memory ? (
                      <p className="text-sm whitespace-pre-wrap">{memory.project_memory}</p>
                    ) : (
                      <p className="text-sm text-muted-foreground italic">
                        No project memory stored yet. The AI will remember important project-specific details as you chat.
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setMemoryDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};
