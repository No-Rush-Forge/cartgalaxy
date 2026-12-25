import { Navigate } from "react-router-dom";

const AdminRoute = ({ children }) => {
  const token = localStorage.getItem("token");
  let user = null;
  try {
    user = JSON.parse(localStorage.getItem("user"));
  } catch {
    user = null;
  }

  // User not logged in
  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  // User is not admin
  if (String(user.role || "").toLowerCase() !== "admin") {
    return <Navigate to="/dashboard" replace />;
  }

  // Admin can access
  return children;
};

export default AdminRoute;
