import { Navigate } from "react-router-dom";

const PublicRoute = ({ children }) => {
  const token = localStorage.getItem("token");

  if (token) {
    let isAdmin = false;
    try {
      const user = JSON.parse(localStorage.getItem("user") || "null");
      isAdmin = String(user?.role || "").toLowerCase() === "admin";
    } catch {
      isAdmin = false;
    }
    return <Navigate to={isAdmin ? "/admin" : "/dashboard"} replace />;
  }

  return children;
};

export default PublicRoute;