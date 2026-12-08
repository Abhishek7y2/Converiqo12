"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

/**
 * Must match Tailwind `lg` used by AppSidebar / AppHeader / Backdrop.
 * Using 768 here previously caused the rail to stay off-canvas between 768–1023px
 * while the mobile hamburger header still showed — sidebar looked "disappeared".
 */
export const SIDEBAR_COMPACT_BREAKPOINT = 1024;
const SIDEBAR_EXPANDED_KEY = "converiqo.sidebar.expanded";

type SidebarContextType = {
  isExpanded: boolean;
  isMobileOpen: boolean;
  isHovered: boolean;
  isCompact: boolean;
  activeItem: string | null;
  openSubmenu: string | null;
  toggleSidebar: () => void;
  toggleMobileSidebar: () => void;
  closeMobileSidebar: () => void;
  setIsHovered: (isHovered: boolean) => void;
  setActiveItem: (item: string | null) => void;
  toggleSubmenu: (item: string) => void;
};

const SidebarContext = createContext<SidebarContextType | undefined>(undefined);

export const useSidebar = () => {
  const context = useContext(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider");
  }
  return context;
};

function readPersistedExpanded(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(SIDEBAR_EXPANDED_KEY);
    if (raw === null) return true;
    return raw !== "0" && raw !== "false";
  } catch {
    return true;
  }
}

export const SidebarProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isCompact, setIsCompact] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [activeItem, setActiveItem] = useState<string | null>(null);
  const [openSubmenu, setOpenSubmenu] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setIsExpanded(readPersistedExpanded());
    setHydrated(true);
  }, []);

  useEffect(() => {
    const handleResize = () => {
      const compact = window.innerWidth < SIDEBAR_COMPACT_BREAKPOINT;
      setIsCompact(compact);
      if (!compact) {
        setIsMobileOpen(false);
      }
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (!hydrated || isCompact) return;
    try {
      window.localStorage.setItem(SIDEBAR_EXPANDED_KEY, isExpanded ? "1" : "0");
    } catch {
      /* ignore quota / private mode */
    }
  }, [isExpanded, isCompact, hydrated]);

  const toggleSidebar = useCallback(() => {
    setIsExpanded((prev) => !prev);
  }, []);

  const toggleMobileSidebar = useCallback(() => {
    setIsMobileOpen((prev) => !prev);
  }, []);

  const closeMobileSidebar = useCallback(() => {
    setIsMobileOpen(false);
  }, []);

  const toggleSubmenu = useCallback((item: string) => {
    setOpenSubmenu((prev) => (prev === item ? null : item));
  }, []);

  return (
    <SidebarContext.Provider
      value={{
        // On compact viewports, expansion is controlled by the drawer (isMobileOpen),
        // not the desktop icon-rail collapse flag.
        isExpanded: isCompact ? false : isExpanded,
        isMobileOpen,
        isHovered,
        isCompact,
        activeItem,
        openSubmenu,
        toggleSidebar,
        toggleMobileSidebar,
        closeMobileSidebar,
        setIsHovered,
        setActiveItem,
        toggleSubmenu,
      }}
    >
      {children}
    </SidebarContext.Provider>
  );
};

export default SidebarProvider;

