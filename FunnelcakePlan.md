# Funnel Method Chrome Extension - Implementation Plan

## Overview

A Chrome extension that adds a "Funnel Method" sidebar to Google Calendar, pulling tasks from Google Tasks as the warehouse and enabling categorization, prioritization, and time-blocking directly into the calendar.

---

## Architecture

### Tech Stack
- **Extension Framework:** Chrome Manifest V3
- **UI Framework:** Angular (standalone components, injected into page)
- **Build Tool:** Vite or Angular CLI with custom build config
- **APIs:** Google Tasks API, Google Calendar API
- **Auth:** OAuth 2.0 via Chrome Identity API

### Extension Components

```
funnel-extension/
├── manifest.json              # Extension config
├── src/
│   ├── background/
│   │   └── service-worker.ts  # Handles auth, API calls, message passing
│   ├── content/
│   │   └── content-script.ts  # Injects sidebar into Google Calendar
│   ├── sidebar/
│   │   ├── sidebar.component.ts   # Main Angular app
│   │   ├── warehouse/             # Top of funnel
│   │   ├── categories/            # Category management
│   │   ├── prioritized/           # Middle of funnel
│   │   └── shared/                # Drag-drop, task cards, etc.
│   ├── services/
│   │   ├── google-tasks.service.ts
│   │   ├── google-calendar.service.ts
│   │   └── funnel-state.service.ts
│   └── models/
│       └── task.model.ts
├── styles/
│   └── sidebar.scss
└── assets/
    └── icons/
```

---

## Data Model

### Task (extended from Google Tasks)

```typescript
interface FunnelTask {
  // From Google Tasks API
  id: string;
  title: string;
  notes?: string;
  due?: string;
  
  // Custom metadata (stored in task notes as JSON block)
  funnelMeta?: {
    category: string;        // e.g., "Work", "Home", "Health"
    priority?: number;       // 1-3, set during prioritization
    estimatedMinutes?: number;
    status: 'warehouse' | 'categorized' | 'prioritized' | 'scheduled';
  };
}
```

### Categories

```typescript
interface Category {
  id: string;
  name: string;
  color: string;
  icon?: string;
}
```

User-defined categories stored in `chrome.storage.sync` for cross-device persistence.

---

## Implementation Phases

### Phase 1: Extension Scaffold & Auth

**Goal:** Get a working extension that can authenticate with Google and display a sidebar on Google Calendar.

**Tasks:**

1. Initialize project structure
   - Set up manifest.json (Manifest V3)
   - Configure permissions: `identity`, `storage`, `activeTab`
   - Add host permissions for `https://calendar.google.com/*`

2. Set up Google Cloud Project
   - Create project in Google Cloud Console
   - Enable Google Tasks API and Google Calendar API
   - Create OAuth 2.0 credentials (Chrome Extension type)
   - Configure OAuth consent screen

3. Implement authentication
   - Use `chrome.identity.getAuthToken()` for OAuth flow
   - Store/refresh tokens appropriately
   - Create auth service with login/logout methods

4. Create content script
   - Detect when user is on Google Calendar
   - Inject sidebar container div into page
   - Style to sit alongside calendar (not overlay)

5. Basic sidebar UI
   - Angular standalone component
   - Simple "Connected as [email]" display
   - Logout button

**Acceptance Criteria:**
- Extension loads on Google Calendar
- User can authenticate with Google
- Sidebar appears next to calendar

---

### Phase 2: Google Tasks Integration (Warehouse)

**Goal:** Display tasks from a designated "Warehouse" task list in the sidebar.

**Tasks:**

1. Create Warehouse task list
   - On first run, check if "Funnel Warehouse" list exists
   - If not, create it via Tasks API
   - Store list ID in chrome.storage

2. Build Tasks service
   - Fetch all tasks from Warehouse list
   - Create new task
   - Update task (for adding metadata)
   - Delete task
   - Handle pagination if needed

3. Warehouse UI component
   - Display tasks as cards
   - Show title, notes preview, due date if set
   - Pull-to-refresh / refresh button
   - Empty state: "Add tasks from Google Tasks app on mobile"

4. Parse/store funnel metadata
   - When reading tasks, parse JSON from notes field
   - When updating, serialize metadata back to notes
   - Keep human-readable notes separate from metadata block

**Acceptance Criteria:**
- Tasks from Warehouse list appear in sidebar
- New tasks added via Google Tasks app appear on refresh
- Metadata survives round-trip

---

### Phase 3: Categories & Categorization

**Goal:** Allow users to define categories and drag tasks from Warehouse into them.

**Tasks:**

1. Category management
   - Default categories: Work, Home, Health, Family, Finance
   - Settings panel to add/edit/delete categories
   - Store in chrome.storage.sync
   - Color picker for each category

2. Categorization UI
   - Two-column or accordion layout: Warehouse | Categories
   - Drag and drop tasks from Warehouse to Category
   - Visual feedback during drag
   - Task card updates to show category color

3. Drag-drop implementation
   - Use Angular CDK DragDrop
   - On drop: update task metadata, sync to Google Tasks API
   - Optimistic UI update, rollback on failure

4. Filter/view options
   - Show all vs. show by category
   - Collapse/expand categories
   - Count badges per category

**Acceptance Criteria:**
- Users can create custom categories
- Drag task to category updates its status
- Categories persist across sessions

---

### Phase 4: Prioritization

**Goal:** Allow users to prioritize categorized tasks for the current week.

**Tasks:**

1. Prioritized list component
   - Separate section: "This Week" or "Prioritized"
   - Drag tasks from Categories into Prioritized
   - Orderable list (drag to reorder)

2. Priority metadata
   - Update task status to 'prioritized'
   - Store sort order in metadata
   - Optional: priority level (High/Medium/Low)

3. Time estimation
   - Quick input: estimated minutes per task
   - Show total estimated time for prioritized list
   - Visual warning if over X hours

4. Weekly reset option
   - Button to move incomplete prioritized tasks back to categorized
   - Or auto-prompt on Monday

**Acceptance Criteria:**
- Tasks can be dragged to priority list
- Priority order persists
- Time estimates calculate total

---

### Phase 5: Calendar Integration (Scheduling)

**Goal:** Drag prioritized tasks onto Google Calendar to create time blocks.

**Tasks:**

1. Calendar API service
   - Create event
   - Read events (for current view)
   - Update event
   - Delete event

2. Drag to calendar
   - Drag task from Prioritized section
   - Drop zone detection over Google Calendar
   - This is tricky — options:
     a. Overlay drop zones on calendar (complex)
     b. Simple modal: "Schedule for when?" with date/time picker (easier)
     c. Hybrid: drop to day column, then pick time

3. Event creation
   - Title from task title
   - Description from task notes
   - Duration from estimated minutes (default 30 if not set)
   - Color based on category
   - Add task ID to event description for linking

4. Two-way status update
   - When scheduled, update task status to 'scheduled'
   - Store event ID in task metadata
   - Optional: when event deleted, revert task to prioritized

5. Visual indicator
   - Scheduled tasks show calendar icon
   - Show scheduled time on task card

**Acceptance Criteria:**
- Task can be scheduled to calendar
- Event appears in Google Calendar
- Task shows as scheduled in sidebar

---

### Phase 6: Polish & Quality of Life

**Goal:** Make it feel good to use daily.

**Tasks:**

1. Keyboard shortcuts
   - Quick capture: popup to add task without opening sidebar
   - Navigate between funnel stages

2. Sidebar toggle
   - Button to show/hide sidebar
   - Remember state

3. Sync status indicators
   - Show when syncing
   - Error states with retry

4. Onboarding
   - First-run tutorial
   - Explain funnel method briefly

5. Settings panel
   - Category management
   - Default time block duration
   - Week start day
   - Theme (light/dark, match Calendar)

6. Quick actions on tasks
   - Edit title inline
   - Delete
   - Quick-schedule to "next available slot"

**Acceptance Criteria:**
- Extension feels polished
- No janky UI states
- Errors handled gracefully

---

## API Reference

### Google Tasks API

**Base URL:** `https://tasks.googleapis.com/tasks/v1`

**Key endpoints:**
- `GET /users/@me/lists` — List all task lists
- `POST /users/@me/lists` — Create task list
- `GET /lists/{tasklistId}/tasks` — Get tasks in list
- `POST /lists/{tasklistId}/tasks` — Create task
- `PATCH /lists/{tasklistId}/tasks/{taskId}` — Update task
- `DELETE /lists/{tasklistId}/tasks/{taskId}` — Delete task

**Scopes needed:** `https://www.googleapis.com/auth/tasks`

### Google Calendar API

**Base URL:** `https://www.googleapis.com/calendar/v3`

**Key endpoints:**
- `GET /calendars/primary/events` — List events
- `POST /calendars/primary/events` — Create event
- `PATCH /calendars/primary/events/{eventId}` — Update event
- `DELETE /calendars/primary/events/{eventId}` — Delete event

**Scopes needed:** `https://www.googleapis.com/auth/calendar.events`

---

## Manifest.json Template

```json
{
  "manifest_version": 3,
  "name": "Funnel Planner",
  "version": "0.1.0",
  "description": "Funnel method task management for Google Calendar",
  
  "permissions": [
    "identity",
    "storage",
    "activeTab"
  ],
  
  "host_permissions": [
    "https://calendar.google.com/*",
    "https://www.googleapis.com/*",
    "https://tasks.googleapis.com/*"
  ],
  
  "background": {
    "service_worker": "background/service-worker.js",
    "type": "module"
  },
  
  "content_scripts": [
    {
      "matches": ["https://calendar.google.com/*"],
      "js": ["content/content-script.js"],
      "css": ["styles/sidebar.css"]
    }
  ],
  
  "action": {
    "default_popup": "popup/popup.html",
    "default_icon": {
      "16": "assets/icons/icon16.png",
      "48": "assets/icons/icon48.png",
      "128": "assets/icons/icon128.png"
    }
  },
  
  "oauth2": {
    "client_id": "YOUR_CLIENT_ID.apps.googleusercontent.com",
    "scopes": [
      "https://www.googleapis.com/auth/tasks",
      "https://www.googleapis.com/auth/calendar.events",
      "https://www.googleapis.com/auth/userinfo.email"
    ]
  },
  
  "icons": {
    "16": "assets/icons/icon16.png",
    "48": "assets/icons/icon48.png",
    "128": "assets/icons/icon128.png"
  }
}
```

---

## Development Workflow

### Local Development

1. Build Angular app in watch mode
2. Load unpacked extension from `dist/` folder
3. Reload extension after changes

### Testing

- Unit tests for services (Jest or Jasmine)
- Manual testing on calendar.google.com
- Test with real Google account (use test account during dev)

### Debugging

- `chrome://extensions/` → Inspect service worker
- Right-click sidebar → Inspect for content script
- Console logs appear in respective contexts

---

## Future Enhancements (Out of Scope for V1)

- Desktop visual timer (Electron app reading from Calendar)
- Weekly review summary
- Analytics: time blocked vs. estimated
- Recurring task templates
- Integration with Android Focus Mode (would need companion app)
- Mobile PWA with full funnel UI

---

## Getting Started with Claude Code

Suggested prompts to work through phases:

**Phase 1:**
"Set up a Chrome Manifest V3 extension scaffold with TypeScript. Include a background service worker and content script that injects into calendar.google.com. Set up the build pipeline for Angular standalone components."

**Phase 2:**
"Create a Google Tasks service that authenticates via chrome.identity and fetches tasks from a specific task list. Handle creating the Warehouse list if it doesn't exist."

**Phase 3:**
"Build an Angular component with drag-and-drop using CDK that allows moving task cards between a Warehouse column and multiple Category columns. Store category assignments in chrome.storage.sync."

...and so on through each phase.
