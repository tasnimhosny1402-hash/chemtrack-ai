import { Component, Directive, computed, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../shared/presentation';
import { WorkspacePage } from '../workspace/workspace-page';
import { roleName } from '../workspace/labels';
import { submitted } from '../workspace/workspace-api';
import { teamApi, type TeamAccount, type TeamDirectory } from './team-api';

@Directive()
abstract class TeamPage extends WorkspacePage implements OnInit {
  readonly directory = signal<TeamDirectory | null>(null);
  readonly busy = signal(false);
  readonly roleName = roleName;
  readonly carrier = computed(() => this.session.user()?.roles.includes('transport') ?? false);
  readonly title = computed(() => this.carrier() ? this.t('Drivers', 'السائقون') : this.t('My team', 'فريقي'));
  readonly addTitle = computed(() => this.carrier() ? this.t('Add driver', 'إضافة سائق') : this.t('Add team member', 'إضافة موظف'));

  async ngOnInit() {
    try { this.directory.set(await teamApi.directory()); }
    catch (e) { this.session.failure(e); }
  }
}

@Component({ templateUrl: './team-list.html', imports: [RouterLink, IconComponent] })
export class TeamListPage extends TeamPage {
  readonly editing = signal('');

  async toggleStatus(account: TeamAccount) {
    if (this.busy()) return;
    this.busy.set(true);
    this.session.clearFeedback();
    try {
      await teamApi.setActive(account.id, !account.active);
      this.editing.set('');
      this.directory.set(await teamApi.directory());
      if (account.active) this.session.notify('Driver account disabled.', 'تم تعطيل حساب السائق.');
      else this.session.notify('Driver account activated.', 'تم تفعيل حساب السائق.');
    } catch (e) { this.session.failure(e); }
    finally { this.busy.set(false); }
  }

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
  async create(event: SubmitEvent) {
    const form = submitted(event);
    if (this.busy()) return;
    this.busy.set(true);
    this.session.clearFeedback();
    try {
      await teamApi.create(String(form.get('username')), String(form.get('password')), this.carrier() ? 'driver' : String(form.get('role')),
        String(form.get('driver') ?? '') || null);
      await this.session.router.navigateByUrl('/workspace/team');
      if (this.carrier()) this.session.notify('Driver account created.', 'تم إنشاء حساب السائق.');
      else this.session.notify('Team account created.', 'تم إنشاء حساب الموظف.');
    } catch (e) { this.session.failure(e); }
    finally { this.busy.set(false); }
  }
}
