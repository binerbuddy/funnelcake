import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

// When running as a Chrome extension, the root element is injected by content script
const funnelcakeRoot = document.getElementById('funnelcake-root');

if (funnelcakeRoot) {
  // Create app-root element inside the funnelcake container using DOM APIs
  // (innerHTML is blocked by Trusted Types on Google Calendar)
  funnelcakeRoot.textContent = '';
  const appRoot = document.createElement('app-root');
  funnelcakeRoot.appendChild(appRoot);
}

bootstrapApplication(App, appConfig)
  .then(() => console.log('Funnelcake Angular app initialized'))
  .catch((err) => console.error('Funnelcake bootstrap error:', err));
