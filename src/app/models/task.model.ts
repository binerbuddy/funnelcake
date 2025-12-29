/**
 * Funnel metadata stored in the task notes field as a JSON block
 */
export interface FunnelMeta {
  category?: string;
  priority?: number; // 1-3
  estimatedMinutes?: number;
  status: 'warehouse' | 'categorized' | 'prioritized' | 'scheduled';
  eventId?: string; // Google Calendar event ID when scheduled
  sortOrder?: number; // For ordering in priority list
}

/**
 * Extended task interface combining Google Tasks API data with funnel metadata
 */
export interface FunnelTask {
  // From Google Tasks API
  id: string;
  title: string;
  notes?: string;
  due?: string;
  status: 'needsAction' | 'completed';
  updated?: string;
  position?: string;

  // Parsed from notes field
  funnelMeta?: FunnelMeta;

  // Human-readable notes (without the JSON metadata block)
  cleanNotes?: string;
}

/**
 * Raw Google Tasks API response for a single task
 */
export interface GoogleTask {
  kind: 'tasks#task';
  id: string;
  etag: string;
  title: string;
  updated: string;
  selfLink: string;
  parent?: string;
  position: string;
  notes?: string;
  status: 'needsAction' | 'completed';
  due?: string;
  completed?: string;
  deleted?: boolean;
  hidden?: boolean;
  links?: Array<{ type: string; description: string; link: string }>;
}

/**
 * Google Tasks API response for listing tasks
 */
export interface GoogleTasksListResponse {
  kind: 'tasks#tasks';
  etag: string;
  nextPageToken?: string;
  items?: GoogleTask[];
}

/**
 * Google Tasks API response for a task list
 */
export interface GoogleTaskList {
  kind: 'tasks#taskList';
  id: string;
  etag: string;
  title: string;
  updated: string;
  selfLink: string;
}

/**
 * Google Tasks API response for listing task lists
 */
export interface GoogleTaskListsResponse {
  kind: 'tasks#taskLists';
  etag: string;
  nextPageToken?: string;
  items?: GoogleTaskList[];
}

/**
 * Category for organizing tasks
 */
export interface Category {
  id: string;
  name: string;
  color: string;
  icon?: string;
}

/**
 * Marker used to identify funnel metadata in task notes
 */
export const FUNNEL_META_MARKER = '---FUNNELCAKE---';

/**
 * Parse funnel metadata from task notes
 */
export function parseFunnelMeta(notes: string | undefined): { meta?: FunnelMeta; cleanNotes: string } {
  if (!notes) {
    return { meta: undefined, cleanNotes: '' };
  }

  const markerIndex = notes.indexOf(FUNNEL_META_MARKER);
  if (markerIndex === -1) {
    return { meta: undefined, cleanNotes: notes };
  }

  const cleanNotes = notes.substring(0, markerIndex).trim();
  const metaSection = notes.substring(markerIndex + FUNNEL_META_MARKER.length).trim();

  try {
    const meta = JSON.parse(metaSection) as FunnelMeta;
    return { meta, cleanNotes };
  } catch {
    return { meta: undefined, cleanNotes: notes };
  }
}

/**
 * Serialize funnel metadata back to task notes
 */
export function serializeFunnelMeta(cleanNotes: string, meta: FunnelMeta): string {
  const metaJson = JSON.stringify(meta);
  if (cleanNotes) {
    return `${cleanNotes}\n\n${FUNNEL_META_MARKER}\n${metaJson}`;
  }
  return `${FUNNEL_META_MARKER}\n${metaJson}`;
}

/**
 * Convert a Google Task to a FunnelTask
 */
export function toFunnelTask(googleTask: GoogleTask): FunnelTask {
  const { meta, cleanNotes } = parseFunnelMeta(googleTask.notes);

  return {
    id: googleTask.id,
    title: googleTask.title,
    notes: googleTask.notes,
    due: googleTask.due,
    status: googleTask.status,
    updated: googleTask.updated,
    position: googleTask.position,
    funnelMeta: meta,
    cleanNotes,
  };
}
