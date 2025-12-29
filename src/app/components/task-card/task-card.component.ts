import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FunnelTask } from '../../models/task.model';

@Component({
  selector: 'app-task-card',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="task-card" [class.has-notes]="task.cleanNotes">
      <div class="task-header">
        <button
          class="complete-btn"
          (click)="onComplete()"
          title="Mark as complete"
          aria-label="Mark task as complete"
        >
          <svg viewBox="0 0 24 24" width="18" height="18">
            <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/>
          </svg>
        </button>
        <span class="task-title">{{ task.title }}</span>
        <button
          class="delete-btn"
          (click)="onDelete()"
          title="Delete task"
          aria-label="Delete task"
        >
          <svg viewBox="0 0 24 24" width="16" height="16">
            <path d="M6 6l12 12M6 18L18 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>
        </button>
      </div>
      @if (task.cleanNotes) {
        <p class="task-notes">{{ task.cleanNotes }}</p>
      }
      @if (task.due) {
        <div class="task-due">
          <svg viewBox="0 0 24 24" width="14" height="14">
            <rect x="3" y="4" width="18" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="2"/>
            <path d="M16 2v4M8 2v4M3 10h18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>
          <span>{{ formatDue(task.due) }}</span>
        </div>
      }
    </div>
  `,
  styles: [`
    .task-card {
      background: white;
      border: 1px solid #e0e0e0;
      border-radius: 8px;
      padding: 12px;
      margin-bottom: 8px;
      transition: box-shadow 0.2s, border-color 0.2s;

      &:hover {
        border-color: #4285f4;
        box-shadow: 0 1px 3px rgba(0,0,0,0.1);
      }
    }

    .task-header {
      display: flex;
      align-items: flex-start;
      gap: 8px;
    }

    .complete-btn {
      flex-shrink: 0;
      background: none;
      border: none;
      padding: 0;
      cursor: pointer;
      color: #5f6368;
      transition: color 0.2s;

      &:hover {
        color: #34a853;
      }
    }

    .task-title {
      flex: 1;
      font-size: 14px;
      color: #202124;
      word-break: break-word;
    }

    .delete-btn {
      flex-shrink: 0;
      background: none;
      border: none;
      padding: 2px;
      cursor: pointer;
      color: #5f6368;
      opacity: 0;
      transition: opacity 0.2s, color 0.2s;

      .task-card:hover & {
        opacity: 1;
      }

      &:hover {
        color: #ea4335;
      }
    }

    .task-notes {
      margin: 8px 0 0 26px;
      font-size: 12px;
      color: #5f6368;
      overflow: hidden;
      text-overflow: ellipsis;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
    }

    .task-due {
      display: flex;
      align-items: center;
      gap: 4px;
      margin: 8px 0 0 26px;
      font-size: 12px;
      color: #5f6368;

      svg {
        flex-shrink: 0;
      }
    }
  `]
})
export class TaskCardComponent {
  @Input({ required: true }) task!: FunnelTask;
  @Output() complete = new EventEmitter<void>();
  @Output() delete = new EventEmitter<void>();

  onComplete(): void {
    this.complete.emit();
  }

  onDelete(): void {
    this.delete.emit();
  }

  formatDue(due: string): string {
    const date = new Date(due);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    }
    if (date.toDateString() === tomorrow.toDateString()) {
      return 'Tomorrow';
    }

    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  }
}
