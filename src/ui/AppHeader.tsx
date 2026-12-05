import type { MediaPlayerError } from '../media/mediaTypes';
import { HelpMenu } from './HelpMenu';
import { GlobeIcon, InstagramIcon, XIcon } from './icons';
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

/**
 * Application bar in three zones: the title with its author credit and profile
 * links on the left, the view switch in the middle, and the help and settings
 * buttons on the right. The camera view switch is not here: it belongs to the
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

      <div className="flex min-w-0 items-center justify-end gap-1.5">
        <HelpMenu />
        <SettingsMenu {...settings} />
      </div>
    </header>
  );
}
