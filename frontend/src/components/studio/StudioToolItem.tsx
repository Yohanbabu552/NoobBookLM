/**
 * StudioToolItem Component - FIXED VERSION
 * Educational Note: Renders a single studio tool button with active/inactive state.
 * All items are now clickable - items without signals can still be clicked.
 * 
 * Location: frontend/src/components/studio/StudioToolItem.tsx
 */

import React from 'react';
import { Button } from '../ui/button';
import { cn } from '@/lib/utils';
import type { GenerationOption, StudioSignal, StudioItemId } from './types';

interface StudioToolItemProps {
  option: GenerationOption;
  signals: StudioSignal[];
  onClick: (optionId: StudioItemId, signals: StudioSignal[]) => void;
}

export const StudioToolItem: React.FC<StudioToolItemProps> = ({
  option,
  signals,
  onClick,
}) => {
  const Icon = option.icon;
  const isActive = signals.length > 0;

  return (
    <Button
      variant="outline"
      className={cn(
        'h-8 px-2 py-1 justify-start text-left relative text-xs',
        isActive
          ? 'hover:bg-accent border-primary/30 bg-primary/5'
          : 'hover:bg-muted'
        // All items are now clickable, no opacity reduction
      )}
      onClick={() => onClick(option.id, signals)}
      // No disabled prop - all items clickable
    >
      <Icon
        size={14}
        className={cn(
          'mr-1.5 flex-shrink-0',
          isActive ? 'text-primary' : 'text-muted-foreground'
        )}
      />
      <span className={cn(
        'truncate', 
        isActive ? 'text-foreground' : 'text-muted-foreground'
      )}>
        {option.title}
      </span>

      {/* Active indicator dot - only shows when signals exist */}
      {isActive && (
        <span className="absolute right-1.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-primary rounded-full" />
      )}
    </Button>
  );
};