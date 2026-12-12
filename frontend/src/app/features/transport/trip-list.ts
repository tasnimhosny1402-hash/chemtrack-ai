import { Component, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RefreshButton } from '../../shared/refresh-button';
import { TransportPage } from './transport-page';
import { transportApi, type Trip } from './transport-api';

@Component({ templateUrl: './trip-list.html', imports: [RefreshButton, RouterLink], styleUrls: ['./trip-status.css', './trip-list.css'] })
export class TransportListPage extends TransportPage implements OnInit {
  readonly rows = signal<Trip[]>([]);
  readonly loaded = signal(false);
  ngOnInit() { void this.refresh(); }
  async refresh() {
    this.busy.set(true);
    this.loaded.set(false);
    this.session.clearFeedback();
    try { this.rows.set(await transportApi.list(this.view)); this.loaded.set(true); }
    catch (error) { this.session.failure(error); }
    finally { this.busy.set(false); }
  }
}
