// ============================================================================
// FILE 1: src/App.tsx
// REPLACE YOUR EXISTING App.tsx WITH THIS CODE
// ============================================================================
/**
 * Main App Component for NoobBook
 * Educational Note: Now includes authentication check.
 * Users must login before accessing the dashboard.
 * 
 * Note: Logout is handled inside ProjectHeader, not here
 */

import { useState, useEffect } from 'react';
import { Dashboard, CreateProjectDialog } from './components/dashboard';
import { ProjectWorkspace } from './components/project';
import { LoginPage } from './components/auth';
import { projectsAPI } from './lib/api';

function App() {
  // Authentication state
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  // Existing state
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [selectedProject, setSelectedProject] = useState<any>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Check if user is logged in on mount
  useEffect(() => {
    const loggedIn = localStorage.getItem('isLoggedIn') === 'true';
    setIsLoggedIn(loggedIn);
    setIsCheckingAuth(false);
  }, []);

  const handleLoginSuccess = () => {
    setIsLoggedIn(true);
  };

  const handleProjectCreated = (project: any) => {
    console.log('Project created/updated:', project);
    setShowCreateDialog(false);
    setRefreshTrigger(prev => prev + 1);
  };

  const handleSelectProject = (project: any) => {
    console.log('Project selected:', project);
    setSelectedProject(project);
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      await projectsAPI.delete(projectId);
      console.log('Project deleted successfully');
      setSelectedProject(null);
      setRefreshTrigger(prev => prev + 1);
    } catch (error) {
      console.error('Failed to delete project:', error);
    }
  };

  // Show loading state while checking auth
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  // Show login page if not authenticated
  if (!isLoggedIn) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  // If a project is selected, show the project workspace
  if (selectedProject) {
    return (
      <ProjectWorkspace
        project={selectedProject}
        onBack={() => setSelectedProject(null)}
        onDeleteProject={handleDeleteProject}
      />
    );
  }

  // Show dashboard
  return (
    <>
      <Dashboard
        onSelectProject={handleSelectProject}
        onCreateNewProject={() => setShowCreateDialog(true)}
        refreshTrigger={refreshTrigger}
      />

      {showCreateDialog && (
        <CreateProjectDialog
          onClose={() => setShowCreateDialog(false)}
          onProjectCreated={handleProjectCreated}
        />
      )}
    </>
  );
}

export default App;