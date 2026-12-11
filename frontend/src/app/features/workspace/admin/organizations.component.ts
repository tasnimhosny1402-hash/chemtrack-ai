import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../shared/presentation';
import { AdminPage } from './admin-page';

@Component({ templateUrl: './organizations.component.html', imports: [RouterLink, IconComponent] })
export class OrganizationsPage extends AdminPage {}
