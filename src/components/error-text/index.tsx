import type { IErrorTextProps } from "./error-text.interface";

const ErrorText = (props: IErrorTextProps) => {
  const { children } = props;
  if (!children) return null;
  return (
    <p role="alert" className="text-sm text-clay">
      {children}
    </p>
  );
};

export default ErrorText;
