import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";

const About = () => {

const {domainName} = useContext(AuthContext)

  return (
    <section id="about" className="py-20 md:py-28">
      <div className="container">
        <div className="grid gap-12 md:grid-cols-[0.8fr_1.2fr] md:gap-16">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-100">
              About {domainName}
            </p>
            <h2 className="mt-3 text-balance font-display text-3xl font-semibold tracking-tight text-ink dark:text-paper sm:text-4xl">
              Built for the shop next door, not the enterprise upstairs
            </h2>
          </div>
          <div className="space-y-5 text-balance text-base leading-relaxed text-ink-light dark:text-paper/70">
            <p>
              {domainName} is a complete online storefront platform for small and local businesses
              to sell online without hiring a developer or writing code. Set up your business
              profile, upload products with categories and photos, configure delivery or store
              pickup, and share your custom store link or QR code anywhere.
            </p>
            <p>
              Built for local boutiques, home bakers, handicraft sellers, and neighbourhood shops,
              {domainName} keeps checkout simple and personal. There is no payment gateway to
              configure — customers pay via Cash, UPI, or Bank Transfer, and every order is tracked
              in your {domainName} dashboard and sent straight to your WhatsApp so you stay in full
              control of every sale.
            </p>
            <p>
              Developed by <strong>No Rush Forge</strong>, {domainName} is designed to stay fast,
              mobile-friendly, and safe for every category of business — with verified email sign-ups,
              automatic image optimization, and instant storefront publishing.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}


export default About;