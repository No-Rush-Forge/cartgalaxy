import { lazy } from "react";

const NotFound = lazy(() => import("../pages/NotFound"));

const AdminRoute = ({ children }) => {
  const token = localStorage.getItem("token");
  let user = null;
  try {
    user = JSON.parse(localStorage.getItem("user"));
  } catch {
    user = null;
  }

  // Only authenticated admins can access admin routes; everyone else sees 404
  if (!token || !user || String(user.role || "").toLowerCase() !== "admin") {
    return <NotFound />;
  }

  // Admin can access
  return children;
};

export default AdminRoute;
