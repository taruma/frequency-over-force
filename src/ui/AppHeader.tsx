import type { MediaPlayerError } from '../media/mediaTypes';
import { HelpMenu } from './HelpMenu';
import { HUD_PANEL_LABELS, type HudPanelId } from './hudLayout';
import { CameraIcon, FilmIcon, GlobeIcon, InstagramIcon, XIcon } from './icons';
import { SettingsMenu, type SettingsMenuProps } from './SettingsMenu';
import { UI_TOKENS } from './tokens';
import {
  OBSERVATORY_VIEWS,
  OBSERVATORY_VIEW_LABELS,
  type ObservatoryView,
} from './viewMode';

export interface AppHeaderProps {
  /** Which set of windows is on screen: the film and the diorama, or the details. */
  view: ObservatoryView;
  onSelectView: (view: ObservatoryView) => void;
  /** Player failure surfaced next to the title; the film window shows the detail. */
  playerError: MediaPlayerError | null;
  settings: SettingsMenuProps;
}

const AUTHOR = 'Taruma Sakti';

/** The author's profiles; every link opens in a new tab. */
const PROFILE_LINKS: ReadonlyArray<{
  id: string;
  label: string;
  href: string;
  Icon: typeof InstagramIcon;
}> = [
  {
    id: 'instagram',
    label: 'Instagram',
    href: 'https://instagram.com/tarumainfo',
    Icon: InstagramIcon,
  },
  { id: 'x', label: 'X', href: 'https://x.com/tarumainfo', Icon: XIcon },
  {
    id: 'website',
    label: 'Website',
    href: 'https://studio.taruma.my.id',
    Icon: GlobeIcon,
  },
];

/** The two picture windows the bar shows or hides, with the key that does the same. */
const WINDOW_TOGGLES: ReadonlyArray<{
  id: Extract<HudPanelId, 'film' | 'stagecam'>;
  label: string;
  shortcut: string;
  Icon: typeof FilmIcon;
}> = [
  { id: 'film', label: HUD_PANEL_LABELS.film, shortcut: 'V', Icon: FilmIcon },
  { id: 'stagecam', label: HUD_PANEL_LABELS.stagecam, shortcut: 'C', Icon: CameraIcon },
];

interface WindowToggleProps {
  label: string;
  shortcut: string;
  Icon: typeof FilmIcon;
  /** True while that window is on screen. */
  shown: boolean;
  /** Why the toggle cannot act right now, or null when it can. */
  blocked: string | null;
  onToggle: () => void;
}

/**
 * One window's button. A blocked toggle stays focusable and keeps its tooltip:
 * `disabled` would drop both, and a control that silently does nothing is worse
 * than one that says why.
 */
function WindowToggle({ label, shortcut, Icon, shown, blocked, onToggle }: WindowToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={shown}
      aria-disabled={blocked !== null}
      onClick={() => {
        if (blocked === null) onToggle();
      }}
      title={blocked === null ? `${label} (${shortcut})` : `${label} — ${blocked}`}
      aria-label={label}
      className={shown ? UI_TOKENS.button.windowToggleActive : UI_TOKENS.button.windowToggle}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

/**
 * Application bar in three zones: the title with its author credit and profile
 * links on the left, the view switch in the middle, and the controls on the right.
 * The right-hand controls are three categories divided by hairlines — the window
 * toggles, then help, then options — so a glance tells a stateful toggle from the
 * `?` and from the gear. The camera view switch is not here: it belongs to the
 * diorama's own controls, and the active shot now lives on the diorama itself.
 */
export function AppHeader({ view, onSelectView, playerError, settings }: AppHeaderProps) {
  return (
    <header className={UI_TOKENS.layout.appHeader}>
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="truncate font-serif text-sm font-bold tracking-tight text-text-main">
          Frequency Over Force
        </span>
        <span aria-hidden="true" className="h-3.5 w-px shrink-0 bg-border-main" />
        <span className="shrink-0 text-normal text-text-muted">by {AUTHOR}</span>
        <div className="flex shrink-0 items-center gap-0.5">
          {PROFILE_LINKS.map(({ id, label, href, Icon }) => (
            <a
              key={id}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              title={label}
              aria-label={label}
              className={
                'inline-flex ' +
                UI_TOKENS.size.controlMini +
                ' items-center justify-center rounded-md text-text-muted ' +
                UI_TOKENS.motion.colors +
                ' hover:bg-surface-subtle hover:text-text-main'
              }
            >
              <Icon className="h-3.5 w-3.5" />
            </a>
          ))}
        </div>
        {playerError && (
          <span
            role="status"
            className={
              UI_TOKENS.chip.mono +
              ' shrink-0 border-danger-border bg-danger-bg text-danger ' +
              UI_TOKENS.motion.enterFade
            }
          >
            player error {playerError.code}
          </span>
        )}
      </div>

      <div role="group" aria-label="View" className={UI_TOKENS.button.segmentedGroup}>
        {OBSERVATORY_VIEWS.map((candidate) => {
          const active = candidate === view;
          return (
            <button
              key={candidate}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectView(candidate)}
              className={
                active ? UI_TOKENS.button.segmentedItemActive : UI_TOKENS.button.segmentedItem
              }
            >
              {OBSERVATORY_VIEW_LABELS[candidate]}
            </button>
          );
        })}
      </div>

      <div className="flex min-w-0 items-center justify-end gap-3">
        <div role="group" aria-label="Windows" className="flex shrink-0 items-center gap-1.5">
          {WINDOW_TOGGLES.map(({ id, label, shortcut, Icon }) => {
            // No window is on screen while the whole HUD is hidden, and the stage
            // camera is only ever mounted in Film & Diorama.
            const blocked = !settings.hudEnabled
              ? 'the HUD is hidden, press H'
              : id === 'stagecam' && view !== 'film-diorama'
                ? 'it is a Film & Diorama window'
                : null;
            return (
              <WindowToggle
                key={id}
                label={label}
                shortcut={shortcut}
                Icon={Icon}
                shown={blocked === null && settings.visibility[id]}
                blocked={blocked}
                onToggle={() => settings.onTogglePanel(id)}
              />
            );
          })}
        </div>
        <span aria-hidden="true" className={UI_TOKENS.layout.headerDivider} />
        <HelpMenu />
        <span aria-hidden="true" className={UI_TOKENS.layout.headerDivider} />
        <SettingsMenu {...settings} />
      </div>
    </header>
  );
}
