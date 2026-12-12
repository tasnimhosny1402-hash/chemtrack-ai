import { Component, signal } from '@angular/core';
import { applyLanguage, readLanguage } from '../../shared/language-preference';
import { HomeComponent } from './home.component';

@Component({
  selector: 'chemtrack-root',
  imports: [HomeComponent],
  template: '<ct-home [language]="language()" (toggleLanguage)="toggle()" />',
})
export class LandingPage {
  readonly language = signal(readLanguage());

  constructor() {
    applyLanguage(this.language());
  }

  toggle() {
    this.language.update(value => value === 'ar' ? 'en' : 'ar');
    applyLanguage(this.language());
  }
}
