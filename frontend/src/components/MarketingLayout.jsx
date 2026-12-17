import { useContext, useEffect } from "react";
import { useLocation } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { AuthContext } from "@/context/AuthContext";

export function MarketingLayout({ children }) {
  const { navigate } = useContext(AuthContext);
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        onLogin={() => navigate("/login")}
        onGetStarted={() => navigate("/signup")}
      />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

export default MarketingLayout;
