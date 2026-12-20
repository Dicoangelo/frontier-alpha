type MessageHandler = (data: unknown) => void;

export type ConnectionState = 'connected' | 'reconnecting' | 'disconnected' | 'offline';
export type TransportType = 'websocket' | 'sse' | 'polling' | null;

/**
 * US-006: After this many consecutive failed reconnect attempts, the WS layer
 * gives up on the WebSocket transport for the rest of the session and
 * surfaces a terminal "offline" banner. The fallback chain (SSE → polling)
 * keeps quote data flowing so the rest of the app stays usable.
 */
const MAX_WS_RECONNECTS_BEFORE_OFFLINE = 3;

/**
 * Streaming quote client. Note: quote *data* is 15-minute delayed (Polygon
 * Stocks Starter feed); the transports below describe delivery latency of that
 * delayed data, not real-time exchange data.
 *
 * Transport priority:
 * 1. WebSocket → ws://server:port/ws/quotes (persistent, low-latency delivery)
 * 2. SSE → /api/v1/quotes/stream?sse=true (30s timeout, auto-reconnect)
 * 3. Polling → /api/v1/quotes/stream (10s interval fallback)
 *
 * US-028: Hardened reconnection with:
 * - Jittered exponential backoff
 * - Page visibility API (pause when tab hidden)
 * - Heartbeat ping/pong (30s interval, 5s timeout)
 * - Max 10 attempts before polling fallback
 * - Reconnect countdown emitted on each attempt
 */
/**
 * SSE is parked, not deleted. `GET /api/v1/quotes/stream?sse=true` has no
 * event-stream branch on the server (it returns the JSON batch regardless), and
 * the Vercel tier answers through `fastify.inject()` which cannot stream at all.
 * Every SSE attempt therefore produced a browser-level
 * "EventSource's response has a MIME type ("application/json")" error and a
 * ~15s gap before quotes appeared. Flip this on only once a streaming tier
 * actually emits `text/event-stream`.
 */
const SSE_ENABLED = false;

const DEAD_RAILWAY_WS_HOST = /(^|\.)up\.railway\.app$/i;
const HOSTED_PRODUCTION_DOMAIN = /(^|\.)(metaventionsai\.com|vercel\.app)$/i;
const LOCAL_DEV_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function isDecommissionedRailwayUrl(rawUrl: string): boolean {
  try {
    const normalized = rawUrl.replace(/^ws(s?):\/\//i, 'http$1://');
    const parsed = new URL(normalized);
    return DEAD_RAILWAY_WS_HOST.test(parsed.hostname);
  } catch {
    return /frontier-alpha-api-production\.up\.railway\.app/i.test(rawUrl);
  }
}

export interface ResolveWebSocketUrlInput {
  apiUrl?: string;
  wsUrl?: string;
  serverPort?: string;
  hostname?: string;
  protocol?: string;
}

/**
 * Resolve the WebSocket URL for streaming quotes, or return `null` to skip
 * WebSocket handshakes and use same-origin HTTP polling directly.
 *
 * Defense 1: Trim env values because Vercel env vars can carry stray whitespace
 * or trailing newlines.
 * Defense 2: Ignore decommissioned Railway hosts (`*.up.railway.app`), which
 * return HTTP 502 on `/ws/quotes` upgrades.
 * Defense 3: On hosted Vercel domains (`*.metaventionsai.com`, `*.vercel.app`)
 * or non-local origins without an explicit non-Railway URL, never fall back to
 * `:3000/ws/quotes`; poll `/api/v1/quotes/stream` directly.
 */
export function resolveWebSocketUrl(input: ResolveWebSocketUrlInput): string | null {
  const trim = (v: string | undefined): string => (v ?? '').trim();
  const explicitUrl = trim(input.apiUrl) || trim(input.wsUrl);

  if (explicitUrl) {
    if (isDecommissionedRailwayUrl(explicitUrl)) {
      return null;
    }
    const wsBase = explicitUrl.replace(/^http/i, 'ws').replace(/\/+$/, '');
    return wsBase.endsWith('/ws/quotes') ? wsBase : `${wsBase}/ws/quotes`;
  }

  const hostname = trim(input.hostname);
  if (!hostname || HOSTED_PRODUCTION_DOMAIN.test(hostname) || !LOCAL_DEV_HOSTS.has(hostname)) {
    return null;
  }

  const protocol = input.protocol === 'https:' ? 'wss:' : 'ws:';
  const port = trim(input.serverPort) || '3000';
  return `${protocol}//${hostname}:${port}/ws/quotes`;
}

/** Polling cadence. Quotes are 15-minute delayed upstream; 15s is plenty. */
const POLL_INTERVAL_MS = 15_000;

class QuoteStreamClient {
  private ws: WebSocket | null = null;
  private eventSource: EventSource | null = null;
  private pollingInterval: ReturnType<typeof setInterval> | null = null;
  private handlers: Map<string, Set<MessageHandler>> = new Map();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10; // US-028: increased from 5
  private baseReconnectDelay = 1000; // 1s base
  private subscribedSymbols: string[] = [];
  private isConnected = false;
  private _connectionState: ConnectionState = 'disconnected';
  private transport: TransportType = null;

  // US-006: WS-specific failure tracking. After N WS handshake/close failures
  // we abandon WebSocket for the rest of the session and switch to the SSE /
  // polling fallback chain — banner enters terminal 'offline' state instead
  // of looping "Reconnecting · N · Ns" forever.
  private wsFailureCount = 0;
  private wsAbandoned = false;
  private lastCloseCode: number | null = null;

  // US-028: Heartbeat state
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private heartbeatTimeout: ReturnType<typeof setTimeout> | null = null;

  // US-028: Reconnect countdown timer
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  // US-028: Page visibility
  private _visibilityHandler: (() => void) | null = null;
  private pendingReconnectAt: number | null = null;

  constructor() {
    if (typeof document !== 'undefined') {
      this._visibilityHandler = () => {
        if (!document.hidden && this._connectionState === 'reconnecting' && this.pendingReconnectAt !== null) {
          // Tab became visible — reconnect immediately instead of waiting
          const remaining = this.pendingReconnectAt - Date.now();
          if (remaining > 0) {
            // Still waiting — let timer fire naturally
          }
          // If tab was hidden for a long time and we had no pending reconnect, try now
          if (this.reconnectTimer === null && !this.isConnected) {
            this.connect();
          }
        }
      };
      document.addEventListener('visibilitychange', this._visibilityHandler);
    }
  }

  /**
   * Connect to the quote stream.
   * Tries WebSocket first, falls back to SSE, then polling.
   */
  connect() {
    if (this.isConnected) return;

    // US-006: If WS has been abandoned for the session, skip straight to the
    // fallback chain. This is the "polling is the live transport" reality.
    if (this.wsAbandoned) {
      this.startFallback();
      return;
    }

    // Try WebSocket first (connects to Fastify server) — but do not make the
    // user wait on the handshake. A dead WS tier used to cost 15-30s of blank
    // prices while three attempts timed out; one immediate REST poll puts
    // quotes on screen now, and the WS (if it ever opens) simply takes over.
    const wsUrl = this.getWebSocketUrl();
    if (wsUrl) {
      this.connectWebSocket(wsUrl);
      void this.pollOnce();
    } else {
      this.startFallback();
    }
  }

  /**
   * Fallback transport selector. SSE only when a streaming tier exists (see
   * SSE_ENABLED); otherwise polling, which is the honest transport for
   * 15-minute delayed data served from a serverless REST tier.
   */
  private startFallback() {
    if (SSE_ENABLED && typeof EventSource !== 'undefined') {
      this.connectSSE();
    } else {
      this.startPolling();
    }
  }

  /**
   * Build WebSocket URL from environment.
   *
   * Defense: Vercel env values occasionally carry stray whitespace / trailing
   * newlines (echo-pipe artifact). A literal "\n" is *truthy* in JS, so an
   * unsanitized env will short-circuit the precedence chain and produce a
   * malformed URL like "\n/ws/quotes". Trimming on read makes the precedence
   * deterministic regardless of how the env got set.
   *
   * Precedence: VITE_API_URL → VITE_WS_URL → same-host dev fallback.
   * VITE_API_URL='' (empty, intentional for same-origin REST on Vercel)
   * falls through to VITE_WS_URL because empty string is falsy after trim.
   */
  private getWebSocketUrl(): string | null {
    return resolveWebSocketUrl({
      apiUrl: import.meta.env.VITE_API_URL,
      wsUrl: import.meta.env.VITE_WS_URL,
      serverPort: import.meta.env.VITE_SERVER_PORT,
      hostname: typeof window !== 'undefined' ? window.location.hostname : '',
      protocol: typeof window !== 'undefined' ? window.location.protocol : 'http:',
    });
  }

  /**
   * Connect via native WebSocket to Fastify server
   */
  private connectWebSocket(url: string) {
    try {
      this.ws = new WebSocket(url);
      this.transport = 'websocket';

      this.ws.onopen = () => {
        // WS delivers pushes now — the bootstrap/fallback poll is redundant.
        this.stopPolling();
        this.transport = 'websocket';
        this.isConnected = true;
        this.setConnectionState('connected');
        this.reconnectAttempts = 0;
        // US-006: Successful upgrade — reset WS failure counter so a single
        // mid-session blip doesn't accelerate us into 'offline' state.
        this.wsFailureCount = 0;
        this.notifyHandlers('connected', { connected: true });

        // Re-subscribe all tracked symbols after reconnect (US-028: AC#3)
        if (this.subscribedSymbols.length > 0) {
          this.sendWsSubscribe(this.subscribedSymbols);
        }

        // US-028: Start heartbeat
        this.startHeartbeat();
      };

      this.ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data as string) as Record<string, unknown>;
          if (message.type === 'pong') {
            // Heartbeat pong received — clear pong timeout
            this.clearHeartbeatTimeout();
          } else if (message.type === 'quote' && message.data) {
            this.notifyHandlers('quote', message.data);
          }
        } catch (e) {
          console.error('WebSocket message parse error:', e);
        }
      };

      this.ws.onclose = (event) => {
        this.isConnected = false;
        this.ws = null;
        this.stopHeartbeat();
        this.lastCloseCode = event?.code ?? null;
        this.wsFailureCount++;

        // US-006: Log close code at most once per failure burst so we don't
        // spam the console with the same 1006 forever.
        if (this.wsFailureCount <= MAX_WS_RECONNECTS_BEFORE_OFFLINE) {
          console.warn(
            `[wsClient] WebSocket closed (code=${event?.code ?? 'n/a'}, reason=${event?.reason || 'none'}, attempt=${this.wsFailureCount}/${MAX_WS_RECONNECTS_BEFORE_OFFLINE})`,
          );
        }

        if (this.wsFailureCount >= MAX_WS_RECONNECTS_BEFORE_OFFLINE) {
          this.abandonWebSocket();
          return;
        }

        this.setConnectionState('reconnecting');
        this.notifyHandlers('connected', { connected: false });
        this.attemptReconnect();
      };

      this.ws.onerror = () => {
        // onclose follows and owns the retry/abandon bookkeeping; here we only
        // make sure quotes keep flowing while that plays out.
        this.ws?.close();
        this.ws = null;
        this.stopHeartbeat();
        this.startFallback();
      };
    } catch {
      // WebSocket constructor can throw (e.g., invalid URL)
      this.startFallback();
    }
  }

  /**
   * Send subscribe message over WebSocket
   */
  private sendWsSubscribe(symbols: string[]) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'subscribe', symbols }));
    }
  }

  /**
   * US-028: Heartbeat — ping every 30s, reconnect if no pong within 5s
   */
  private startHeartbeat() {
    this.stopHeartbeat();
    this.heartbeatInterval = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'ping' }));
        // Expect pong within 5s
        this.heartbeatTimeout = setTimeout(() => {
          console.warn('WebSocket heartbeat timeout — reconnecting');
          this.ws?.close();
        }, 5000);
      }
    }, 30000);
  }

  private stopHeartbeat() {
    if (this.heartbeatInterval !== null) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    this.clearHeartbeatTimeout();
  }

  private clearHeartbeatTimeout() {
    if (this.heartbeatTimeout !== null) {
      clearTimeout(this.heartbeatTimeout);
      this.heartbeatTimeout = null;
    }
  }

  /**
   * Connect using Server-Sent Events (fallback for Vercel deployments)
   */
  private connectSSE() {
    if (this.subscribedSymbols.length === 0) return;

    this.transport = 'sse';
    const apiUrl = import.meta.env.VITE_API_URL || '';
    const symbolsParam = this.subscribedSymbols.join(',');
    const url = `${apiUrl}/api/v1/quotes/stream?symbols=${symbolsParam}&sse=true`;

    this.eventSource = new EventSource(url);

    this.eventSource.onopen = () => {
      this.isConnected = true;
      this.setConnectionState('connected');
      this.reconnectAttempts = 0;
      this.notifyHandlers('connected', { connected: true });
    };

    this.eventSource.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data as string) as Record<string, unknown>;

        if (message.type === 'quotes' && Array.isArray(message.data)) {
          for (const quote of message.data as unknown[]) {
            this.notifyHandlers('quote', quote);
          }
        } else if (message.type === 'complete') {
          // SSE stream ended (30s timeout), reconnect
          this.reconnect();
        }
      } catch (e) {
        console.error('SSE message parse error:', e);
      }
    };

    this.eventSource.onerror = () => {
      this.isConnected = false;
      this.setConnectionState('reconnecting');
      this.notifyHandlers('connected', { connected: false });
      this.eventSource?.close();
      this.eventSource = null;
      this.attemptReconnect();
    };
  }

  /**
   * One REST fetch of the batch quote endpoint. Used both as the bootstrap
   * while a WebSocket handshake is in flight and as the polling tick.
   *
   * A successful poll IS a connected state for everything the UI cares about
   * (fresh numbers are arriving), so it clears any reconnecting/offline banner
   * and labels the transport honestly as `polling`.
   */
  private async pollOnce(): Promise<void> {
    if (this.subscribedSymbols.length === 0) return;
    const apiUrl = (import.meta.env.VITE_API_URL || '').trim();

    try {
      const symbolsParam = this.subscribedSymbols.join(',');
      const response = await fetch(`${apiUrl}/api/v1/quotes/stream?symbols=${symbolsParam}`);
      if (!response.ok) throw new Error(`quotes/stream ${response.status}`);

      const result = await response.json() as { success: boolean; data?: unknown[] };
      if (!result.success || !Array.isArray(result.data)) return;

      // Do not clobber a live WebSocket that opened while this poll was in
      // flight — its onopen already owns the transport label.
      if (this.ws?.readyState !== WebSocket.OPEN) {
        this.transport = 'polling';
        if (!this.isConnected || this._connectionState !== 'connected') {
          this.isConnected = true;
          this.setConnectionState('connected');
        }
        this.notifyHandlers('connected', { connected: true });
      }

      for (const quote of result.data) {
        this.notifyHandlers('quote', quote);
      }
    } catch (error) {
      // Only a *polling* transport reports the outage — while WS is still
      // negotiating, a failed bootstrap poll is not the user's problem yet.
      if (this.transport === 'polling') {
        console.warn('[wsClient] polling error:', error);
        this.isConnected = false;
        this.setConnectionState('disconnected');
        this.notifyHandlers('connected', { connected: false });
      }
    }
  }

  /**
   * Polling transport. Idempotent: a second call while an interval is already
   * running is a no-op, so the WS error/close/abandon paths can all "ensure
   * polling" without stacking timers.
   */
  private startPolling() {
    if (this.pollingInterval !== null) return;
    this.transport = 'polling';
    void this.pollOnce();
    this.pollingInterval = setInterval(() => void this.pollOnce(), POLL_INTERVAL_MS);
  }

  private stopPolling() {
    if (this.pollingInterval !== null) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
  }

  /**
   * Subscribe to symbols
   */
  subscribe(symbols: string[]) {
    const newSymbols = symbols.filter(s => !this.subscribedSymbols.includes(s));
    if (newSymbols.length === 0) return;

    this.subscribedSymbols = [...new Set([...this.subscribedSymbols, ...symbols])];

    if (this.transport === 'websocket' && this.ws?.readyState === WebSocket.OPEN) {
      // WebSocket: just send subscribe for new symbols (no reconnect needed)
      this.sendWsSubscribe(newSymbols);
    } else if (this.isConnected) {
      // SSE/polling: need to reconnect with full symbol list
      this.disconnect();
      this.connect();
    } else {
      this.connect();
    }
  }

  /**
   * Unsubscribe from symbols
   */
  unsubscribe(symbols: string[]) {
    this.subscribedSymbols = this.subscribedSymbols.filter(s => !symbols.includes(s));

    if (this.subscribedSymbols.length === 0) {
      this.disconnect();
    } else if (this.transport !== 'websocket' && this.isConnected) {
      // SSE/polling need reconnect to change symbols
      this.disconnect();
      this.connect();
    }
  }

  /**
   * Register event handler
   */
  on(type: string, handler: MessageHandler): () => void {
    if (!this.handlers.has(type)) {
      this.handlers.set(type, new Set());
    }
    this.handlers.get(type)!.add(handler);

    return () => {
      this.handlers.get(type)?.delete(handler);
    };
  }

  private notifyHandlers(type: string, data: unknown) {
    this.handlers.get(type)?.forEach((handler) => handler(data));
  }

  /**
   * US-028: Jittered exponential backoff
   * delay = baseDelay * 2^attempt * (0.5 + Math.random() * 0.5)
   */
  computeReconnectDelay(attempt: number): number {
    return this.baseReconnectDelay * Math.pow(2, attempt) * (0.5 + Math.random() * 0.5);
  }

  /**
   * US-006: Terminal state. Called after MAX_WS_RECONNECTS_BEFORE_OFFLINE
   * consecutive WS handshake/close failures. We mark WS as abandoned for
   * this session, surface the 'offline' connection state to the banner, and
   * pivot to the SSE/polling fallback so quotes keep flowing.
   *
   * Once 'offline' we do NOT retry the WebSocket until the page reloads.
   * One log line per session, never a stuck "Reconnecting" spinner.
   */
  private abandonWebSocket() {
    if (this.wsAbandoned) return;
    this.wsAbandoned = true;

    console.warn(
      `[wsClient] WebSocket abandoned for session after ${this.wsFailureCount} failed attempts (last close code=${this.lastCloseCode ?? 'n/a'}). Polling is the transport for this session.`,
    );

    // Cancel any pending reconnect timer.
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.pendingReconnectAt = null;

    // If polling is already delivering quotes, this is not an outage from the
    // user's point of view — keep the 'connected · polling' state and do not
    // flash the offline pill. Only a session with NO working transport shows
    // the terminal state (the next failed poll will set it).
    if (this.pollingInterval !== null && this.isConnected) {
      this.transport = 'polling';
      this.setConnectionState('connected');
      return;
    }

    this.transport = null;
    this._connectionState = 'offline';
    this.notifyHandlers('connectionState', {
      state: this._connectionState,
      transport: this.transport,
      closeCode: this.lastCloseCode,
    });
    this.notifyHandlers('connected', { connected: false });

    // Kick the fallback so the rest of the app keeps getting quotes.
    if (this.subscribedSymbols.length > 0) {
      this.startFallback();
    }
  }

  private attemptReconnect() {
    if (this.wsAbandoned) {
      // Defensive: if something queued a reconnect after we abandoned, no-op.
      return;
    }
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.setConnectionState('disconnected');
      this.transport = null;
      this.startPolling();
      return;
    }

    // US-028: Pause reconnection when tab is hidden
    if (typeof document !== 'undefined' && document.hidden) {
      // Tab is hidden — defer reconnection to visibilitychange
      this.setConnectionState('reconnecting');
      const onVisible = () => {
        document.removeEventListener('visibilitychange', onVisible);
        this.attemptReconnect();
      };
      document.addEventListener('visibilitychange', onVisible);
      return;
    }

    this.reconnectAttempts++;

    // US-028: Jittered exponential backoff
    const delay = this.computeReconnectDelay(this.reconnectAttempts - 1);
    this.setConnectionState('reconnecting');
    this.pendingReconnectAt = Date.now() + delay;
    this.notifyHandlers('connectionState', {
      state: this._connectionState,
      attempt: this.reconnectAttempts,
      nextRetryMs: delay,
      transport: this.transport,
    });

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.pendingReconnectAt = null;
      this.connect();
    }, delay);
  }

  private setConnectionState(state: ConnectionState) {
    this._connectionState = state;
    this.notifyHandlers('connectionState', { state, transport: this.transport });
  }

  private reconnect() {
    this.disconnect();
    setTimeout(() => {
      this.connect();
    }, 5000);
  }

  /**
   * US-005: User-initiated WebSocket reset.
   *
   * Clears the session-level "abandoned" flag, zeros the failure counters,
   * forgets the last close code, and triggers a fresh handshake attempt.
   * Used by the <DegradedService> "Reconnect" affordance on the offline pill.
   *
   * Distinct from internal reconnect logic (which respects the abandoned flag
   * on purpose so we don't loop): this is the explicit "user wants to try
   * again" lever and therefore allowed to bypass that gate.
   *
   * Idempotent on a healthy connection: if WS is already live we no-op
   * (the existing onopen handler resets counters too, so calling this is
   * safe). Subscribed symbols are preserved across the reset.
   */
  resetWebSocket() {
    // Tear down whatever transport is currently active so we start clean.
    // We can't call disconnect() because it would clear subscribedSymbols
    // implicitly via unsubscribe paths upstream — keep that list intact.
    if (this.ws) {
      try { this.ws.close(); } catch { /* ignore */ }
      this.ws = null;
    }
    if (this.eventSource) {
      try { this.eventSource.close(); } catch { /* ignore */ }
      this.eventSource = null;
    }
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
    this.stopHeartbeat();
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    // Clear the gates that prevent a fresh WS handshake.
    this.wsAbandoned = false;
    this.wsFailureCount = 0;
    this.reconnectAttempts = 0;
    this.lastCloseCode = null;
    this.pendingReconnectAt = null;
    this.isConnected = false;
    this.transport = null;

    // Surface the in-flight "reconnecting" state immediately so the banner
    // updates within the 5s budget instead of waiting for the WS handshake
    // to resolve.
    this.setConnectionState('reconnecting');
    this.notifyHandlers('connectionState', {
      state: this._connectionState,
      transport: this.transport,
      attempt: 0,
      nextRetryMs: 0,
    });

    // Fire the fresh handshake.
    this.connect();
  }

  /**
   * Disconnect from the stream and clean up ALL timers (US-028: AC#7)
   */
  disconnect() {
    this.isConnected = false;
    this.setConnectionState('disconnected');

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }

    this.stopPolling();

    // US-028: Clean up all timers
    this.stopHeartbeat();

    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.pendingReconnectAt = null;
    this.transport = null;
    this.notifyHandlers('connected', { connected: false });
  }

  /**
   * Remove page visibility event listener and clean up
   */
  destroy() {
    this.disconnect();
    if (this._visibilityHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this._visibilityHandler);
      this._visibilityHandler = null;
    }
  }

  get connected(): boolean {
    return this.isConnected;
  }

  get symbols(): string[] {
    return [...this.subscribedSymbols];
  }

  get activeTransport(): TransportType {
    return this.transport;
  }

  get connectionState(): ConnectionState {
    return this._connectionState;
  }

  get nextRetryMs(): number | null {
    if (this.pendingReconnectAt === null) return null;
    return Math.max(0, this.pendingReconnectAt - Date.now());
  }

  /** US-006: Last WebSocket close code observed this session (or null). */
  get closeCode(): number | null {
    return this.lastCloseCode;
  }

  /** US-006: True once WS has been abandoned for the rest of the session. */
  get isWsAbandoned(): boolean {
    return this.wsAbandoned;
  }
}

// Export singleton instance
export const wsClient = new QuoteStreamClient();
