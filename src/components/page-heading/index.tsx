import type { IPageHeadingProps } from "./page-heading.interface";

const PageHeading = (props: IPageHeadingProps) => {
  const { title, subtitle, action } = props;
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
};

export default PageHeading;
