import { Injectable, signal, computed } from '@angular/core';

export interface AuthState {
  token: string | null;
  userEmail: string | null;
}

type SendMessageFn = <T>(message: unknown) => Promise<T>;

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

  readonly isAuthenticated = computed(() => !!this.authState().token);
  readonly userEmail = computed(() => this.authState().userEmail);
  readonly isLoading = computed(() => this.loading());
  readonly authError = computed(() => this.error());

  private get sendMessage(): SendMessageFn {
    const fn = (window as unknown as Record<string, unknown>)['funnelcakeSendMessage'];
    if (!fn) {
      throw new Error('Extension messaging not available');
    }
    return fn as SendMessageFn;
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
