import { Injectable, signal, computed } from '@angular/core';

export interface AuthState {
  token: string | null;
  userEmail: string | null;
}

interface BridgeResponse {
  type: 'FUNNELCAKE_RESPONSE';
  id: string;
  success: boolean;
  data?: unknown;
  error?: string;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly authState = signal<AuthState>({
    token: null,
    userEmail: null,
  });

  private readonly loading = signal(false);
  private readonly error = signal<string | null>(null);
  private readonly pendingRequests = new Map<string, {
    resolve: (value: unknown) => void;
    reject: (error: Error) => void;
  }>();

  readonly isAuthenticated = computed(() => !!this.authState().token);
  readonly userEmail = computed(() => this.authState().userEmail);
  readonly isLoading = computed(() => this.loading());
  readonly authError = computed(() => this.error());

  constructor() {
    // Listen for responses from the content script
    window.addEventListener('message', (event) => {
      if (event.source !== window) return;

      const response = event.data as BridgeResponse;
      if (response?.type !== 'FUNNELCAKE_RESPONSE') return;

      const pending = this.pendingRequests.get(response.id);
      if (!pending) return;

      this.pendingRequests.delete(response.id);

      if (response.success) {
        pending.resolve(response.data);
      } else {
        pending.reject(new Error(response.error || 'Request failed'));
      }
    });
  }

  private sendMessage<T>(payload: unknown): Promise<T> {
    return new Promise((resolve, reject) => {
      const id = crypto.randomUUID();

      this.pendingRequests.set(id, {
        resolve: resolve as (value: unknown) => void,
        reject,
      });

      // Send message to content script via postMessage
      window.postMessage({
        type: 'FUNNELCAKE_REQUEST',
        id,
        payload,
      }, '*');

      // Timeout after 30 seconds
      setTimeout(() => {
        if (this.pendingRequests.has(id)) {
          this.pendingRequests.delete(id);
          reject(new Error('Request timed out'));
        }
      }, 30000);
    });
  }

  async initialize(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);

    try {
      const state = await this.sendMessage<AuthState>({ type: 'GET_AUTH_STATE' });
      this.authState.set(state);
    } catch (err) {
      console.error('Failed to get auth state:', err);
      // Not an error - user just needs to login
    } finally {
      this.loading.set(false);
    }
  }

  async login(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);

    try {
      const state = await this.sendMessage<AuthState>({ type: 'LOGIN' });
      this.authState.set(state);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login failed';
      this.error.set(message);
      throw err;
    } finally {
      this.loading.set(false);
    }
  }

  async logout(): Promise<void> {
    this.loading.set(true);

    try {
      await this.sendMessage({ type: 'LOGOUT' });
      this.authState.set({ token: null, userEmail: null });
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      this.loading.set(false);
    }
  }

  async apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
    return this.sendMessage<T>({
      type: 'API_REQUEST',
      url,
      options,
    });
  }
}
