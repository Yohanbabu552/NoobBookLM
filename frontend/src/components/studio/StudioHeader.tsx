/**
 * StudioHeader Component
 * Educational Note: Header section matching Chat/Sources header style.
 * Consistent title + description layout across all panels.
 */

import React from 'react';
import { MagicWand } from '@phosphor-icons/react';

export const StudioHeader: React.FC = () => {
  return (
    <div className="px-4 py-2.5 pl-12 border-b border-border/60">
      <div className="flex items-center gap-2">
        <MagicWand size={18} className="text-primary" />
        <h2 className="font-semibold text-sm">Studio</h2>
      </div>
    </div>
  );
};
