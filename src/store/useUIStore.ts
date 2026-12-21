import { create } from 'zustand';

interface UIState {
  navOpen: boolean; // mobile drawer
  notificationPanelOpen: boolean;
  commandPaletteOpen: boolean;
  setNavOpen: (open: boolean) => void;
  setNotificationPanelOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>()((set) => ({
  navOpen: false,
  notificationPanelOpen: false,
  commandPaletteOpen: false,
  setNavOpen: (navOpen) => set({ navOpen }),
  setNotificationPanelOpen: (notificationPanelOpen) => set({ notificationPanelOpen }),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
}));
