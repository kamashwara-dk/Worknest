import { create } from 'zustand';

/** Messages live in the React Query cache; this holds only what the server does not know. */
interface ChatState {
  /** Channel or conversation currently on screen. */
  activeThreadId: string | null;
  unread: Record<string, number>;
  onlineUserIds: Set<string>;

  setActiveThread: (threadId: string | null) => void;
  incrementUnread: (threadId: string) => void;
  setOnlineUsers: (userIds: string[]) => void;
  reset: () => void;
}

export const useChatStore = create<ChatState>((set) => ({
  activeThreadId: null,
  unread: {},
  onlineUserIds: new Set(),

  setActiveThread: (threadId) =>
    set((s) => ({
      activeThreadId: threadId,
      unread: threadId ? { ...s.unread, [threadId]: 0 } : s.unread,
    })),

  incrementUnread: (threadId) =>
    set((s) => ({ unread: { ...s.unread, [threadId]: (s.unread[threadId] ?? 0) + 1 } })),

  setOnlineUsers: (userIds) => set({ onlineUserIds: new Set(userIds) }),

  reset: () => set({ activeThreadId: null, unread: {}, onlineUserIds: new Set() }),
}));
