import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminPage } from './admin-page';

@Component({ templateUrl: './organizations.component.html', imports: [RouterLink] })
export class OrganizationsPage extends AdminPage {}
