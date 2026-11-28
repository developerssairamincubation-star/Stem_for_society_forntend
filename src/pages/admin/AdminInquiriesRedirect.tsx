import { Navigate, useSearchParams } from "react-router-dom";
import { legacyInquiriesRedirect } from "../../lib/inquiryRoutes";

/**
 * The old Inquiries list (/admin/inquiries) was split: institution inquiries
 * moved to /admin/institutions and Partner With Us ones to the Partners
 * page's registrations tab. Old links and bookmarks land on the right one.
 */
export default function AdminInquiriesRedirect() {
  const [params] = useSearchParams();
  return <Navigate to={legacyInquiriesRedirect(params)} replace />;
}
