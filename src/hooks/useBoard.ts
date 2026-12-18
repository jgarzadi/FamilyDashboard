import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ActiveParent,
  BoardSnapshot,
  MemberColorKey,
  MemberRole,
  RecurrenceType,
  SetupPayload,
} from "../../shared/types";
import { api, ApiError, subscribeToBoardUpdates } from "../api/client";

const AUTO_LOCK_MS = 15 * 60 * 1000; // 15 minutes of inactivity

export function useBoard() {
  const [board, setBoard] = useState<BoardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [parentToken, setParentToken] = useState<string | null>(null);
  const [activeParent, setActiveParent] = useState<ActiveParent | null>(null);
  const autoLockRef = useRef<number | null>(null);

  const parentUnlocked = Boolean(parentToken && activeParent);

  const refreshBoard = useCallback(async () => {
    try {
      const snapshot = await api.getBoard();
      setBoard(snapshot);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect to Hearthboard server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshBoard();
    const unsubscribe = subscribeToBoardUpdates(() => {
      void refreshBoard();
    });
    return unsubscribe;
  }, [refreshBoard]);

  // Keep activeParent synced if renamed or removed
  useEffect(() => {
    if (!board || !activeParent) return;
    const match = board.members.find((m) => m.id === activeParent.id && m.role === "Parent");
    if (!match) {
      setParentToken(null);
      setActiveParent(null);
    } else if (match.name !== activeParent.name) {
      setActiveParent({ id: match.id, name: match.name });
    }
  }, [board, activeParent]);

  const clearAutoLock = useCallback(() => {
    if (autoLockRef.current !== null) {
      window.clearTimeout(autoLockRef.current);
      autoLockRef.current = null;
    }
  }, []);

  const lockParentMode = useCallback(async () => {
    clearAutoLock();
    const tokenToRevoke = parentToken;
    setParentToken(null);
    setActiveParent(null);
    if (tokenToRevoke) {
      try {
        await api.lock(tokenToRevoke);
      } catch {
        // Ignore network errors when locking locally
      }
    }
  }, [clearAutoLock, parentToken]);

  const bumpAutoLock = useCallback(() => {
    clearAutoLock();
    autoLockRef.current = window.setTimeout(() => {
      void lockParentMode();
    }, AUTO_LOCK_MS);
  }, [clearAutoLock, lockParentMode]);

  useEffect(() => {
    if (parentToken) {
      bumpAutoLock();
    } else {
      clearAutoLock();
    }
    return clearAutoLock;
  }, [parentToken, bumpAutoLock, clearAutoLock]);

  const handleAuthError = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      setParentToken(null);
      setActiveParent(null);
    }
    throw err;
  }, []);

  const completeSetup = useCallback(async (payload: SetupPayload) => {
    const res = await api.completeSetup(payload);
    setBoard(res.board);
    setParentToken(res.token);
    setActiveParent(res.parent);
  }, []);

  const unlockParentMode = useCallback(async (pin: string, parentId?: string) => {
    const res = await api.unlock(pin, parentId);
    setParentToken(res.token);
    setActiveParent(res.parent);
    return res.parent;
  }, []);

  const toggleTask = useCallback(
    async (taskId: string, date: string) => {
      setBoard((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          tasks: prev.tasks.map((t) => {
            if (t.id !== taskId) return t;
            if (t.recurrenceType === "none") {
              const next = !t.completed;
              return { ...t, completed: next, completedAt: next ? date : null };
            }
            const exists = t.completedDates.includes(date);
            return {
              ...t,
              completedDates: exists
                ? t.completedDates.filter((d) => d !== date)
                : [...t.completedDates, date],
            };
          }),
        };
      });

      try {
        const res = await api.toggleTask(taskId, date);
        setBoard(res.board);
      } catch {
        void refreshBoard();
      }
    },
    [refreshBoard],
  );

  const createTask = useCallback(
    async (payload: {
      title: string;
      note: string;
      memberId: string;
      dueDate: string;
      recurrenceType: RecurrenceType;
      recurrenceDays: number[];
      recurrenceEndDate: string | null;
      recurrenceEndAfter: number | null;
    }) => {
      try {
        bumpAutoLock();
        const res = await api.createTask(payload, parentToken);
        setBoard(res.board);
      } catch (err) {
        handleAuthError(err);
      }
    },
    [parentToken, bumpAutoLock, handleAuthError],
  );

  const updateTask = useCallback(
    async (
      id: string,
      payload: {
        title: string;
        note: string;
        memberId: string;
        dueDate: string;
        recurrenceType: RecurrenceType;
        recurrenceDays: number[];
        recurrenceEndDate: string | null;
        recurrenceEndAfter: number | null;
      },
    ) => {
      try {
        bumpAutoLock();
        const res = await api.updateTask(id, payload, parentToken);
        setBoard(res.board);
      } catch (err) {
        handleAuthError(err);
      }
    },
    [parentToken, bumpAutoLock, handleAuthError],
  );

  const deleteTask = useCallback(
    async (id: string) => {
      try {
        bumpAutoLock();
        const res = await api.deleteTask(id, parentToken);
        setBoard(res.board);
      } catch (err) {
        handleAuthError(err);
      }
    },
    [parentToken, bumpAutoLock, handleAuthError],
  );

  const createEvent = useCallback(
    async (payload: {
      title: string;
      date: string;
      time: string;
      memberId: string;
      note: string;
    }) => {
      try {
        bumpAutoLock();
        const res = await api.createEvent(payload, parentToken);
        setBoard(res.board);
      } catch (err) {
        handleAuthError(err);
      }
    },
    [parentToken, bumpAutoLock, handleAuthError],
  );

  const updateEvent = useCallback(
    async (
      id: string,
      payload: {
        title: string;
        date: string;
        time: string;
        memberId: string;
        note: string;
      },
    ) => {
      try {
        bumpAutoLock();
        const res = await api.updateEvent(id, payload, parentToken);
        setBoard(res.board);
      } catch (err) {
        handleAuthError(err);
      }
    },
    [parentToken, bumpAutoLock, handleAuthError],
  );

  const deleteEvent = useCallback(
    async (id: string) => {
      try {
        bumpAutoLock();
        const res = await api.deleteEvent(id, parentToken);
        setBoard(res.board);
      } catch (err) {
        handleAuthError(err);
      }
    },
    [parentToken, bumpAutoLock, handleAuthError],
  );

  const createMember = useCallback(
    async (payload: { name: string; role: MemberRole; colorKey: MemberColorKey; pin?: string }) => {
      try {
        bumpAutoLock();
        const res = await api.createMember(payload, parentToken);
        setBoard(res.board);
      } catch (err) {
        handleAuthError(err);
      }
    },
    [parentToken, bumpAutoLock, handleAuthError],
  );

  const updateMember = useCallback(
    async (
      id: string,
      payload: {
        name: string;
        role: MemberRole;
        colorKey: MemberColorKey;
        pin?: string;
        sortOrder?: number;
      },
    ) => {
      try {
        bumpAutoLock();
        const res = await api.updateMember(id, payload, parentToken);
        setBoard(res.board);
      } catch (err) {
        handleAuthError(err);
      }
    },
    [parentToken, bumpAutoLock, handleAuthError],
  );

  const deleteMember = useCallback(
    async (id: string) => {
      try {
        bumpAutoLock();
        const res = await api.deleteMember(id, parentToken);
        setBoard(res.board);
      } catch (err) {
        handleAuthError(err);
      }
    },
    [parentToken, bumpAutoLock, handleAuthError],
  );

  const updateSettings = useCallback(
    async (payload: { householdName: string }) => {
      try {
        bumpAutoLock();
        const res = await api.updateSettings(payload, parentToken);
        setBoard(res.board);
      } catch (err) {
        handleAuthError(err);
      }
    },
    [parentToken, bumpAutoLock, handleAuthError],
  );

  return {
    board,
    loading,
    error,
    parentUnlocked,
    activeParent,
    refreshBoard,
    completeSetup,
    unlockParentMode,
    lockParentMode,
    toggleTask,
    createTask,
    updateTask,
    deleteTask,
    createEvent,
    updateEvent,
    deleteEvent,
    createMember,
    updateMember,
    deleteMember,
    updateSettings,
  };
}
