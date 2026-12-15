import { Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import classes from './PageHeader.module.css';

export type Breadcrumb = { label: string; to?: string };

type Props = {
  title: string;
  /** One sentence under the title that says where things stand ("365 students enrolled in 2026-2027."). */
  subtitle?: ReactNode;
  /** Path after "Home"; the last item is the current page. Shown only on a page reached from another one. */
  breadcrumbs?: Breadcrumb[];
  actions?: ReactNode;
};

/**
 * Screen title (v3): serif title, the sentence that sums up the screen under it, actions on the right. The path
 * ("Sessions / Control") is shown above the title only when a parent page can be opened from it: a screen of the
 * menu is already marked in the menu.
 */
export function PageHeader({ title, subtitle, breadcrumbs = [], actions }: Props) {
  const { t } = useTranslation();
  const items: Breadcrumb[] = [{ label: t('gabarit.accueil'), to: '/' }, ...breadcrumbs];
  const withPath = breadcrumbs.some((b, i) => b.to && i < breadcrumbs.length - 1);
  return (
    <div className={classes.row}>
      <div className={classes.titles}>
        {withPath && (
          <nav aria-label={t('gabarit.filAriane')} className={classes.breadcrumb}>
            {items.map((item, i) => {
              const last = i === items.length - 1;
              return (
                <Fragment key={`${item.label}-${i}`}>
                  {i > 0 && <span aria-hidden="true">/</span>}
                  {last || !item.to ? (
                    <span className={last ? classes.current : undefined} aria-current={last ? 'page' : undefined}>
                      {item.label}
                    </span>
                  ) : (
                    <Link to={item.to}>{item.label}</Link>
                  )}
                </Fragment>
              );
            })}
          </nav>
        )}
        <h1 className={classes.title}>{title}</h1>
        {subtitle && <p className={classes.subtitle}>{subtitle}</p>}
      </div>
      {actions && <div className={classes.actions}>{actions}</div>}
    </div>
  );
}
