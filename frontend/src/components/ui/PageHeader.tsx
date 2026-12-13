// Page title block: expanded caps over a mono subtitle, with the page's
// actions docked right. Shared by every interior page.

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-black uppercase leading-none tracking-tight [font-stretch:125%]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.14em] text-ink/55">
            {subtitle}
          </p>
        )}
      </div>
      {/* The xl margin keeps page actions clear of the fixed theme chip,
        which floats at the viewport's top-right corner. */}
      {actions && (
        <div className="flex items-center gap-2 xl:mr-12">{actions}</div>
      )}
    </div>
  );
}
