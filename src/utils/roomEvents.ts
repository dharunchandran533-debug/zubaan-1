import {
  LenderReadOnlyStatement,
  LenderShareLinkRecord,
  RoomEvent,
  RoomEventType,
} from '../types';

export function getOrCreateRoomId(): string {
  const key = 'zubaan-active-room-id';
  try {
    const existing = window.sessionStorage.getItem(key);
    if (existing && /^[a-zA-Z0-9_-]{1,64}$/.test(existing)) {
      return existing;
    }
    const fresh = `room-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(key, fresh);
    return fresh;
  } catch {
    return 'room-zubaan-default';
  }
}

export async function fetchRoomEvents(roomId: string): Promise<RoomEvent[]> {
  try {
    const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/events`);
    if (!res.ok) return [];
    const data = (await res.json()) as { events?: RoomEvent[] };
    return Array.isArray(data.events) ? data.events : [];
  } catch {
    return [];
  }
}

export async function recordRoomEvent(
  roomId: string,
  type: RoomEventType,
  agreementId: string
): Promise<RoomEvent[]> {
  try {
    const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, agreementId }),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { events?: RoomEvent[] };
    return Array.isArray(data.events) ? data.events : [];
  } catch {
    return [];
  }
}

export async function createLenderShareLink(params: {
  roomId: string;
  consentTicked: boolean;
  statement: LenderReadOnlyStatement;
}): Promise<LenderShareLinkRecord | null> {
  const res = await fetch('/api/lender-links', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      roomId: params.roomId,
      consentTicked: params.consentTicked,
      ...params.statement,
    }),
  });
  if (!res.ok) {
    const errData = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errData.error || 'Unable to create lender link.');
  }
  return (await res.json()) as LenderShareLinkRecord;
}

export async function fetchRoomLenderLinks(
  roomId: string
): Promise<LenderShareLinkRecord[]> {
  try {
    const res = await fetch(
      `/api/lender-links/room/${encodeURIComponent(roomId)}`
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { links?: LenderShareLinkRecord[] };
    return Array.isArray(data.links) ? data.links : [];
  } catch {
    return [];
  }
}

export async function fetchLenderStatementByToken(token: string): Promise<{
  ok: boolean;
  status: number;
  data?: LenderShareLinkRecord;
  error?: string;
}> {
  try {
    const res = await fetch(`/api/lender-links/${encodeURIComponent(token)}`);
    const json = (await res.json().catch(() => ({}))) as LenderShareLinkRecord & {
      error?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: json.error || 'Unable to load statement link.',
      };
    }
    return { ok: true, status: res.status, data: json };
  } catch {
    return {
      ok: false,
      status: 500,
      error: 'Network error loading statement.',
    };
  }
}

export async function revokeLenderShareLink(
  token: string,
  roomId: string
): Promise<boolean> {
  try {
    const res = await fetch(
      `/api/lender-links/${encodeURIComponent(token)}/revoke`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}
