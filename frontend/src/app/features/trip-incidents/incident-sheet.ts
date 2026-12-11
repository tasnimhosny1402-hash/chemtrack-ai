import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { WorkspacePage } from '../workspace/workspace-page';
import { incidentApi, type SafetySheet } from './incident-api';

@Component({
  imports: [RouterLink],
  templateUrl: './incident-sheet.html',
  styleUrl: './review.css',
})
export class IncidentSheetPage extends WorkspacePage implements OnInit {
  private readonly params = inject(ActivatedRoute).snapshot.paramMap;
  readonly id = this.params.get('id')!;
  readonly sheet = signal<SafetySheet | null>(null);

  async ngOnInit() {
    try { this.sheet.set(await incidentApi.sheet(this.id, this.params.get('sheet')!)); }
    catch (error) { this.session.failure(error); }
  }
}
