import { Injectable, inject, signal, computed } from '@angular/core';
import { AuthService } from './auth.service';
import {
  FunnelTask,
  GoogleTask,
  GoogleTaskList,
  GoogleTaskListsResponse,
  GoogleTasksListResponse,
  toFunnelTask,
  serializeFunnelMeta,
  FunnelMeta,
} from '../models/task.model';

const TASKS_API_BASE = 'https://tasks.googleapis.com/tasks/v1';
const WAREHOUSE_LIST_NAME = 'Funnel Warehouse';
const STORAGE_KEY_WAREHOUSE_ID = 'funnelcake_warehouse_list_id';

@Injectable({
  providedIn: 'root',
})
export class TasksService {
  private readonly auth = inject(AuthService);

  private readonly tasks = signal<FunnelTask[]>([]);
  private readonly warehouseListId = signal<string | null>(null);
  private readonly loading = signal(false);
  private readonly error = signal<string | null>(null);

  readonly allTasks = computed(() => this.tasks());
  readonly unclaimedTasks = computed(() =>
    this.tasks().filter(t => !t.funnelMeta)
  );
  readonly warehouseTasks = computed(() =>
    this.tasks().filter(t => t.funnelMeta?.status === 'warehouse')
  );
  readonly isLoading = computed(() => this.loading());
  readonly tasksError = computed(() => this.error());

  /**
   * Initialize the tasks service - ensure warehouse list exists and load tasks
   */
  async initialize(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);

    try {
      await this.ensureWarehouseList();
      await this.refreshTasks();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to initialize tasks';
      this.error.set(message);
      console.error('Tasks initialization error:', err);
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * Ensure the Warehouse task list exists, creating it if necessary
   */
  private async ensureWarehouseList(): Promise<void> {
    // Try to get cached list ID from storage
    const cachedId = await this.getStoredWarehouseId();
    if (cachedId) {
      // Verify the list still exists
      try {
        const list = await this.auth.apiRequest<GoogleTaskList>(
          `${TASKS_API_BASE}/users/@me/lists/${cachedId}`
        );
        if (list?.id) {
          this.warehouseListId.set(cachedId);
          return;
        }
      } catch {
        // List no longer exists, clear cached ID
        await this.clearStoredWarehouseId();
      }
    }

    // Search for existing Warehouse list
    const listsResponse = await this.auth.apiRequest<GoogleTaskListsResponse>(
      `${TASKS_API_BASE}/users/@me/lists`
    );

    const existingList = listsResponse.items?.find(
      list => list.title === WAREHOUSE_LIST_NAME
    );

    if (existingList) {
      this.warehouseListId.set(existingList.id);
      await this.storeWarehouseId(existingList.id);
      return;
    }

    // Create new Warehouse list
    const newList = await this.auth.apiRequest<GoogleTaskList>(
      `${TASKS_API_BASE}/users/@me/lists`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: WAREHOUSE_LIST_NAME }),
      }
    );

    this.warehouseListId.set(newList.id);
    await this.storeWarehouseId(newList.id);
  }

  /**
   * Refresh tasks from the Warehouse list
   */
  async refreshTasks(): Promise<void> {
    const listId = this.warehouseListId();
    if (!listId) {
      throw new Error('Warehouse list not initialized');
    }

    this.loading.set(true);
    this.error.set(null);

    try {
      const allTasks: FunnelTask[] = [];
      let pageToken: string | undefined;

      do {
        const url = new URL(`${TASKS_API_BASE}/lists/${listId}/tasks`);
        url.searchParams.set('maxResults', '100');
        url.searchParams.set('showCompleted', 'false');
        url.searchParams.set('showHidden', 'false');
        if (pageToken) {
          url.searchParams.set('pageToken', pageToken);
        }

        const response = await this.auth.apiRequest<GoogleTasksListResponse>(url.toString());

        if (response.items) {
          allTasks.push(...response.items.map(toFunnelTask));
        }

        pageToken = response.nextPageToken;
      } while (pageToken);

      this.tasks.set(allTasks);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch tasks';
      this.error.set(message);
      throw err;
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * Create a new task in the Warehouse
   */
  async createTask(title: string, notes?: string): Promise<FunnelTask> {
    const listId = this.warehouseListId();
    if (!listId) {
      throw new Error('Warehouse list not initialized');
    }

    const meta: FunnelMeta = { status: 'warehouse' };
    const taskNotes = notes
      ? serializeFunnelMeta(notes, meta)
      : serializeFunnelMeta('', meta);

    const newTask = await this.auth.apiRequest<GoogleTask>(
      `${TASKS_API_BASE}/lists/${listId}/tasks`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          notes: taskNotes,
        }),
      }
    );

    const funnelTask = toFunnelTask(newTask);

    // Add to local state
    this.tasks.update(tasks => [funnelTask, ...tasks]);

    return funnelTask;
  }

  /**
   * Update a task's metadata
   */
  async updateTask(taskId: string, updates: Partial<FunnelTask>): Promise<FunnelTask> {
    const listId = this.warehouseListId();
    if (!listId) {
      throw new Error('Warehouse list not initialized');
    }

    const existingTask = this.tasks().find(t => t.id === taskId);
    if (!existingTask) {
      throw new Error('Task not found');
    }

    // Merge metadata if updating funnelMeta
    const newMeta: FunnelMeta = {
      ...existingTask.funnelMeta,
      ...updates.funnelMeta,
      status: updates.funnelMeta?.status ?? existingTask.funnelMeta?.status ?? 'warehouse',
    };

    const cleanNotes = updates.cleanNotes ?? existingTask.cleanNotes ?? '';
    const notes = serializeFunnelMeta(cleanNotes, newMeta);

    const patchData: Record<string, unknown> = { notes };
    if (updates.title !== undefined) {
      patchData['title'] = updates.title;
    }
    if (updates.due !== undefined) {
      patchData['due'] = updates.due;
    }

    const updatedTask = await this.auth.apiRequest<GoogleTask>(
      `${TASKS_API_BASE}/lists/${listId}/tasks/${taskId}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patchData),
      }
    );

    const funnelTask = toFunnelTask(updatedTask);

    // Update local state
    this.tasks.update(tasks =>
      tasks.map(t => (t.id === taskId ? funnelTask : t))
    );

    return funnelTask;
  }

  /**
   * Delete a task
   */
  async deleteTask(taskId: string): Promise<void> {
    const listId = this.warehouseListId();
    if (!listId) {
      throw new Error('Warehouse list not initialized');
    }

    await this.auth.apiRequest(
      `${TASKS_API_BASE}/lists/${listId}/tasks/${taskId}`,
      { method: 'DELETE' }
    );

    // Remove from local state
    this.tasks.update(tasks => tasks.filter(t => t.id !== taskId));
  }

  /**
   * Mark a task as complete
   */
  async completeTask(taskId: string): Promise<void> {
    const listId = this.warehouseListId();
    if (!listId) {
      throw new Error('Warehouse list not initialized');
    }

    await this.auth.apiRequest<GoogleTask>(
      `${TASKS_API_BASE}/lists/${listId}/tasks/${taskId}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'completed' }),
      }
    );

    // Remove from local state (completed tasks are hidden)
    this.tasks.update(tasks => tasks.filter(t => t.id !== taskId));
  }

  /**
   * Claim an unclaimed task by adding Funnelcake metadata
   */
  async claimTask(taskId: string): Promise<FunnelTask> {
    const listId = this.warehouseListId();
    if (!listId) {
      throw new Error('Warehouse list not initialized');
    }

    const existingTask = this.tasks().find(t => t.id === taskId);
    if (!existingTask) {
      throw new Error('Task not found');
    }

    const meta: FunnelMeta = { status: 'warehouse' };
    const notes = serializeFunnelMeta(existingTask.cleanNotes ?? '', meta);

    const updatedTask = await this.auth.apiRequest<GoogleTask>(
      `${TASKS_API_BASE}/lists/${listId}/tasks/${taskId}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes }),
      }
    );

    const funnelTask = toFunnelTask(updatedTask);

    // Update local state
    this.tasks.update(tasks =>
      tasks.map(t => (t.id === taskId ? funnelTask : t))
    );

    return funnelTask;
  }

  /**
   * Claim all unclaimed tasks
   */
  async claimAllTasks(): Promise<void> {
    const unclaimed = this.unclaimedTasks();
    for (const task of unclaimed) {
      await this.claimTask(task.id);
    }
  }

  private async getStoredWarehouseId(): Promise<string | null> {
    return new Promise((resolve) => {
      if (typeof chrome !== 'undefined' && chrome.storage) {
        chrome.storage.local.get(STORAGE_KEY_WAREHOUSE_ID, (result: Record<string, string>) => {
          resolve(result[STORAGE_KEY_WAREHOUSE_ID] || null);
        });
      } else {
        // Fallback for development
        resolve(localStorage.getItem(STORAGE_KEY_WAREHOUSE_ID));
      }
    });
  }

  private async storeWarehouseId(id: string): Promise<void> {
    return new Promise((resolve) => {
      if (typeof chrome !== 'undefined' && chrome.storage) {
        chrome.storage.local.set({ [STORAGE_KEY_WAREHOUSE_ID]: id }, () => resolve());
      } else {
        localStorage.setItem(STORAGE_KEY_WAREHOUSE_ID, id);
        resolve();
      }
    });
  }

  private async clearStoredWarehouseId(): Promise<void> {
    return new Promise((resolve) => {
      if (typeof chrome !== 'undefined' && chrome.storage) {
        chrome.storage.local.remove(STORAGE_KEY_WAREHOUSE_ID, () => resolve());
      } else {
        localStorage.removeItem(STORAGE_KEY_WAREHOUSE_ID);
        resolve();
      }
    });
  }
}
