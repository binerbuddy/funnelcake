/**
 * Funnelcake Background Service Worker
 * Handles OAuth authentication and API communication
 */

interface AuthState {
  token: string | null;
  userEmail: string | null;
}

let authState: AuthState = {
  token: null,
  userEmail: null,
};

// Message types for communication with content script
export type MessageType =
  | { type: 'GET_AUTH_STATE' }
  | { type: 'LOGIN' }
  | { type: 'LOGOUT' }
  | { type: 'GET_USER_INFO' }
  | { type: 'FETCH_TASKS'; listId: string }
  | { type: 'API_REQUEST'; url: string; options?: RequestInit };

export type MessageResponse =
  | { success: true; data: unknown }
  | { success: false; error: string };

// Listen for messages from content script
chrome.runtime.onMessage.addListener(
  (message: MessageType, _sender, sendResponse: (response: MessageResponse) => void) => {
    handleMessage(message)
      .then((data) => sendResponse({ success: true, data }))
      .catch((error) => sendResponse({ success: false, error: error.message }));
    return true; // Keep the message channel open for async response
  }
);

async function handleMessage(message: MessageType): Promise<unknown> {
  switch (message.type) {
    case 'GET_AUTH_STATE':
      return getAuthState();
    case 'LOGIN':
      return login();
    case 'LOGOUT':
      return logout();
    case 'GET_USER_INFO':
      return getUserInfo();
    case 'FETCH_TASKS':
      return fetchTasks(message.listId);
    case 'API_REQUEST':
      return apiRequest(message.url, message.options);
    default:
      throw new Error('Unknown message type');
  }
}

async function getAuthState(): Promise<AuthState> {
  // Try to get a cached token silently
  try {
    const token = await getAuthToken(false);
    if (token) {
      authState.token = token;
      const userInfo = await getUserInfo();
      authState.userEmail = (userInfo as { email?: string })?.email ?? null;
    }
  } catch {
    // No cached token, user needs to login
  }
  return authState;
}

async function login(): Promise<AuthState> {
  const token = await getAuthToken(true);
  authState.token = token;

  const userInfo = await getUserInfo();
  authState.userEmail = (userInfo as { email?: string })?.email ?? null;

  return authState;
}

async function logout(): Promise<void> {
  if (authState.token) {
    await chrome.identity.removeCachedAuthToken({ token: authState.token });
  }
  authState = { token: null, userEmail: null };
}

async function getAuthToken(interactive: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive }, (token) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else if (token) {
        resolve(token);
      } else {
        reject(new Error('No token received'));
      }
    });
  });
}

async function getUserInfo(): Promise<unknown> {
  if (!authState.token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(
    'https://www.googleapis.com/oauth2/v2/userinfo',
    {
      headers: {
        Authorization: `Bearer ${authState.token}`,
      },
    }
  );

  if (!response.ok) {
    throw new Error('Failed to fetch user info');
  }

  return response.json();
}

async function fetchTasks(listId: string): Promise<unknown> {
  return apiRequest(
    `https://tasks.googleapis.com/tasks/v1/lists/${listId}/tasks`
  );
}

async function apiRequest(url: string, options: RequestInit = {}): Promise<unknown> {
  if (!authState.token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${authState.token}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (response.status === 401) {
    // Token expired, try to refresh
    await chrome.identity.removeCachedAuthToken({ token: authState.token });
    authState.token = await getAuthToken(true);

    // Retry the request
    const retryResponse = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${authState.token}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!retryResponse.ok) {
      throw new Error(`API request failed: ${retryResponse.statusText}`);
    }

    // Handle empty responses (e.g., DELETE)
    const retryText = await retryResponse.text();
    return retryText ? JSON.parse(retryText) : null;
  }

  if (!response.ok) {
    throw new Error(`API request failed: ${response.statusText}`);
  }

  // Handle empty responses (e.g., DELETE)
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

// Log when service worker starts
console.log('Funnelcake service worker initialized');
