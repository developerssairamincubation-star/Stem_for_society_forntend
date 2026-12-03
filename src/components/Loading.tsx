import { LogoLoader } from "./LogoLoader";

/** Full-screen loading overlay used by admin list pages. */
function Loading() {
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-white/40">
      <LogoLoader />
    </div>
  );
}
export default Loading;
