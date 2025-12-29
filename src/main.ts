import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

// When running as a Chrome extension, the root element is injected by content script
const funnelcakeRoot = document.getElementById('funnelcake-root');

if (funnelcakeRoot) {
  // Create app-root element inside the funnelcake container
  funnelcakeRoot.innerHTML = '<app-root></app-root>';
}

bootstrapApplication(App, appConfig)
  .then(() => console.log('Funnelcake Angular app initialized'))
  .catch((err) => console.error('Funnelcake bootstrap error:', err));
