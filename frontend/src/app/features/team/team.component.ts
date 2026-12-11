import { Component, Directive, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../shared/presentation';
import { WorkspacePage } from '../workspace/workspace-page';
import { roleName } from '../workspace/labels';
import { submitted } from '../workspace/workspace-api';
import { teamApi, type TeamDirectory } from './team-api';

@Directive()
abstract class TeamPage extends WorkspacePage implements OnInit {
  readonly directory = signal<TeamDirectory | null>(null);
  readonly busy = signal(false);
  readonly roleName = roleName;

  async ngOnInit() {
    try { this.directory.set(await teamApi.directory()); }
    catch (e) { this.session.failure(e); }
  }
}

@Component({ templateUrl: './team-list.html', imports: [RouterLink, IconComponent] })
export class TeamListPage extends TeamPage {
  readonly editing = signal('');

  async link(event: SubmitEvent, account: string) {
    const form = submitted(event);
    if (this.busy()) return;
    this.busy.set(true);
    this.session.clearFeedback();
    try {
      await teamApi.link(account, String(form.get('driver')));
      this.directory.set(await teamApi.directory());
      this.editing.set('');
      this.session.notify('Driver linked.', 'تم ربط السائق.');
    } catch (e) { this.session.failure(e); }
    finally { this.busy.set(false); }
  }
}

@Component({ templateUrl: './team-new.html', imports: [RouterLink] })
export class NewTeamMemberPage extends TeamPage {
  readonly selectedRole = signal('');

  async create(event: SubmitEvent) {
    const form = submitted(event);
    if (this.busy()) return;
    this.busy.set(true);
    this.session.clearFeedback();
    try {
      await teamApi.create(String(form.get('username')), String(form.get('password')), String(form.get('role')),
        String(form.get('driver') ?? '') || null);
      await this.session.router.navigateByUrl('/workspace/team');
      this.session.notify('Team account created.', 'تم إنشاء حساب الموظف.');
    } catch (e) { this.session.failure(e); }
    finally { this.busy.set(false); }
  }
}
