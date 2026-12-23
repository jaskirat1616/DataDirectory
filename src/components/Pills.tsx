import type { ButtonHTMLAttributes, ReactNode } from "react";

type PillProps = {
  children: ReactNode;
  className?: string;
  href?: string;
  onClick?: () => void;
  target?: string;
  rel?: string;
};

export function GlassPill({
  children,
  className = "",
  href,
  onClick,
  target,
  rel,
  ...rest
}: PillProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  const cls = `glass-pill ${className}`;
  if (href) {
    return (
      <a href={href} className={cls} onClick={onClick} target={target} rel={rel}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" className={cls} {...rest}>
      {children}
    </button>
  );
}

export function InkPill({ children, className = "", href, onClick, target, rel }: PillProps) {
  const cls = `ink-pill ${className}`;
  if (href) {
    return (
      <a href={href} className={cls} onClick={onClick} target={target} rel={rel}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" className={cls} onClick={onClick}>
      {children}
    </button>
  );
}
