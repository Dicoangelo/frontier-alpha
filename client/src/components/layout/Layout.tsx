import { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { MobileNav } from './MobileNav';
import { SkipToMain } from '@/components/shared/VisuallyHidden';
import { HelpPanel, useHelpPanel, FloatingHelpButton } from '@/components/help';
import { ConnectionStatus } from '@/components/shared/ConnectionStatus';
import { MockDataBanner } from '@/components/shared/MockDataBanner';
import { KeyboardHelpModal } from '@/components/shared/KeyboardHelpModal';
import { CommandPalette } from '@/components/shared/CommandPalette';
import { PageTransition } from '@/components/shared/PageTransition';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const { isOpen: helpOpen, openHelp, closeHelp, toggleHelp, initialTopic } = useHelpPanel();
  const location = useLocation();

  // Scroll to top on route change
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const handleToggleShortcutsModal = useCallback(() => {
    setShortcutsOpen((prev) => !prev);
  }, []);

  // Keyboard shortcuts for navigation and modal toggling
  useKeyboardShortcuts({
    onToggleHelp: toggleHelp,
    onToggleShortcutsModal: handleToggleShortcutsModal,
  });

  // Close sidebar when pressing Escape
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && sidebarOpen) {
        setSidebarOpen(false);
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [sidebarOpen]);

  // Lock body scroll when mobile sidebar is open
  useEffect(() => {
    if (sidebarOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [sidebarOpen]);

  return (
    <div className="min-h-screen bg-theme grid-bg transition-colors">
      {/* Skip to main content link for keyboard users */}
      <SkipToMain />

      <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} onHelpClick={() => openHelp()} />
      <MockDataBanner />
      <ConnectionStatus />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block" aria-label="Main navigation">
        <Sidebar />
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/60 dark:bg-black/70 backdrop-blur-sm animate-fade-in"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside
            className="fixed left-0 top-0 bottom-0 w-64 glass-slab-floating z-50 shadow-2xl animate-slide-in-left"
            aria-label="Mobile navigation"
          >
            <Sidebar onNavigate={() => setSidebarOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main
        id="main-content"
        className="flex-1 p-4 sm:p-6 lg:p-8 lg:ml-64 mt-16 pb-24 lg:pb-20"
        role="main"
        tabIndex={-1}
      >
        <PageTransition>
          {children}
        </PageTransition>
      </main>

      {/* Mobile Bottom Navigation */}
      <MobileNav />

      {/* Floating Help Button (mobile only so it never overlaps desktop tables) */}
      <div className="lg:hidden">
        <FloatingHelpButton onClick={() => openHelp()} />
      </div>

      {/* Help Panel */}
      <HelpPanel isOpen={helpOpen} onClose={closeHelp} initialTopic={initialTopic} />

      {/* Keyboard Shortcuts Modal */}
      <KeyboardHelpModal isOpen={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {/* Command Palette (Cmd/Ctrl + K) */}
      <CommandPalette />
    </div>
  );
}
