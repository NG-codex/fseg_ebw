import { Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import classes from './PageHeader.module.css';

export type Breadcrumb = { label: string; to?: string };

type Props = {
  title: string;
  /** Breadcrumb after "Home"; the last item is the current page. */
  breadcrumbs?: Breadcrumb[];
  actions?: ReactNode;
};

/** Screen title (h1), breadcrumb above and actions on the right (layout shared by the mockups). */
export function PageHeader({ title, breadcrumbs = [], actions }: Props) {
  const { t } = useTranslation();
  const items: Breadcrumb[] = [{ label: t('gabarit.accueil'), to: '/' }, ...breadcrumbs];
  return (
    <div className={classes.row}>
      <div className={classes.titles}>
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
        <h1 className={classes.title}>{title}</h1>
      </div>
      {actions && <div className={classes.actions}>{actions}</div>}
    </div>
  );
}
