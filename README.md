# Funnelcake

A Chrome extension that adds a "Funnel Method" sidebar to Google Calendar, pulling tasks from Google Tasks as the warehouse and enabling categorization, prioritization, and time-blocking directly into the calendar.

## Development Setup

### Prerequisites

- Node.js 20+
- npm 9+
- Angular CLI (`npm install -g @angular/cli`)

### Installation

```bash
npm install
```

### Building

```bash
npm run build
```

This builds both the Angular app and extension scripts to `dist/funnelcake/browser/`.

### Development with Watch Mode

```bash
npm run dev
```

This watches for changes and rebuilds automatically.

## Google Cloud Project Setup

Before the extension can authenticate with Google, you need to set up a Google Cloud project with OAuth credentials.

### Step 1: Create a Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Click "Select a project" dropdown at the top
3. Click "New Project"
4. Name it "Funnelcake" (or any name you prefer)
5. Click "Create"

### Step 2: Enable Required APIs

1. In your project, go to "APIs & Services" > "Library"
2. Search for and enable each of these APIs:
   - **Google Tasks API**
   - **Google Calendar API**

### Step 3: Configure OAuth Consent Screen

1. Go to "APIs & Services" > "OAuth consent screen"
2. Choose "External" user type (unless you have a Google Workspace org)
3. Fill in the required fields:
   - App name: "Funnelcake"
   - User support email: your email
   - Developer contact email: your email
4. Click "Save and Continue"
5. On "Scopes" page, click "Add or Remove Scopes"
6. Add these scopes:
   - `https://www.googleapis.com/auth/tasks`
   - `https://www.googleapis.com/auth/calendar.events`
   - `https://www.googleapis.com/auth/userinfo.email`
7. Click "Save and Continue"
8. On "Test users" page, add your Google account email
9. Click "Save and Continue"

### Step 4: Create OAuth Credentials

1. Go to "APIs & Services" > "Credentials"
2. Click "Create Credentials" > "OAuth client ID"
3. Application type: **Chrome Extension**
4. Name: "Funnelcake Extension"
5. For "Item ID", you'll need to first load the extension to get its ID:
   - Build the extension: `npm run build`
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode" (top right toggle)
   - Click "Load unpacked" and select `dist/funnelcake/browser/`
   - Copy the extension ID (a long string like `abcdefghijklmnopqrstuvwxyz123456`)
6. Paste the extension ID into the "Item ID" field
7. Click "Create"
8. Copy the Client ID (looks like `123456789-abc...xyz.apps.googleusercontent.com`)

### Step 5: Update the Extension

1. Open `public/manifest.json`
2. Replace `YOUR_CLIENT_ID.apps.googleusercontent.com` with your actual Client ID
3. Rebuild: `npm run build`
4. Reload the extension in Chrome

## Loading the Extension in Chrome

1. Build the project: `npm run build`
2. Open Chrome and go to `chrome://extensions/`
3. Enable "Developer mode" (top right toggle)
4. Click "Load unpacked"
5. Select the `dist/funnelcake/browser/` folder
6. Navigate to [Google Calendar](https://calendar.google.com)
7. You should see the Funnelcake sidebar on the right

## Project Structure

```
funnelcake/
├── src/
│   ├── app/                    # Angular sidebar app
│   │   ├── services/           # Auth and API services
│   │   ├── app.ts              # Main component
│   │   ├── app.html            # Template
│   │   └── app.scss            # Styles
│   ├── background/             # Service worker (auth, API calls)
│   │   └── service-worker.ts
│   ├── content/                # Content script (sidebar injection)
│   │   └── content-script.ts
│   └── main.ts                 # Angular bootstrap
├── public/
│   ├── manifest.json           # Chrome extension manifest
│   └── icons/                  # Extension icons
├── dist/funnelcake/browser/    # Build output (load this in Chrome)
└── FunnelcakePlan.md           # Full implementation plan
```

## Current Status

**Phase 1: Complete**
- Extension scaffold with Manifest V3
- OAuth authentication via Chrome Identity API
- Sidebar injection into Google Calendar
- Basic Angular UI with login/logout

**Phase 2: Complete**
- Google Tasks API integration
- Automatic "Funnel Warehouse" task list creation
- Task display with cards (title, notes preview, due date)
- Quick-add task input
- Mark tasks as complete
- Delete tasks
- Refresh button to sync with Google Tasks
- Funnel metadata storage in task notes (JSON format)

**Next: Phase 3**
- Category management (create, edit, delete categories)
- Drag-and-drop tasks into categories
- Category colors and filtering

See `FunnelcakePlan.md` for the full implementation roadmap.
