type LogoLoaderProps = {
  /** Text under the logo, also read out by screen readers. */
  label?: string;
  size?: "sm" | "md" | "lg";
  /** Lay the label beside the logo instead of under it (for small inline spots). */
  inline?: boolean;
  className?: string;
};

/**
 * The site's loading indicator: the SFS logo with its DNA ring turning around the still "STEM FOR SOCIETY" words.
 * Styles live in src/styles/logo-loader.css.
 */
export function LogoLoader({ label = "Loading…", size = "md", inline = false, className = "" }: LogoLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-center ${inline ? "flex-row gap-3" : "flex-col gap-3"} ${className}`}
    >
      <span className={`logo-loader logo-loader--${size}`} aria-hidden="true">
        <img className="logo-loader__dna" src="/images/brand/sfs-logo.png" alt="" width={256} height={256} decoding="async" />
        <img className="logo-loader__words" src="/images/brand/sfs-logo.png" alt="" width={256} height={256} decoding="async" />
      </span>
      {label ? <span className="text-sm text-slate-500">{label}</span> : null}
    </div>
  );
}

export default LogoLoader;
