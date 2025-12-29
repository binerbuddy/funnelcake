/**
 * Funnelcake Content Script
 * Injects the sidebar into Google Calendar
 */

const SIDEBAR_ID = 'funnelcake-sidebar';
const SIDEBAR_WIDTH = 320;

// Wait for the page to be ready
function waitForCalendar(): Promise<void> {
  return new Promise((resolve) => {
    // Look for Google Calendar's main content area
    const checkForCalendar = () => {
      const calendarContent = document.querySelector('[role="main"]');
      if (calendarContent) {
        resolve();
      } else {
        requestAnimationFrame(checkForCalendar);
      }
    };
    checkForCalendar();
  });
}

async function injectSidebar(): Promise<void> {
  // Don't inject if already present
  if (document.getElementById(SIDEBAR_ID)) {
    return;
  }

  await waitForCalendar();

  // Create sidebar container using DOM APIs (innerHTML blocked by Trusted Types)
  const sidebar = document.createElement('div');
  sidebar.id = SIDEBAR_ID;

  const root = document.createElement('div');
  root.id = 'funnelcake-root';

  const loading = document.createElement('div');
  loading.className = 'funnelcake-loading';
  loading.textContent = 'Loading Funnelcake...';

  root.appendChild(loading);
  sidebar.appendChild(root);

  // Add styles
  const styles = document.createElement('style');
  styles.textContent = `
    #${SIDEBAR_ID} {
      position: fixed;
      top: 0;
      right: 0;
      width: ${SIDEBAR_WIDTH}px;
      height: 100vh;
      background: #fff;
      box-shadow: -2px 0 8px rgba(0, 0, 0, 0.1);
      z-index: 9999;
      overflow-y: auto;
      font-family: 'Google Sans', Roboto, sans-serif;
    }

    #funnelcake-root {
      height: 100%;
      display: flex;
      flex-direction: column;
    }

    .funnelcake-loading {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 100%;
      color: #5f6368;
      font-size: 14px;
    }

    /* Adjust Google Calendar to make room for sidebar */
    body {
      margin-right: ${SIDEBAR_WIDTH}px !important;
    }

    /* Funnelcake header */
    .funnelcake-header {
      padding: 16px;
      border-bottom: 1px solid #e0e0e0;
      background: #4285f4;
      color: white;
    }

    .funnelcake-header h1 {
      margin: 0;
      font-size: 18px;
      font-weight: 500;
    }

    .funnelcake-header .user-email {
      font-size: 12px;
      opacity: 0.9;
      margin-top: 4px;
    }

    /* Auth section */
    .funnelcake-auth {
      padding: 24px 16px;
      text-align: center;
    }

    .funnelcake-auth button {
      background: #4285f4;
      color: white;
      border: none;
      padding: 12px 24px;
      border-radius: 4px;
      font-size: 14px;
      cursor: pointer;
      font-family: inherit;
    }

    .funnelcake-auth button:hover {
      background: #3367d6;
    }

    .funnelcake-auth button:disabled {
      background: #ccc;
      cursor: not-allowed;
    }

    /* Content section */
    .funnelcake-content {
      flex: 1;
      padding: 16px;
      overflow-y: auto;
    }

    .funnelcake-status {
      padding: 8px 12px;
      background: #e8f0fe;
      border-radius: 4px;
      font-size: 13px;
      color: #1967d2;
      margin-bottom: 16px;
    }

    .funnelcake-logout {
      background: transparent;
      border: 1px solid #dadce0;
      color: #5f6368;
      padding: 8px 16px;
      border-radius: 4px;
      font-size: 13px;
      cursor: pointer;
      margin-top: 16px;
    }

    .funnelcake-logout:hover {
      background: #f1f3f4;
    }
  `;

  document.head.appendChild(styles);
  document.body.appendChild(sidebar);

  // Load the Angular app
  await loadAngularApp();
}

async function loadAngularApp(): Promise<void> {
  const extensionUrl = chrome.runtime.getURL('');

  // Load Angular styles
  const styleLink = document.createElement('link');
  styleLink.rel = 'stylesheet';
  styleLink.href = `${extensionUrl}styles.css`;
  document.head.appendChild(styleLink);

  // Load Angular scripts
  try {
    // Load polyfills first if they exist
    try {
      await loadScript(`${extensionUrl}polyfills.js`);
    } catch {
      // Polyfills might not exist, that's ok
    }

    // Load main Angular bundle
    await loadScript(`${extensionUrl}main.js`);
  } catch (error) {
    console.error('Failed to load Angular app:', error);
    const root = document.getElementById('funnelcake-root');
    if (root) {
      // Use DOM APIs instead of innerHTML (Trusted Types)
      root.textContent = '';

      const header = document.createElement('div');
      header.className = 'funnelcake-header';
      const h1 = document.createElement('h1');
      h1.textContent = 'Funnelcake';
      header.appendChild(h1);

      const content = document.createElement('div');
      content.className = 'funnelcake-content';
      const status = document.createElement('div');
      status.className = 'funnelcake-status';
      status.style.background = '#fce8e6';
      status.style.color = '#c5221f';
      status.textContent = 'Failed to load app. Please reload the page.';
      content.appendChild(status);

      root.appendChild(header);
      root.appendChild(content);
    }
  }
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.type = 'module';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });
}

// Bridge between page context (Angular) and extension context (Chrome APIs)
// The Angular app uses postMessage, we relay to chrome.runtime

interface BridgeMessage {
  type: 'FUNNELCAKE_REQUEST';
  id: string;
  payload: unknown;
}

interface BridgeResponse {
  type: 'FUNNELCAKE_RESPONSE';
  id: string;
  success: boolean;
  data?: unknown;
  error?: string;
}

// Listen for messages from the page (Angular app)
window.addEventListener('message', async (event) => {
  // Only accept messages from the same window
  if (event.source !== window) return;

  const message = event.data as BridgeMessage;
  if (message?.type !== 'FUNNELCAKE_REQUEST') return;

  try {
    // Forward to background script via chrome.runtime
    const response = await new Promise<{ success: boolean; data?: unknown; error?: string }>((resolve, reject) => {
      chrome.runtime.sendMessage(message.payload, (resp) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          resolve(resp);
        }
      });
    });

    // Send response back to page
    const bridgeResponse: BridgeResponse = {
      type: 'FUNNELCAKE_RESPONSE',
      id: message.id,
      success: response.success,
      data: response.data,
      error: response.error,
    };
    window.postMessage(bridgeResponse, '*');
  } catch (error) {
    const bridgeResponse: BridgeResponse = {
      type: 'FUNNELCAKE_RESPONSE',
      id: message.id,
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
    window.postMessage(bridgeResponse, '*');
  }
});

// Initialize
console.log('Funnelcake content script loaded');
injectSidebar();
