import {
  createArabicRenderer,
  createDevicePanel,
  demoRoles,
  demoStartView,
  createEnglishRenderer,
  type DevicePanel,
  type DemoFrame,
  type Language,
  type LanguageSession,
  type PrototypeRenderer,
} from '@chemtrack/demo';

function readLanguage(): Language {
  try {
    return localStorage.getItem('ct_lang') === 'ar' ? 'ar' : 'en';
  } catch {
    return 'en';
  }
}

export class DemoSession {
  private readonly lifetime = new AbortController();
  private readonly language: LanguageSession = {
    current: readLanguage(),
    present: (frame) => {
      this.frame = frame;
      this.present(frame, this.language.current);
    },
    toggle: () => {
      queueMicrotask(() => {
        if (!this.lifetime.signal.aborted) this.switchLanguage();
      });
    },
  };
  private frame?: DemoFrame;
  private readonly device: DevicePanel;
  private readonly renderers: Record<Language, PrototypeRenderer>;

  constructor(
    private readonly app: HTMLElement,
    private readonly toasts: HTMLElement,
    private readonly present: (frame: DemoFrame, language: Language) => void,
  ) {
    const signal = this.lifetime.signal;
    this.device = createDevicePanel(signal, (page) => {
      if (this.frame?.page.kind === 'device') this.language.present({ ...this.frame, page });
    });
    this.renderers = {
      ar: createArabicRenderer(this.device, this.language, signal),
      en: createEnglishRenderer(this.device, this.language, signal),
    };
    window.addEventListener('hashchange', () => {
      if (location.hash === '#demo') location.replace('/workspace/tour');
      else this.active.onHashchange();
    }, { signal });
    this.setLanguage(this.language.current);
    const requestedRole = new URLSearchParams(location.search).get('demoRole');
    const role = demoRoles.find((option) => option.key === requestedRole);
    if (role) {
      const view = demoStartView(role.key);
      const url = new URL(location.href);
      url.searchParams.delete('demoRole');
      url.hash = view;
      history.replaceState(history.state, '', url);
      this.active.boot({ role: role.key, view, demo: null, demoMin: false });
    } else {
      if (!location.hash) history.replaceState(history.state, '', location.pathname + location.search + '#home');
      if (location.hash === '#demo') location.replace('/workspace/tour');
      else this.active.boot();
    }
  }

  private get active(): PrototypeRenderer {
    return this.renderers[this.language.current];
  }

  click(event: MouseEvent): void {
    if (event.target instanceof Element && event.target.closest('[data-a="demo-start"]')) {
      location.assign('/workspace/tour');
      return;
    }
    this.device.onClick(event);
    this.active.onClick(event);
  }
  input(event: Event): void {
    this.device.onInput(event);
    this.active.onInput(event);
  }
  change(event: Event): void {
    this.device.onChange(event);
    this.active.onChange(event);
  }
  keydown(event: KeyboardEvent): void {
    this.active.onKeydown(event);
  }

  private setLanguage(language: Language): void {
    this.language.current = language;
    const dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = this.app.lang = language;
    document.documentElement.dir = this.app.dir = this.toasts.dir = dir;
    this.toasts.replaceChildren();
  }

  private switchLanguage(): void {
    const renderer = this.renderers[this.language.current];
    const context = renderer.ctx();
    renderer.stop();
    const next = this.language.current === 'ar' ? 'en' : 'ar';
    this.setLanguage(next);
    try {
      localStorage.setItem('ct_lang', next);
    } catch {
      // The current session can still switch languages when storage is unavailable.
    }
    this.renderers[next].boot(context);
  }

  destroy(): void {
    this.renderers[this.language.current].stop();
    this.lifetime.abort();
  }
}
