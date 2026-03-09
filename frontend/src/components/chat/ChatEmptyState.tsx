/**
 * ChatEmptyState Component
 * Zete Graph-style centered chat landing page.
 * Shows heading, subtitle, document category chips, and 2x2 suggestion cards.
 * Displayed when no chats exist yet for a project.
 */

import React from 'react';
import {
  FileText,
  Sparkle,
  MagnifyingGlass,
  Diamond,
  ShoppingCart,
  BookOpen,
  AddressBook,
} from '@phosphor-icons/react';
import type { Source } from '@/lib/api/sources';

interface ChatEmptyStateProps {
  projectName: string;
  sources: Source[];
  onNewChat: (initialPrompt?: string) => void;
}

/** Fixed document category cards — 3 in a row above suggestion grid */
const documentCategories = [
  {
    icon: ShoppingCart,
    label: 'Product Catalogue',
    query: 'Show me all product catalogues',
  },
  {
    icon: BookOpen,
    label: 'Product Brochure',
    query: 'Show me all product brochures',
  },
  {
    icon: AddressBook,
    label: 'Visiting Card',
    query: 'Show me all visiting cards',
  },
];

/** Suggestion cards — 2×2 grid matching Zete Graph style */
const suggestions = [
  {
    icon: FileText,
    query: 'Get all documents related to the main topic',
    description: 'Filter documents by topic or category',
  },
  {
    icon: Sparkle,
    query: 'List key contacts from all sources',
    description: 'Extract contacts and important details',
  },
  {
    icon: MagnifyingGlass,
    query: 'Find specific information across sources',
    description: 'Search for particular facts or details',
  },
  {
    icon: Diamond,
    query: 'Summarize the most important insights',
    description: 'Get a concise overview of your sources',
  },
];

export const ChatEmptyState: React.FC<ChatEmptyStateProps> = ({
  projectName: _projectName,
  sources: _sources,
  onNewChat,
}) => {
  return (
    <div className="flex-1 min-h-0 overflow-y-auto flex items-center justify-center px-6">
      <div className="text-center max-w-2xl w-full py-6">
        {/* Main heading */}
        <h1 className="text-3xl font-semibold text-foreground mb-2">
          How can I help you?
        </h1>

        {/* Subtitle */}
        <p className="text-sm text-muted-foreground mb-8">
          Ask questions about sales &amp; marketing documents listed below
        </p>

        {/* Document Category Cards — 3 in a row */}
        <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto mb-4">
          {documentCategories.map((cat) => (
            <button
              key={cat.label}
              onClick={() => onNewChat(cat.query)}
              className="flex flex-col items-center gap-2 p-4 rounded-xl border border-border/60 bg-card hover:bg-accent/40 hover:border-primary/30 transition-all group cursor-pointer"
            >
              <cat.icon
                size={24}
                className="text-primary/70 group-hover:text-primary transition-colors"
                weight="duotone"
              />
              <span className="text-xs font-medium text-foreground leading-tight">
                {cat.label}
              </span>
            </button>
          ))}
        </div>

        {/* 2×2 Suggestion cards grid */}
        <div className="grid grid-cols-2 gap-3 max-w-lg mx-auto">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion.query}
              onClick={() => onNewChat(suggestion.query)}
              className="text-left p-4 rounded-xl border border-border/60 bg-card hover:bg-accent/40 hover:border-primary/30 transition-all group cursor-pointer"
            >
              <suggestion.icon
                size={20}
                className="text-primary/70 mb-2 group-hover:text-primary transition-colors"
                weight="duotone"
              />
              <div className="text-sm font-medium text-foreground mb-0.5 leading-snug">
                {suggestion.query}
              </div>
              <div className="text-xs text-muted-foreground leading-relaxed">
                {suggestion.description}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
