import { useI18n } from '../i18n';
import { PageHeader } from '../components/ui';
import { IconAlert, IconBack, IconBook, IconCalendar, IconChip, IconClock, IconCross, IconDiamond, IconGear, IconGrid, IconPhone, IconPulse, IconReport, IconRewind, IconShield, IconStar, IconStorm, IconTag, IconTransfer, IconBall } from '../components/icons';
import { PlayerSearch } from '../components/PlayerSearch';

type Item = { id: string; icon: typeof IconStar; href?: string };

/** Every tool that isn't already a tab, grouped by the question the visitor has in mind. */
const GROUPS: { title: string; items: Item[] }[] = [
  { title: 'change', items: [
    { id: 'want', icon: IconStar },
    { id: 'compare', icon: IconBall, href: '#/compare' },
    { id: 'hits', icon: IconTransfer },
    { id: 'chips', icon: IconChip },
    { id: 'wildcard', icon: IconGrid },
  ] },
  { title: 'before', items: [
    { id: 'deadline', icon: IconClock },
    { id: 'injuries', icon: IconCross },
    { id: 'prices', icon: IconTag },
    { id: 'chaos', icon: IconStorm },
  ] },
  { title: 'find', items: [
    { id: 'fixtures', icon: IconCalendar },
    { id: 'differentials', icon: IconDiamond },
    { id: 'luck', icon: IconPulse },
    { id: 'setpieces', icon: IconBall },
    { id: 'defcon', icon: IconShield },
    { id: 'dream', icon: IconStar },
  ] },
  { title: 'after', items: [
    { id: 'live', icon: IconPulse, href: '#/live' },
    { id: 'report', icon: IconReport },
    { id: 'journal', icon: IconBook },
    { id: 'hindsight', icon: IconRewind },
  ] },
  { title: 'app', items: [
    { id: 'story', icon: IconPhone },
    { id: 'method', icon: IconAlert },
    { id: 'settings', icon: IconGear },
  ] },
];

export function More() {
  const { t } = useI18n();
  return (
    <div>
      <PageHeader title={t('more.title')} />
      <PlayerSearch />
      {GROUPS.map((g) => (
        <section key={g.title}>
          <h2 className="section-title">{t(`more.grp.${g.title}`)}</h2>
          <nav className="card menu" aria-label={t(`more.grp.${g.title}`)}>
            {g.items.map((it) => (
              <a key={it.id} href={it.href ?? `#/more/${it.id}`} className="menu-row">
                <it.icon />
                <span className="grow"><b>{t(`more.${it.id}`)}</b><span className="sub">{t(`more.${it.id}Sub`)}</span></span>
                <IconBack className="go-ico" />
              </a>
            ))}
          </nav>
        </section>
      ))}
    </div>
  );
}
