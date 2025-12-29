import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TasksService } from '../../services/tasks.service';
import { TaskCardComponent } from '../task-card/task-card.component';

@Component({
  selector: 'app-warehouse',
  standalone: true,
  imports: [CommonModule, FormsModule, TaskCardComponent],
  template: `
    <div class="warehouse">
      <div class="warehouse-header">
        <h2>Warehouse</h2>
        <button
          class="refresh-btn"
          (click)="onRefresh()"
          [disabled]="tasks.isLoading()"
          title="Refresh tasks"
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            [class.spinning]="tasks.isLoading()"
          >
            <path
              d="M4 12a8 8 0 018-8V1l5 4-5 4V6a6 6 0 100 12 6 6 0 005.7-4h2.1a8 8 0 01-15.8 0z"
              fill="currentColor"
            />
          </svg>
        </button>
      </div>

      <!-- Quick Add -->
      <form class="quick-add" (ngSubmit)="onAddTask()">
        <input
          type="text"
          [(ngModel)]="newTaskTitle"
          name="title"
          placeholder="Add a task..."
          [disabled]="isAdding"
        />
        <button type="submit" [disabled]="!newTaskTitle.trim() || isAdding">
          <svg viewBox="0 0 24 24" width="20" height="20">
            <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>
        </button>
      </form>

      <!-- Error State -->
      @if (tasks.tasksError()) {
        <div class="error-state">
          <p>{{ tasks.tasksError() }}</p>
          <button (click)="onRefresh()">Try Again</button>
        </div>
      }

      <!-- Loading State -->
      @if (tasks.isLoading() && tasks.warehouseTasks().length === 0) {
        <div class="loading-state">
          <div class="spinner"></div>
          <p>Loading tasks...</p>
        </div>
      }

      <!-- Unclaimed Tasks Section -->
      @if (tasks.unclaimedTasks().length > 0) {
        <div class="unclaimed-section">
          <div class="unclaimed-header">
            <span class="unclaimed-badge">{{ tasks.unclaimedTasks().length }} new</span>
            <span class="unclaimed-label">Tasks added outside Funnelcake</span>
            <button
              class="claim-all-btn"
              (click)="onClaimAll()"
              [disabled]="isClaiming"
            >
              Claim All
            </button>
          </div>
          <div class="unclaimed-list">
            @for (task of tasks.unclaimedTasks(); track task.id) {
              <div class="unclaimed-task">
                <div class="unclaimed-task-info">
                  <span class="unclaimed-task-title">{{ task.title }}</span>
                  @if (task.cleanNotes) {
                    <span class="unclaimed-task-notes">{{ task.cleanNotes }}</span>
                  }
                </div>
                <button
                  class="claim-btn"
                  (click)="onClaimTask(task.id)"
                  [disabled]="isClaiming"
                  title="Import to warehouse"
                >
                  <svg viewBox="0 0 24 24" width="16" height="16">
                    <path d="M12 4v12M12 16l-4-4M12 16l4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
                    <path d="M4 20h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                  </svg>
                </button>
              </div>
            }
          </div>
        </div>
      }

      <!-- Empty State -->
      @if (!tasks.isLoading() && !tasks.tasksError() && tasks.warehouseTasks().length === 0 && tasks.unclaimedTasks().length === 0) {
        <div class="empty-state">
          <svg viewBox="0 0 48 48" width="48" height="48">
            <rect x="8" y="6" width="32" height="36" rx="2" fill="none" stroke="#dadce0" stroke-width="2"/>
            <path d="M16 18h16M16 26h12M16 34h8" stroke="#dadce0" stroke-width="2" stroke-linecap="round"/>
          </svg>
          <p>No tasks in warehouse</p>
          <span>Add tasks above or from the Google Tasks app</span>
        </div>
      }

      <!-- Task List -->
      @if (tasks.warehouseTasks().length > 0) {
        <div class="task-list">
          @for (task of tasks.warehouseTasks(); track task.id) {
            <app-task-card
              [task]="task"
              (complete)="onCompleteTask(task.id)"
              (delete)="onDeleteTask(task.id)"
            />
          }
        </div>
      }

      <!-- Task Count -->
      @if (tasks.warehouseTasks().length > 0 || tasks.unclaimedTasks().length > 0) {
        <div class="task-count">
          {{ tasks.warehouseTasks().length + tasks.unclaimedTasks().length }} {{ (tasks.warehouseTasks().length + tasks.unclaimedTasks().length) === 1 ? 'task' : 'tasks' }}
        </div>
      }
    </div>
  `,
  styles: [`
    .warehouse {
      display: flex;
      flex-direction: column;
      height: 100%;
    }

    .warehouse-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;

      h2 {
        font-size: 16px;
        font-weight: 500;
        color: #202124;
        margin: 0;
      }
    }

    .refresh-btn {
      background: none;
      border: none;
      padding: 4px;
      cursor: pointer;
      color: #5f6368;
      border-radius: 50%;
      transition: background-color 0.2s;

      &:hover:not(:disabled) {
        background-color: #f1f3f4;
      }

      &:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .spinning {
        animation: spin 1s linear infinite;
      }
    }

    @keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    .quick-add {
      display: flex;
      gap: 8px;
      margin-bottom: 16px;

      input {
        flex: 1;
        padding: 8px 12px;
        border: 1px solid #dadce0;
        border-radius: 4px;
        font-size: 14px;
        outline: none;
        transition: border-color 0.2s;

        &:focus {
          border-color: #4285f4;
        }

        &:disabled {
          background: #f8f9fa;
        }
      }

      button {
        background: #4285f4;
        color: white;
        border: none;
        border-radius: 4px;
        padding: 8px;
        cursor: pointer;
        transition: background-color 0.2s;

        &:hover:not(:disabled) {
          background: #3367d6;
        }

        &:disabled {
          background: #dadce0;
          cursor: not-allowed;
        }
      }
    }

    .error-state {
      text-align: center;
      padding: 24px;
      color: #ea4335;

      p {
        margin: 0 0 12px;
        font-size: 14px;
      }

      button {
        background: none;
        border: 1px solid #ea4335;
        color: #ea4335;
        padding: 8px 16px;
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;

        &:hover {
          background: #fce8e6;
        }
      }
    }

    .loading-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 48px 24px;
      color: #5f6368;

      .spinner {
        width: 32px;
        height: 32px;
        border: 3px solid #e0e0e0;
        border-top-color: #4285f4;
        border-radius: 50%;
        animation: spin 1s linear infinite;
      }

      p {
        margin: 16px 0 0;
        font-size: 14px;
      }
    }

    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 48px 24px;
      text-align: center;
      color: #5f6368;

      p {
        margin: 16px 0 4px;
        font-size: 14px;
        font-weight: 500;
        color: #202124;
      }

      span {
        font-size: 12px;
      }
    }

    .task-list {
      flex: 1;
      overflow-y: auto;
      margin: 0 -12px;
      padding: 0 12px;
    }

    .task-count {
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px solid #e0e0e0;
      font-size: 12px;
      color: #5f6368;
      text-align: center;
    }

    .unclaimed-section {
      background: #fff8e1;
      border: 1px solid #ffe082;
      border-radius: 8px;
      padding: 12px;
      margin-bottom: 16px;
    }

    .unclaimed-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 12px;
      flex-wrap: wrap;
    }

    .unclaimed-badge {
      background: #f9a825;
      color: white;
      font-size: 11px;
      font-weight: 500;
      padding: 2px 8px;
      border-radius: 10px;
    }

    .unclaimed-label {
      flex: 1;
      font-size: 12px;
      color: #5f6368;
    }

    .claim-all-btn {
      background: #f9a825;
      color: white;
      border: none;
      padding: 6px 12px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      transition: background-color 0.2s;

      &:hover:not(:disabled) {
        background: #f57f17;
      }

      &:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }
    }

    .unclaimed-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .unclaimed-task {
      display: flex;
      align-items: center;
      gap: 8px;
      background: white;
      border-radius: 4px;
      padding: 8px 10px;
    }

    .unclaimed-task-info {
      flex: 1;
      min-width: 0;
    }

    .unclaimed-task-title {
      display: block;
      font-size: 13px;
      color: #202124;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .unclaimed-task-notes {
      display: block;
      font-size: 11px;
      color: #5f6368;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-top: 2px;
    }

    .claim-btn {
      flex-shrink: 0;
      background: none;
      border: 1px solid #dadce0;
      border-radius: 4px;
      padding: 4px 8px;
      cursor: pointer;
      color: #5f6368;
      transition: all 0.2s;

      &:hover:not(:disabled) {
        background: #e8f0fe;
        border-color: #4285f4;
        color: #4285f4;
      }

      &:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
    }
  `]
})
export class WarehouseComponent implements OnInit {
  protected readonly tasks = inject(TasksService);

  newTaskTitle = '';
  isAdding = false;
  isClaiming = false;

  ngOnInit(): void {
    this.tasks.initialize();
  }

  async onRefresh(): Promise<void> {
    try {
      await this.tasks.refreshTasks();
    } catch (err) {
      console.error('Failed to refresh tasks:', err);
    }
  }

  async onAddTask(): Promise<void> {
    const title = this.newTaskTitle.trim();
    if (!title) return;

    this.isAdding = true;
    try {
      await this.tasks.createTask(title);
      this.newTaskTitle = '';
    } catch (err) {
      console.error('Failed to add task:', err);
    } finally {
      this.isAdding = false;
    }
  }

  async onCompleteTask(taskId: string): Promise<void> {
    try {
      await this.tasks.completeTask(taskId);
    } catch (err) {
      console.error('Failed to complete task:', err);
    }
  }

  async onDeleteTask(taskId: string): Promise<void> {
    try {
      await this.tasks.deleteTask(taskId);
    } catch (err) {
      console.error('Failed to delete task:', err);
    }
  }

  async onClaimTask(taskId: string): Promise<void> {
    this.isClaiming = true;
    try {
      await this.tasks.claimTask(taskId);
    } catch (err) {
      console.error('Failed to claim task:', err);
    } finally {
      this.isClaiming = false;
    }
  }

  async onClaimAll(): Promise<void> {
    this.isClaiming = true;
    try {
      await this.tasks.claimAllTasks();
    } catch (err) {
      console.error('Failed to claim all tasks:', err);
    } finally {
      this.isClaiming = false;
    }
  }
}
