
import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import { Sparkles } from "lucide-react";
import { StoreHeader } from "@/components/storefront/StoreHeader";
import { StoreHero } from "@/components/storefront/StoreHero";
import { CategoryList } from "@/components/storefront/CategoryList";
import { ProductGrid } from "@/components/storefront/ProductGrid";
import { ProductDetails } from "@/components/storefront/ProductDetails";
import { CartDrawer } from "@/components/storefront/CartDrawer";
import { StoreInfo } from "@/components/storefront/StoreInfo";
import { SocialLinks } from "@/components/storefront/SocialLinks";
import { StoreFooter } from "@/components/storefront/StoreFooter";
import { StoreHours } from "@/components/storefront/StoreHours";
import { DeliveryPickup } from "@/components/storefront/DeliveryPickup";
import { PaymentMethods } from "@/components/storefront/PaymentMethods";
import { useCustomerAuth } from "@/context/CustomerAuthContext";
import { setDocumentFavicon } from "@/utils/favicon";
import { applyRouteSeo, setJsonLd } from "@/utils/seo";

function StoreFront() {
  const { businessName } = useParams();

  const navigate = useNavigate();
  const routerLocation = useLocation();

  const {
    customer,
    customerToken,
    isCustomerAuthenticated,
    logoutCustomer,
  } = useCustomerAuth();

  const [store, setStore] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");
  const [removedCartItems, setRemovedCartItems] = useState([]);

  useEffect(() => {
    if (!store) return;

    const seoTitle =
      store.seo_title?.trim() ||
      `${store.business_name?.trim() || "Store"} | Shop Online on CartGalaxy`;

    const seoDescription =
      store.seo_description?.trim() ||
      store.short_description?.trim() ||
      store.about?.trim() ||
      `Browse products and order online from ${store.business_name} on CartGalaxy.`;

    const seoKeywords = [
      store.business_name,
      store.business_category,
      store.city,
      store.state,
      "buy online",
      "WhatsApp order",
      "CartGalaxy",
    ]
      .filter(Boolean)
      .join(", ");

    const canonicalUrl = `${window.location.origin}/store/${encodeURIComponent(
      store.store_slug || businessName
    )}`;

    const storeImage = store.banner_image_url || store.logo_url || "";

    const storeJsonLd = {
      "@context": "https://schema.org",
      "@type": "Store",
      name: store.business_name,
      description: seoDescription,
      url: canonicalUrl,
      ...(storeImage ? { image: storeImage } : {}),
      ...(store.phone ? { telephone: store.phone } : {}),
      ...(store.email ? { email: store.email } : {}),
      ...(store.city || store.address
        ? {
            address: {
              "@type": "PostalAddress",
              ...(store.address ? { streetAddress: store.address } : {}),
              ...(store.city ? { addressLocality: store.city } : {}),
              ...(store.state ? { addressRegion: store.state } : {}),
              ...(store.postal_code ? { postalCode: store.postal_code } : {}),
              ...(store.country ? { addressCountry: store.country } : {}),
            },
          }
        : {}),
      ...(products.length > 0
        ? {
            hasOfferCatalog: {
              "@type": "OfferCatalog",
              name: `${store.business_name} Products`,
              itemListElement: products.slice(0, 20).map((item, idx) => ({
                "@type": "Offer",
                position: idx + 1,
                price: Number(item.price || 0),
                priceCurrency: store.currency || "INR",
                availability:
                  item.isAvailable !== false
                    ? "https://schema.org/InStock"
                    : "https://schema.org/OutOfStock",
                itemOffered: {
                  "@type": "Product",
                  name: item.name,
                  ...(item.description ? { description: item.description } : {}),
                  ...(item.images?.[0] ? { image: item.images[0] } : {}),
                },
              })),
            },
          }
        : {}),
    };

    applyRouteSeo({
      title: seoTitle,
      description: seoDescription,
      keywords: seoKeywords,
      canonicalUrl,
      image: storeImage || undefined,
      type: "website",
      noIndex: false,
      jsonLd: storeJsonLd,
    });

    setDocumentFavicon(store.logo_url);

    return () => {
      setDocumentFavicon("");
      setJsonLd("cartgalaxy-route-jsonld", null);
    };
  }, [store, products, businessName]);

  useEffect(() => {
    const fetchStoreData = async () => {
      try {
        setLoading(true);
        setFetchError("");

        const backendUrl = import.meta.env.VITE_BACKEND_URL;
        const encodedBusinessName = encodeURIComponent(businessName);

        // Fetch store information and products together.
        const [storeResponse, productsResponse] = await Promise.all([
          axios.get(
            `${backendUrl}/api/store/${encodedBusinessName}`
          ),
          axios.get(
            `${backendUrl}/api/store/${encodedBusinessName}/products`
          ),
        ]);

        if (!storeResponse.data.success) {
          throw new Error("Unable to load store information.");
        }

        if (!productsResponse.data.success) {
          throw new Error("Unable to load store products.");
        }

        // Store information
        setStore(storeResponse.data.store);

        // Products
        const mappedProducts = (productsResponse.data.products || []).map(
          (product) => ({
            id: product.product_id,
            name: product.name,
            category: product.category_name || "Uncategorized",
            price: Number(product.price) || 0,
            originalPrice:
              product.original_price != null &&
              Number(product.original_price) > Number(product.price)
                ? Number(product.original_price)
                : null,
            description: product.description || "",
            isAvailable: product.is_available !== false,
            images: (product.images || [])
              .sort((a, b) => a.display_order - b.display_order)
              .map((image) => image.image_url)
              .filter(Boolean),
          })
        );

        // Categories
        const mappedCategories = (
          productsResponse.data.categories || []
        ).map((category) => category.name);

        setProducts(mappedProducts);
        setCategories(mappedCategories);
      } catch (error) {
        console.error("Storefront loading error:", error);

        setFetchError(
          error.response?.data?.message ||
            error.message ||
            "Failed to load store."
        );
      } finally {
        setLoading(false);
      }
    };

    if (businessName) {
      setSearch("");
      setActiveCategory("All");
      setSelectedProduct(null);
      setDetailsOpen(false);
      setCartOpen(false);
      setRemovedCartItems([]);
      fetchStoreData();
    }
  }, [businessName]);

  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState([]);
  const [cartPricing, setCartPricing] = useState(null);

  // Open product modal automatically when ?product=<id> is in URL
  useEffect(() => {
    const sharedProductId = new URLSearchParams(routerLocation.search).get(
      "product"
    );
    if (!sharedProductId || products.length === 0) return;

    const matched = products.find(
      (item) => String(item.id) === String(sharedProductId)
    );
    if (matched) {
      setSelectedProduct(matched);
      setDetailsOpen(true);
    }
  }, [products, routerLocation.search]);


  // Load the customer's cart whenever the store or customer session changes.
  useEffect(() => {
    const fetchCustomerCart = async () => {
      if (routerLocation.state?.pendingCartItem) {
        return;
      }
      if (!store?.store_id || !isCustomerAuthenticated || !customerToken) {
  setCartItems([]);
  setCartPricing(null);
  return;
}

      try {
        const backendUrl = import.meta.env.VITE_BACKEND_URL;

        const response = await axios.get(
          `${backendUrl}/api/cart/${store.store_id}`,
          {
            headers: {
              Authorization: `Bearer ${customerToken}`,
            },
          }
        );

        if (response.data.success) {
          setCartItems(response.data.items || []);
          setCartPricing(response.data.pricing || null);
          if (
            Array.isArray(response.data.removed_deleted_items) &&
            response.data.removed_deleted_items.length > 0
          ) {
            setRemovedCartItems(response.data.removed_deleted_items);
            const names = response.data.removed_deleted_items
              .map((i) => i.name)
              .join(", ");
            toast(
              `Removed from cart (no longer sold): ${names}`
            );
          }
        }
      } catch (error) {
        console.error(
          "Customer cart loading error:",
          error.response?.data || error.message
        );
        setCartPricing(null);
      }
    };

    fetchCustomerCart();
  }, [store?.store_id, isCustomerAuthenticated, customerToken]);


  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        !term ||
        product.name.toLowerCase().includes(term) ||
        product.category.toLowerCase().includes(term);

      const matchesCategory =
        activeCategory === "All" || product.category === activeCategory;

      return matchesSearch && matchesCategory;
    });
  }, [products, search, activeCategory]);

  const cartCount = cartItems.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  // Customer Login
  const handleCustomerLogin = () => {
    navigate("/customer/login", {
      state: {
        from: routerLocation.pathname + routerLocation.search,
        storeName: store?.business_name || "",
      },
    });
  };

  // Customer Signup
  const handleCustomerSignup = () => {
    navigate("/customer/signup", {
      state: {
        from: routerLocation.pathname + routerLocation.search,
        storeName: store?.business_name || "",
      },
    });
  };

  // Customer Logout
  const handleCustomerLogout = () => {
    logoutCustomer(() => {
      setCartItems([]);
      setCartPricing(null);
      setCartOpen(false);
    });
  };

  const openDetails = (product) => {
    setSelectedProduct(product);
    setDetailsOpen(true);
  };


  const addToCart = async (product, quantity = 1) => {
    if (product?.isAvailable === false) {
      toast.error("This product is currently unavailable for purchase.");
      return;
    }

    // Require customer login before adding products.
    if (!isCustomerAuthenticated) {
      navigate("/customer/login", {
        state: {
          from: routerLocation.pathname + routerLocation.search,
          storeName: store?.business_name || "",
          pendingCartItem: {
            product,
            quantity,
          },
        },
      });

      return;
    }

    if (!store?.store_id || !customerToken) {
      console.error("Store or customer authentication is missing.");
      toast.error("Unable to add product right now. Please try again.");
      return;
    }

    try {
      const backendUrl = import.meta.env.VITE_BACKEND_URL;

      await axios.post(
        `${backendUrl}/api/cart/${store.store_id}/items`,
        {
          productId: product.id,
          quantity,
        },
        {
          headers: {
            Authorization: `Bearer ${customerToken}`,
          },
        }
      );

      // Refresh the cart from the database.
      const cartResponse = await axios.get(
        `${backendUrl}/api/cart/${store.store_id}`,
        {
          headers: {
            Authorization: `Bearer ${customerToken}`,
          },
        }
      );

      if (cartResponse.data.success) {
        setCartItems(cartResponse.data.items || []);
        setCartPricing(cartResponse.data.pricing || null);
        setCartOpen(true);
      }
    } catch (error) {
      console.error(
        "Add to cart error:",
        error.response?.data || error.message
      );
      toast.error(
        error.response?.data?.message || "Failed to add product to cart."
      );
    }
  };


  // Restore pending cart item after customer login/signup.
  useEffect(() => {
    const pendingCartItem = routerLocation.state?.pendingCartItem;

    if (!isCustomerAuthenticated || !pendingCartItem || !store?.store_id) {
      return;
    }

    addToCart(
      pendingCartItem.product,
      pendingCartItem.quantity || 1
    );

    // Clear navigation state to prevent adding the product again.
    navigate(
      routerLocation.pathname + routerLocation.search,
      {
        replace: true,
        state: null,
      }
    );
  }, [
    routerLocation.key,
    isCustomerAuthenticated,
    store?.store_id,
  ]);


  // Update product quantity in the backend.
  const updateQuantity = async (id, quantity) => {
    if (!store?.store_id || !customerToken) return;

    try {
      const backendUrl = import.meta.env.VITE_BACKEND_URL;

      await axios.patch(
        `${backendUrl}/api/cart/${store.store_id}/items/${id}`,
        { quantity },
        {
          headers: {
            Authorization: `Bearer ${customerToken}`,
          },
        }
      );

      const response = await axios.get(
        `${backendUrl}/api/cart/${store.store_id}`,
        {
          headers: {
            Authorization: `Bearer ${customerToken}`,
          },
        }
      );

      if (response.data.success) {
        setCartItems(response.data.items || []);
        setCartPricing(response.data.pricing || null);
      }
    } catch (error) {
      console.error(
        "Update cart quantity error:",
        error.response?.data || error.message
      );
      toast.error(
        error.response?.data?.message || "Failed to update cart quantity."
      );
    }
  };

  // Increase quantity.
  const increaseQuantity = (id) => {
    const item = cartItems.find((item) => item.id === id);

    if (item) {
      updateQuantity(id, item.quantity + 1);
    }
  };

  // Decrease quantity (minimum quantity is 1).
  const decreaseQuantity = (id) => {
    const item = cartItems.find((item) => item.id === id);

    if (item) {
      updateQuantity(id, Math.max(1, item.quantity - 1));
    }
  };

  // Remove product from cart.
  const removeItem = async (id) => {
    if (!store?.store_id || !customerToken) return;

    try {
      const backendUrl = import.meta.env.VITE_BACKEND_URL;

      await axios.delete(
        `${backendUrl}/api/cart/${store.store_id}/items/${id}`,
        {
          headers: {
            Authorization: `Bearer ${customerToken}`,
          },
        }
      );

      const response = await axios.get(
        `${backendUrl}/api/cart/${store.store_id}`,
        {
          headers: {
            Authorization: `Bearer ${customerToken}`,
          },
        }
      );

      if (response.data.success) {
        setCartItems(response.data.items || []);
        setCartPricing(response.data.pricing || null);
      }
    } catch (error) {
      console.error(
        "Remove cart item error:",
        error.response?.data || error.message
      );
      toast.error(
        error.response?.data?.message || "Failed to remove item from cart."
      );
    }
  };


  const handleCategorySelect = (category) => {
    setActiveCategory(category);
    document.getElementById("products")?.scrollIntoView({
      behavior: "smooth",
    });
  };

  const handleCheckout = () => {
    if (!isCustomerAuthenticated) {
      navigate("/customer/login", {
        state: {
          from: routerLocation.pathname + routerLocation.search,
          storeName: businessName,
        },
      });
      return;
    }

    if (!cartItems || cartItems.length === 0) {
      toast.error("Your cart is empty.");
      return;
    }

    if (cartItems.some((item) => item.is_available === false)) {
      toast.error(
        "Please remove unavailable items from your cart before checking out."
      );
      return;
    }

    navigate("/checkout", {
      state: {
        store,
        cartItems,
        storeName: businessName,
      },
    });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper text-ink dark:bg-night dark:text-paper">
        <p className="text-sm">Loading store...</p>
      </div>
    );
  }

  if (fetchError || !store) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper text-ink dark:bg-night dark:text-paper">
        <p className="text-sm text-red-500">
          {fetchError || "Store not found."}
        </p>
      </div>
    );
  }

  // Build the complete store address.
  const location = [
    store.address,
    store.city,
    store.state,
    store.country,
    store.postal_code,
  ]
    .filter(Boolean)
    .join(", ");


  const handleShareStore = async () => {
    const storeUrl = window.location.href;

    const shareData = {
      title: store?.business_name || "Check out this store",
      text: `Visit ${store?.business_name || "this store"} on CartGalaxy!`,
      url: storeUrl,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(storeUrl);
        toast.success("Store link copied successfully!");
      }
    } catch (error) {
      if (error.name === "AbortError") return;

      try {
        await navigator.clipboard.writeText(storeUrl);
        toast.success("Store link copied successfully!");
      } catch {
        toast.error("Unable to share or copy the store link.");
      }
    }
  };


  return (
    <div className="min-h-screen bg-paper text-ink dark:bg-night dark:text-paper">
      <StoreHeader
        storeName={store.business_name}
        logoUrl={store.logo_url || ""}
        isCustomerAuthenticated={isCustomerAuthenticated}
        customer={customer}
        onLoginClick={handleCustomerLogin}
        onSignupClick={handleCustomerSignup}
        onLogoutClick={handleCustomerLogout}
        searchValue={search}
        onSearchChange={setSearch}
        cartCount={cartCount}
        onCartClick={() => {
          if (!isCustomerAuthenticated) {
            navigate("/customer/login", {
              state: {
                from: routerLocation.pathname + routerLocation.search,
              },
            });
            return;
          }

          setCartOpen(true);
        }}
      />


      {/* Floating Share Store Button */}
      <button
        type="button"
        onClick={handleShareStore}
        aria-label="Share this store"
        title="Share Store"
        className="
    fixed
    bottom-5
    right-4
    z-40
    flex
    h-12
    w-12
    items-center
    justify-center
    gap-2
    rounded-full
    bg-teal-600
    p-0
    text-sm
    font-semibold
    text-white
    shadow-lg
    transition-all
    duration-200
    hover:scale-105
    hover:bg-teal-700
    active:scale-95
    sm:bottom-6
    sm:right-6
    sm:w-auto
    sm:px-4
  "
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <path d="m8.7 10.7 6.6-4.4" />
          <path d="m8.7 13.3 6.6 4.4" />
        </svg>

        <span className="hidden sm:inline">Share Store</span>
      </button>


      <StoreHero
        storeName={store.business_name}
        description={store.short_description || ""}
        bannerImage={store.banner_image_url || ""}
        bannerTitle={store.banner_title || ""}
        bannerSubtitle={store.banner_subtitle || ""}
        onShopClick={() =>
          document
            .getElementById("products")
            ?.scrollIntoView({ behavior: "smooth" })
        }
      />

      {store.announcement_enabled && store.announcement_text?.trim() && (
        <section className="pt-8">
          <div className="container">
            <div className="relative overflow-hidden rounded-2xl border border-amber-500/35 bg-gradient-to-r from-amber-500/10 via-teal-500/10 to-amber-500/10 px-5 py-4 shadow-sm dark:border-amber-400/25 dark:from-amber-500/10 dark:via-teal-500/10 dark:to-amber-500/10">
              <div className="flex flex-col items-center justify-center gap-2 text-center sm:flex-row sm:gap-3">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/15 text-amber-600 dark:text-amber-300">
                  <Sparkles className="h-4 w-4" />
                </span>
                <p className="font-display text-sm font-semibold tracking-wide text-ink dark:text-paper sm:text-base">
                  {store.announcement_text.trim()}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Categories section - currently hidden */}
      {/* <section id="categories" className="py-6">
        <div className="container">
          <h2 className="font-display text-lg font-semibold text-ink dark:text-paper">
            Shop by Category
          </h2>
        </div>
      </section> */}

      {/* <CategoryList
        categories={categories}
        activeCategory={activeCategory}
        onSelect={handleCategorySelect}
      /> */}

      {/* Featured Products section - currently hidden */}
      {/* <section className="py-10 md:py-14">
        <div className="container">
          <h2 className="font-display text-lg font-semibold text-ink dark:text-paper">
            Featured Products
          </h2>
          <div className="mt-5">
            <ProductGrid
              products={featuredProducts}
              onView={openDetails}
              onAddToCart={addToCart}
            />
          </div>
        </div>
      </section> */}

      <section id="products" className="py-10 md:py-14">
        <div className="container">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-lg font-semibold text-ink dark:text-paper">
              All Products
            </h2>

            <p className="text-sm text-ink-light dark:text-paper/60">
              {filteredProducts.length} product
              {filteredProducts.length === 1 ? "" : "s"}
            </p>
          </div>

          <div className="mt-3">
            <CategoryList
              categories={categories}
              activeCategory={activeCategory}
              onSelect={setActiveCategory}
            />
          </div>

          <div className="mt-5">
            <ProductGrid
              products={filteredProducts}
              onView={openDetails}
              onAddToCart={addToCart}
            />
          </div>
        </div>
      </section>

      <section id="about" className="py-10 md:py-12">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-lg font-semibold text-ink dark:text-paper">
              About {store.business_name}
            </h2>

            <p className="mt-3 text-balance text-ink-light dark:text-paper/70">
              {store.about || store.short_description || ""}
            </p>
          </div>
        </div>
      </section>

      <section id="contact" className="pb-14 pt-4 md:pb-20">
        <div className="container space-y-12">
          <div className="grid gap-8 lg:grid-cols-2 lg:items-stretch">
            <div className="flex h-full flex-col gap-8">
              <StoreInfo
                embedded
                location={location}
                phone={store.phone}
                email={store.email}
              />

              <div className="flex flex-1 items-center justify-center">
                <SocialLinks
                  embedded
                  contactLinks={store.contact_links}
                />
              </div>
            </div>

            <StoreHours
              embedded
              isOpen={store.is_open}
              openingHours={store.opening_hours}
            />
          </div>

          <div className="grid gap-8 lg:grid-cols-2 lg:items-stretch">
            <DeliveryPickup
              embedded
              deliveryEnabled={store.delivery_enabled}
              pickupEnabled={store.pickup_enabled}
              deliveryCharge={store.delivery_charge}
              deliveryNotes={store.delivery_notes}
              currency={store.currency}
            />

            <PaymentMethods
              embedded
              paymentMethods={store.payment_methods}
            />
          </div>
        </div>
      </section>

      <StoreFooter
        storeName={store.business_name}
        logoUrl={store.logo_url || ""}
      />

      <ProductDetails
        product={selectedProduct}
        storeName={store.business_name}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        onAddToCart={addToCart}
      />

      <CartDrawer
        open={cartOpen}
        onOpenChange={setCartOpen}
        items={cartItems}
        removedItems={removedCartItems}
        onDismissRemoved={() => setRemovedCartItems([])}
        onIncrease={increaseQuantity}
        onDecrease={decreaseQuantity}
        onRemove={removeItem}
        onCheckout={handleCheckout}
        pricing={cartPricing}
        currency={cartPricing?.currency || store.currency || "INR"}
      />
    </div>
  );
}

export default StoreFront;
