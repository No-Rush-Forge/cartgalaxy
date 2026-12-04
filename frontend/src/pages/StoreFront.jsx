
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";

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

function StoreFront() {
  const { businessName } = useParams();

  const [store, setStore] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");

  useEffect(() => {
    if (!store) return;

    const previousTitle = document.title;

    let descriptionMeta = document.querySelector(
      'meta[name="description"]'
    );

    const metaWasCreated = !descriptionMeta;

    if (!descriptionMeta) {
      descriptionMeta = document.createElement("meta");
      descriptionMeta.setAttribute("name", "description");
      document.head.appendChild(descriptionMeta);
    }

    const previousDescription = descriptionMeta.content;

    // Set dynamic storefront title.
    document.title =
      store.seo_title?.trim() ||
      `${store.business_name} | CartGalaxy`;

    // Set dynamic storefront description.
    descriptionMeta.content =
      store.seo_description?.trim() ||
      store.about ||
      store.short_description ||
      `Visit ${store.business_name} online on CartGalaxy.`;

    return () => {
      document.title = previousTitle;

      if (metaWasCreated) {
        descriptionMeta.remove();
      } else {
        descriptionMeta.content = previousDescription;
      }
    };
  }, [store]);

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
            originalPrice: null,
            description: product.description || "",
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
      fetchStoreData();
    }
  }, [businessName]);

  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState([]);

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

  const openDetails = (product) => {
    setSelectedProduct(product);
    setDetailsOpen(true);
  };

  const addToCart = (product, quantity = 1) => {
    setCartItems((prev) => {
      const existing = prev.find((item) => item.id === product.id);

      if (existing) {
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }

      return [...prev, { ...product, quantity }];
    });

    setCartOpen(true);
  };

  const increaseQuantity = (id) =>
    setCartItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, quantity: item.quantity + 1 }
          : item
      )
    );

  const decreaseQuantity = (id) =>
    setCartItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, quantity: Math.max(1, item.quantity - 1) }
          : item
      )
    );

  const removeItem = (id) =>
    setCartItems((prev) => prev.filter((item) => item.id !== id));

  const handleCategorySelect = (category) => {
    setActiveCategory(category);
    document.getElementById("products")?.scrollIntoView({
      behavior: "smooth",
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

  return (
    <div className="min-h-screen bg-paper text-ink dark:bg-night dark:text-paper">
      <StoreHeader
        storeName={store.business_name}
        logoUrl={store.logo_url || ""}
        searchValue={search}
        onSearchChange={setSearch}
        cartCount={cartCount}
        onCartClick={() => setCartOpen(true)}
      />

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

      <section id="about" className="py-10 md:py-14">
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

      <div id="contact">
  <StoreInfo
    location={location}
    phone={store.phone}
    email={store.email}
  />

  <SocialLinks
    contactLinks={store.contact_links}
  />
</div>

      <StoreHours
        isOpen={store.is_open}
        openingHours={store.opening_hours}
      />

      <DeliveryPickup
        deliveryEnabled={store.delivery_enabled}
        pickupEnabled={store.pickup_enabled}
        deliveryCharge={store.delivery_charge}
        deliveryNotes={store.delivery_notes}
        currency={store.currency}
      />

      <PaymentMethods
        paymentMethods={store.payment_methods}
      />

      <StoreFooter
        storeName={store.business_name}
        logoUrl={store.logo_url || ""}
      />

      <ProductDetails
        product={selectedProduct}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        onAddToCart={addToCart}
      />

      <CartDrawer
        open={cartOpen}
        onOpenChange={setCartOpen}
        items={cartItems}
        onIncrease={increaseQuantity}
        onDecrease={decreaseQuantity}
        onRemove={removeItem}
        onCheckout={() =>
          console.log("Checkout — requires authentication (future feature)")
        }
      />
    </div>
  );
}

export default StoreFront;
