import type {
  ActiveParent,
  BoardSnapshot,
  MemberColorKey,
  MemberRole,
  RecurrenceType,
  SetupPayload,
} from "../../shared/types";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  url: string,
  options: RequestInit = {},
  parentToken?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (parentToken) {
    headers.set("X-Parent-Token", parentToken);
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      typeof data?.error === "string" ? data.error : `Request failed (${res.status})`,
      res.status,
    );
  }
  return data as T;
}

export const api = {
  getBoard(): Promise<BoardSnapshot> {
    return request<BoardSnapshot>("/api/board");
  },

  completeSetup(
    payload: SetupPayload,
  ): Promise<{ board: BoardSnapshot; token: string | null; parent: ActiveParent | null }> {
    return request("/api/setup", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  checkAuth(token: string): Promise<{ unlocked: boolean; parent: ActiveParent | null }> {
    return request<{ unlocked: boolean; parent: ActiveParent | null }>("/api/auth/status", {}, token);
  },

  unlock(
    pin: string,
    parentId?: string,
  ): Promise<{ token: string; unlocked: boolean; parent: ActiveParent }> {
    return request<{ token: string; unlocked: boolean; parent: ActiveParent }>("/api/auth/unlock", {
      method: "POST",
      body: JSON.stringify({ pin, parentId }),
    });
  },

  lock(token: string | null): Promise<{ unlocked: boolean; parent: null }> {
    return request<{ unlocked: boolean; parent: null }>("/api/auth/lock", { method: "POST" }, token);
  },

  createTask(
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
    token: string | null,
  ): Promise<{ id: string; board: BoardSnapshot }> {
    return request("/api/tasks", { method: "POST", body: JSON.stringify(payload) }, token);
  },

  updateTask(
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
    token: string | null,
  ): Promise<{ board: BoardSnapshot }> {
    return request(`/api/tasks/${id}`, { method: "PUT", body: JSON.stringify(payload) }, token);
  },

  deleteTask(id: string, token: string | null): Promise<{ board: BoardSnapshot }> {
    return request(`/api/tasks/${id}`, { method: "DELETE" }, token);
  },

  toggleTask(id: string, date: string, completed?: boolean): Promise<{ board: BoardSnapshot }> {
    return request(`/api/tasks/${id}/toggle`, {
      method: "POST",
      body: JSON.stringify({ date, completed }),
    });
  },

  createEvent(
    payload: {
      title: string;
      date: string;
      time: string;
      memberId: string;
      note: string;
    },
    token: string | null,
  ): Promise<{ id: string; board: BoardSnapshot }> {
    return request("/api/events", { method: "POST", body: JSON.stringify(payload) }, token);
  },

  updateEvent(
    id: string,
    payload: {
      title: string;
      date: string;
      time: string;
      memberId: string;
      note: string;
    },
    token: string | null,
  ): Promise<{ board: BoardSnapshot }> {
    return request(`/api/events/${id}`, { method: "PUT", body: JSON.stringify(payload) }, token);
  },

  deleteEvent(id: string, token: string | null): Promise<{ board: BoardSnapshot }> {
    return request(`/api/events/${id}`, { method: "DELETE" }, token);
  },

  createMember(
    payload: { name: string; role: MemberRole; colorKey: MemberColorKey; pin?: string },
    token: string | null,
  ): Promise<{ id: string; board: BoardSnapshot }> {
    return request("/api/members", { method: "POST", body: JSON.stringify(payload) }, token);
  },

  updateMember(
    id: string,
    payload: {
      name: string;
      role: MemberRole;
      colorKey: MemberColorKey;
      pin?: string;
      sortOrder?: number;
    },
    token: string | null,
  ): Promise<{ board: BoardSnapshot }> {
    return request(`/api/members/${id}`, { method: "PUT", body: JSON.stringify(payload) }, token);
  },

  deleteMember(id: string, token: string | null): Promise<{ board: BoardSnapshot }> {
    return request(`/api/members/${id}`, { method: "DELETE" }, token);
  },

  updateSettings(
    payload: { householdName: string },
    token: string | null,
  ): Promise<{ board: BoardSnapshot }> {
    return request("/api/settings", { method: "PUT", body: JSON.stringify(payload) }, token);
  },
};

export function subscribeToBoardUpdates(onUpdate: () => void): () => void {
  const source = new EventSource("/api/stream");
  source.addEventListener("update", () => {
    onUpdate();
  });
  return () => {
    source.close();
  };
}
