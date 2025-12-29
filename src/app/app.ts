import { Component, OnInit, inject } from '@angular/core';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-root',
  imports: [],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App implements OnInit {
  protected readonly auth = inject(AuthService);

  ngOnInit(): void {
    this.auth.initialize();
  }

  async onLogin(): Promise<void> {
    try {
      await this.auth.login();
    } catch {
      // Error is handled by auth service
    }
  }

  async onLogout(): Promise<void> {
    await this.auth.logout();
  }
}
