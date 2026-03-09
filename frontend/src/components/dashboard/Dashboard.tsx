// ============================================================================
// FILE: src/components/dashboard/Dashboard.tsx
// REPLACE YOUR EXISTING Dashboard.tsx WITH THIS CODE
// ============================================================================
import React, { useState } from 'react';
import { ProjectList } from '../project';
import { AppSettings } from './AppSettings';
import { Button } from '../ui/button';
import { Ghost, SignOut } from '@phosphor-icons/react';
import { ToastContainer, useToast } from '../ui/toast';

/**
 * Dashboard Component
 * Educational Note: Main dashboard layout for the NoobBook application.
 * This component manages the projects list and application settings.
 * 
 * MODIFICATIONS FOR CLIENT VERSION:
 * - Removed "App Settings" button (clients don't have API credentials)
 * - Removed "Session 3" card (training material not needed)
 * - Removed "Previous Sessions & Resources" card (training material not needed)
 * - Added Logout button in header
 * 
 * Location: frontend/src/components/dashboard/Dashboard.tsx
 */

interface DashboardProps {
  onSelectProject: (project: any) => void;
  onCreateNewProject: () => void;
  refreshTrigger?: number;
}

export const Dashboard: React.FC<DashboardProps> = ({
  onSelectProject,
  onCreateNewProject,
  refreshTrigger = 0
}) => {
  const [appSettingsOpen, setAppSettingsOpen] = useState(false);
  const { toasts, dismissToast } = useToast();

  /**
   * Handle logout
   * Clears authentication data and redirects to login
   */
  const handleLogout = () => {
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('username');
    localStorage.removeItem('loginTime');
    // Reload page to trigger redirect to login
    window.location.href = '/';
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Header - With Logout Button */}
      <header className="h-14 bg-background border-b">
        <div className="container mx-auto px-4 h-full flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Ghost size={24} weight="fill" className="text-primary" />
            <h1 className="text-lg font-semibold">NoobBook</h1>
          </div>

          {/* Logout Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleLogout}
            className="gap-2 bg-[#e8e7e4] border-stone-300 hover:bg-[#dcdbd8]"
            title="Logout"
          >
            <SignOut size={16} />
            Logout
          </Button>
        </div>
      </header>

      {/* Main Content - Full Height for Projects Only */}
      <main className="container mx-auto px-4 py-6 flex flex-col h-[calc(100vh-56px)]">
        {/* Projects Section - Now takes full height */}
        <div className="flex-1 min-h-0 overflow-y-auto">
          <ProjectList
            onSelectProject={onSelectProject}
            onCreateNew={onCreateNewProject}
            refreshTrigger={refreshTrigger}
          />
        </div>
      </main>

      {/* App Settings Dialog - Still functional if accessed programmatically */}
      <AppSettings open={appSettingsOpen} onOpenChange={setAppSettingsOpen} />
    </div>
  );
};