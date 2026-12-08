import type { IEmptyStateProps } from "./empty-state.interface";

const EmptyState = (props: IEmptyStateProps) => {
  const { title, children } = props;
  return (
    <div className="rounded-xl border border-dashed border-line bg-card/60 px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 text-sm text-muted">{children}</div>}
    </div>
  );
};

export default EmptyState;
