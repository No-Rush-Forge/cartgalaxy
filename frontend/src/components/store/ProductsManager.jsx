import { useContext, useEffect, useMemo, useState, useRef } from "react";
import { AuthContext } from "@/context/AuthContext";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  Package,
  X,
  UploadCloud,
  Tags,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/Skeleton";
import Toggle from "@/components/ui/Toggle";
import { ImageUploadHelp } from "@/components/ImageUploadHelp";
import { showConfirmToast } from "@/utils/confirmLogoutToast";
import { sanitizeDecimal } from "@/utils/inputSanitizers";
import axios from "axios";
import toast from "react-hot-toast";

const inputClass =
  "w-full rounded-xl border border-ink/10 bg-transparent px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/35 transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:text-paper dark:placeholder:text-paper/30";

function ProductModal({
  open,
  onOpenChange,
  onSave,
  categories,
  editProduct,
  backendUrl,
  storeId,
  token,
  onImagesChanged,
  maxImages = 3,
}) {
  const [draft, setDraft] = useState({
    name: "",
    price: "",
    original_price: "",
    category_id: "",
    description: "",
    available: true,
    images: [],
  });
  const [imagePreviews, setImagePreviews] = useState([]);
  const isEditing = Boolean(editProduct);
  const [imageItems, setImageItems] = useState([]);
  const [deletingImageId, setDeletingImageId] = useState(null);
  const deletingImageRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [imageHelpOpen, setImageHelpOpen] = useState(false);
  const [imageValidationError, setImageValidationError] = useState("");

  useEffect(() => {
    if (open && categories.length > 0) {
      setDraft((prev) => ({
        ...prev,
        category_id: prev.category_id || categories[0].category_id,
      }));
    }
  }, [open, categories]);

  useEffect(() => {
    if (!open) return;

    setImageValidationError("");
    setImageHelpOpen(false);

    if (editProduct) {
      // Edit mode
      setDraft({
        name: editProduct.name || "",
        price: editProduct.price ?? "",
        original_price: editProduct.original_price ?? "",
        category_id: editProduct.category_id || "",
        description: editProduct.description || "",
        available: editProduct.available ?? true,
        images: [],
      });

      // Load existing images into the combined image list
      setImageItems(
        (editProduct.images || []).map((image) => ({
          type: "existing",
          image,
        })),
      );
    } else {
      // Add mode
      setDraft({
        name: "",
        price: "",
        original_price: "",
        category_id: categories[0]?.category_id || "",
        description: "",
        available: true,
        images: [],
      });

      setImageItems([]);
    }
  }, [open, editProduct]);

  useEffect(() => {
    const previews = draft.images.map((file) => ({
      file,
      url: URL.createObjectURL(file),
    }));

    setImagePreviews(previews);

    return () => {
      previews.forEach((preview) => {
        URL.revokeObjectURL(preview.url);
      });
    };
  }, [draft.images]);

  const update = (key) => (e) =>
    setDraft((prev) => ({ ...prev, [key]: e.target.value }));

  const handleImageChange = (e) => {
    if (savingRef.current || deletingImageRef.current) return;

    const files = Array.from(e.target.files || []);

    if (imageItems.length + files.length > maxImages) {
      toast.error(
        maxImages === 1
          ? "Free Forever plan allows 1 image per product. Upgrade your plan to upload up to 3 images."
          : `You can upload only ${maxImages} images. You have already selected ${imageItems.length}.`,
      );
      e.target.value = "";
      return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    for (const file of files) {
      if (!allowedTypes.includes(file.type)) {
        const msg = "Only JPEG, PNG and WebP images are allowed.";
        toast.error(msg);
        setImageValidationError(msg);
        setImageHelpOpen(true);
        e.target.value = "";
        return;
      }

      if (file.size > 2 * 1024 * 1024) {
        const msg = `${file.name} exceeds the 2 MB size limit.`;
        toast.error(msg);
        setImageValidationError(msg);
        setImageHelpOpen(true);
        e.target.value = "";
        return;
      }
    }

    setImageValidationError("");

    const newItems = files.map((file) => ({
      type: "new",
      file,
    }));

    setImageItems((prev) => [...prev, ...newItems]);

    setDraft((prev) => ({
      ...prev,
      images: [...prev.images, ...files],
    }));

    e.target.value = "";
  };

  const executeRemoveExistingImage = async (imageId) => {
    try {
      deletingImageRef.current = true;
      setDeletingImageId(imageId);

      const response = await axios.delete(
        `${backendUrl}/api/products/${storeId}/${editProduct.id}/images/${imageId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (!response.data.success) {
        throw new Error(response.data.message || "Failed to delete image.");
      }

      const updatedExistingImages = response.data.images || [];

      const updatedImageMap = new Map(
        updatedExistingImages.map((image) => [image.image_id, image]),
      );

      // Update the combined image list
      setImageItems((prev) =>
        prev
          .filter(
            (currentItem) =>
              currentItem.type !== "existing" ||
              currentItem.image.image_id !== imageId,
          )
          .map((currentItem) => {
            if (currentItem.type === "existing") {
              return {
                ...currentItem,
                image:
                  updatedImageMap.get(currentItem.image.image_id) ||
                  currentItem.image,
              };
            }

            return currentItem;
          }),
      );

      toast.success("Image deleted successfully");

      await onImagesChanged?.();
    } catch (error) {
      console.error("Delete product image error:", error);

      toast.error(
        error.response?.data?.message ||
        error.message ||
        "Failed to delete image.",
      );
    } finally {
      deletingImageRef.current = false;
      setDeletingImageId(null);
    }
  };

  const removeImage = (index) => {
    const item = imageItems[index];

    if (!item || savingRef.current || deletingImageId) return;

    // CASE 1: Delete an existing uploaded image
    if (item.type === "existing") {
      const imageId = item.image.image_id;

      showConfirmToast({
        id: `confirm-delete-product-image-${imageId}`,
        title: "Delete product image?",
        warning: "This image will be permanently removed from this product.",
        confirmLabel: "Delete",
        confirmVariant: "danger",
        onConfirm: () => executeRemoveExistingImage(imageId),
      });

      return;
    }

    // CASE 2: Remove a newly selected image locally
    const updatedItems = imageItems.filter((_, i) => i !== index);

    setImageItems(updatedItems);

    setDraft((prev) => ({
      ...prev,
      images: updatedItems
        .filter((currentItem) => currentItem.type === "new")
        .map((currentItem) => currentItem.file),
    }));
  };

  const handleImageDragStart = (e, index) => {
    if (savingRef.current || deletingImageRef.current || deletingImageId) {
      e.preventDefault();
      return;
    }

    e.dataTransfer.setData("text/plain", index.toString());
    e.dataTransfer.effectAllowed = "move";
  };

  const handleImageDrop = (e, targetIndex) => {
    e.preventDefault();

    // Prevent reordering while saving or deleting an image
    if (savingRef.current || deletingImageRef.current || deletingImageId) return;

    const sourceIndex = Number(e.dataTransfer.getData("text/plain"));

    if (
      Number.isNaN(sourceIndex) ||
      sourceIndex === targetIndex ||
      sourceIndex < 0 ||
      sourceIndex >= imageItems.length
    ) {
      return;
    }

    const updatedItems = [...imageItems];

    const [movedItem] = updatedItems.splice(sourceIndex, 1);

    updatedItems.splice(targetIndex, 0, movedItem);

    setImageItems(updatedItems);

    setDraft((prev) => ({
      ...prev,
      images: updatedItems
        .filter((item) => item.type === "new")
        .map((item) => item.file),
    }));
  };

  const handleImageDragOver = (e) => {
    e.preventDefault();

    if (savingRef.current || deletingImageRef.current || deletingImageId) {
      e.dataTransfer.dropEffect = "none";
      return;
    }

    e.dataTransfer.dropEffect = "move";
  };

  const handleSave = async () => {
    if (savingRef.current) return;

    if (deletingImageRef.current) {
      toast.error("Please wait until image deletion finishes.");
      return;
    }

    if (isEditing && editProduct) {
      const origImages = Array.isArray(editProduct.images) ? editProduct.images : [];
      const sameImageCount = imageItems.length === origImages.length;
      const sameImages =
        sameImageCount &&
        imageItems.every(
          (item, idx) =>
            item.type === "existing" &&
            item.image?.image_id === origImages[idx]?.image_id
        );
      const origOriginalPrice =
        editProduct.original_price != null ? String(editProduct.original_price) : "";

      const hasProductChanges =
        (draft.name || "").trim() !== (editProduct.name || "").trim() ||
        String(draft.price ?? "") !== String(editProduct.price ?? "") ||
        String(draft.original_price ?? "") !== origOriginalPrice ||
        String(draft.category_id ?? "") !== String(editProduct.category_id ?? "") ||
        (draft.description || "").trim() !== (editProduct.description || "").trim() ||
        Boolean(draft.available) !== Boolean(editProduct.available) ||
        !sameImages;

      if (!hasProductChanges) {
        toast("No changes to update.");
        return;
      }
    }

    const orderedNewFiles = imageItems
      .filter((item) => item.type === "new")
      .map((item) => item.file);

    savingRef.current = true;
    setSaving(true);

    try {
      const success = await onSave?.(
        {
          ...draft,
          images: orderedNewFiles,
        },
        imageItems,
      );

      if (success) {
        onOpenChange(false);

        setDraft({
          name: "",
          price: "",
          category_id: categories[0]?.category_id || "",
          description: "",
          available: true,
          images: [],
        });
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && savingRef.current) {
          return;
        }

        if (!nextOpen && deletingImageRef.current) {
          toast.error("Please wait until image deletion finishes.");
          return;
        }

        onOpenChange(nextOpen);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          onPointerDownOutside={(e) => {
            if (
              e.target?.closest?.("[data-confirm-toast='true']") ||
              document.querySelector("[data-confirm-toast='true']")
            ) {
              e.preventDefault();
            }
          }}
          onInteractOutside={(e) => {
            if (
              e.target?.closest?.("[data-confirm-toast='true']") ||
              document.querySelector("[data-confirm-toast='true']")
            ) {
              e.preventDefault();
            }
          }}
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[88dvh] w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-3xl border border-ink/8 bg-paper shadow-2xl data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 dark:border-paper/10 dark:bg-night-card"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-ink/8 px-4 py-4 dark:border-paper/10 sm:px-6">
            <Dialog.Title className="font-display text-lg font-semibold text-ink dark:text-paper">
              {isEditing ? "Edit Product" : "Add Product"}
            </Dialog.Title>
            <Dialog.Close
              disabled={saving}
              className="rounded-full p-1.5 text-ink/60 hover:bg-ink/5 disabled:opacity-40 dark:text-paper/60 dark:hover:bg-paper/10"
            >
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
            <fieldset
              disabled={saving}
              className="space-y-4 disabled:pointer-events-none disabled:opacity-70"
            >
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50">
                  Product Images
                </label>

                <span className="text-xs font-medium text-ink/45 dark:text-paper/45">
                  {imageItems.length}/{maxImages} selected
                </span>
              </div>

              {/* Combined Product Images */}
              {imageItems.length > 0 && (
                <div className="mb-3 mt-2">
                  <p className="mb-2 text-xs text-ink/50 dark:text-paper/50">
                    Drag images to change their order. The first image will be
                    the primary image.
                  </p>

                  <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                    {imageItems.map((item, index) => {
                      const imageUrl =
                        item.type === "existing"
                          ? item.image.image_url
                          : imagePreviews.find(
                            (preview) => preview.file === item.file,
                          )?.url;

                      const imageName =
                        item.type === "existing"
                          ? item.image.original_filename || "Existing image"
                          : item.file.name;

                      return (
                        <div
                          key={
                            item.type === "existing"
                              ? item.image.image_id
                              : `${item.file.name}-${item.file.lastModified}-${index}`
                          } draggable={!deletingImageId && !saving} onDragStart={(e) => handleImageDragStart(e, index)} onDragOver={handleImageDragOver} onDrop={(e) => handleImageDrop(e, index)}
                          className="group relative cursor-grab overflow-hidden rounded-xl border border-ink/10 transition hover:border-teal-500 active:cursor-grabbing dark:border-paper/10"
                        >
                          {imageUrl && (
                            <img
                              src={imageUrl}
                              alt={`Product image ${index + 1}`}
                              className="h-20 w-full object-cover"
                            />
                          )}

                          {index === 0 ? (
                            <span className="absolute left-1.5 top-1.5 rounded-md bg-teal-600/75 px-2 py-0.5 text-[10px] font-semibold text-white/90 backdrop-blur-[2px]">
                              Primary
                            </span>
                          ) : (
                            <span className="absolute left-1.5 top-1.5 rounded-md bg-black/45 px-2 py-0.5 text-[10px] font-semibold text-white/85 backdrop-blur-[2px]">
                              Image {index + 1}
                            </span>
                          )}

                          <button
                            type="button"
                            disabled={saving || Boolean(deletingImageId)}
                            onClick={() => removeImage(index)}
                            className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white transition hover:bg-red-500"
                            aria-label={`Remove image ${index + 1}`}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>

                          <div className="bg-paper px-2 py-1.5 dark:bg-night-card">
                            <p className="truncate text-[10px] text-ink/60 dark:text-paper/60">
                              {imageName}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Upload Area */}
              {imageItems.length < maxImages && !deletingImageId && (
                <label className="group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-ink/15 bg-ink/[0.02] px-4 py-3.5 text-center transition hover:border-teal-500/60 hover:bg-teal-500/[0.04] dark:border-paper/15 dark:bg-paper/[0.03] dark:hover:border-teal-400/60">
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple={maxImages > 1} onChange={handleImageChange} className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />

                  <div className="mb-1.5 flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 transition group-hover:scale-110 dark:text-teal-400">
                    <UploadCloud className="h-5 w-5" />
                  </div>

                  <p className="text-sm font-semibold text-ink dark:text-paper">
                    Click to upload {maxImages === 1 ? "image" : "images"}
                  </p>

                  <p className="mt-0.5 text-[11px] text-ink/45 dark:text-paper/45">
                    JPEG, PNG or WebP · Max {maxImages} image{maxImages === 1 ? "" : "s"} · 2 MB each
                  </p>
                </label>
              )}

              {imageItems.length >= maxImages && (
                <p className="mt-2 text-xs font-medium text-teal-600 dark:text-teal-400">
                  Maximum image limit reached.
                </p>
              )}

              <ImageUploadHelp
                preset="product"
                open={imageHelpOpen}
                onOpenChange={setImageHelpOpen}
                validationError={imageValidationError}
                onClearError={() => setImageValidationError("")}
                className="mt-2.5"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50">
                Product Name <span className="text-teal-500">*</span>
              </label>
              <input
                className={inputClass}
                maxLength={100}
                value={draft.name}
                onChange={update("name")}
                placeholder="Product name"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50">
                  Selling Price <span className="text-teal-500">*</span>
                </label>
                <input
                  className={inputClass}
                  type="text"
                  inputMode="decimal"
                  maxLength={11}
                  value={draft.price}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      price: sanitizeDecimal(e.target.value, 8, 2),
                    }))
                  }
                  placeholder="0"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50">
                  Original / MRP Price (Optional)
                </label>
                <input
                  className={inputClass}
                  type="text"
                  inputMode="decimal"
                  maxLength={11}
                  value={draft.original_price}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      original_price: sanitizeDecimal(e.target.value, 8, 2),
                    }))
                  }
                  placeholder="Shows % OFF badge"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50">
                  Category <span className="text-teal-500">*</span>
                </label>
                <div
                  onClick={() => {
                    if (categories.length === 0) {
                      toast.error(
                        "Please create a category first using Manage Categories.",
                      );
                    }
                  }}
                  className={categories.length === 0 ? "cursor-pointer" : ""}
                >
                  <select
                    className={`${inputClass} ${
                      categories.length === 0
                        ? "pointer-events-none opacity-60"
                        : ""
                    }`}
                    value={draft.category_id}
                    onChange={update("category_id")}
                    disabled={categories.length === 0}
                  >
                    <option value="">
                      {categories.length === 0
                        ? "No categories available — create a category first"
                        : "Select Category"}
                    </option>

                    {categories.map((c) => (
                      <option key={c.category_id} value={c.category_id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                {categories.length === 0 && (
                  <p className="mt-1.5 text-xs text-amber-600 dark:text-amber-400">
                    No categories yet. Please create a category first from{" "}
                    <span className="font-semibold">Manage Categories</span>.
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50">
                Description
              </label>
              <textarea
                className={`${inputClass} min-h-[80px] resize-y`}
                maxLength={1500}
                value={draft.description}
                onChange={update("description")}
                placeholder="Short product description"
              />
            </div>

            <Toggle
              checked={draft.available}
              onChange={(val) =>
                setDraft((prev) => ({ ...prev, available: val }))
              }
              label="Available for purchase"
            />
            </fieldset>
          </div>

          <div className="flex shrink-0 gap-3 border-t border-ink/8 px-4 py-4 dark:border-paper/10 sm:px-6">
            <Button
              className="flex-1"
              onClick={handleSave}
              disabled={saving || Boolean(deletingImageId)}
            >
              {saving
                ? isEditing
                  ? "Updating Product..."
                  : "Saving Product..."
                : isEditing
                  ? "Update Product"
                  : "Save Product"}
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              disabled={saving || Boolean(deletingImageId)}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function CategoryManagementModal({
  open,
  onOpenChange,
  categories,
  onDelete,
  onSave,
  saving,
  deletingCategoryId,
}) {
  const [showForm, setShowForm] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryName, setCategoryName] = useState("");
  const [categoryDescription, setCategoryDescription] = useState("");
  const [categoryIsActive, setCategoryIsActive] = useState(true);

  const resetForm = () => {
    setShowForm(false);
    setEditingCategory(null);
    setCategoryName("");
    setCategoryDescription("");
    setCategoryIsActive(true);
  };

  const handleClose = () => {
    resetForm();
    onOpenChange(false);
  };

  const handleAddClick = () => {
    resetForm();
    setShowForm(true);
  };

  const handleEditClick = (category) => {
    setEditingCategory(category);
    setCategoryName(category.name || "");
    setCategoryDescription(category.description || "");
    setCategoryIsActive(category.is_active ?? true);
    setShowForm(true);
  };

  const handleSubmitCategory = async () => {
    if (saving) return;
    if (!categoryName.trim()) {
      toast.error("Category name is required.");
      return;
    }

    if (editingCategory) {
      const hasCategoryChanges =
        categoryName.trim() !== (editingCategory.name || "").trim() ||
        categoryDescription.trim() !== (editingCategory.description || "").trim() ||
        Boolean(categoryIsActive) !== Boolean(editingCategory.is_active ?? true);

      if (!hasCategoryChanges) {
        toast("No changes to update.");
        return;
      }
    }

    const success = await onSave?.({
      name: categoryName.trim(),
      description: categoryDescription.trim(),
      is_active: categoryIsActive,
      category_id: editingCategory?.category_id,
    });

    if (success) {
      resetForm();
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && saving) return;

        if (!nextOpen) {
          resetForm();
        }

        onOpenChange(nextOpen);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />

        <Dialog.Content
          onPointerDownOutside={(e) => {
            if (
              e.target?.closest?.("[data-confirm-toast='true']") ||
              document.querySelector("[data-confirm-toast='true']")
            ) {
              e.preventDefault();
            }
          }}
          onInteractOutside={(e) => {
            if (
              e.target?.closest?.("[data-confirm-toast='true']") ||
              document.querySelector("[data-confirm-toast='true']")
            ) {
              e.preventDefault();
            }
          }}
          className="fixed left-1/2 top-1/2 z-50 max-h-[85dvh] w-[92vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border border-ink/8 bg-paper p-4 shadow-2xl dark:border-paper/10 dark:bg-night-card sm:p-6"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <Dialog.Title className="font-display text-lg font-semibold text-ink dark:text-paper">
                Manage Categories
              </Dialog.Title>

              <p className="mt-1 text-xs text-ink/50 dark:text-paper/50">
                Add and manage your store product categories.
              </p>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => {
                if (showForm) {
                  resetForm();
                } else {
                  handleClose();
                }
              }}
              className="rounded-full p-1.5 text-ink/60 hover:bg-ink/5 dark:text-paper/60 dark:hover:bg-paper/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!showForm ? (
            <>
              <div className="mt-6 flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-ink dark:text-paper">
                  Categories ({categories.length})
                </p>

                <Button onClick={handleAddClick}>
                  <Plus className="h-4 w-4" />
                  Add Category
                </Button>
              </div>

              <div className="mt-4 space-y-3">
                {categories.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-ink/15 px-4 py-10 text-center dark:border-paper/15">
                    <Tags className="mx-auto h-8 w-8 text-ink/30 dark:text-paper/30" />

                    <p className="mt-3 text-sm font-medium text-ink dark:text-paper">
                      No categories found
                    </p>

                    <p className="mt-1 text-xs text-ink/50 dark:text-paper/50">
                      Add your first category to organize your products.
                    </p>
                  </div>
                ) : (
                  categories.map((category) => (
                    <div
                      key={category.category_id}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-ink/10 p-4 dark:border-paper/10 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink dark:text-paper">
                          {category.name}
                        </p>

                        <p className="mt-1 break-words text-xs text-ink/50 dark:text-paper/50">
                          {category.description || "No description"}
                        </p>

                        <span
                          className={`mt-2 inline-block rounded-full px-2.5 py-1 text-[10px] font-semibold ${category.is_active
                            ? "bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-300"
                            : "bg-ink/5 text-ink/50 dark:bg-paper/10 dark:text-paper/50"
                            }`}
                        >
                          {category.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="hover:border-red-400/40 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
                          disabled={deletingCategoryId === category.category_id}
                          onClick={() => onDelete?.(category)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {deletingCategoryId === category.category_id ? "Deleting..." : "Delete"}
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditClick(category)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <>
              <div className="mt-6">
                <p className="text-sm font-semibold text-ink dark:text-paper">
                  {editingCategory ? "Edit Category" : "Add New Category"}
                </p>

                <div className="mt-4 space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50">
                      Category Name <span className="text-teal-500">*</span>
                    </label>

                    <input
                      className={inputClass}
                      maxLength={50}
                      value={categoryName}
                      onChange={(e) => setCategoryName(e.target.value)}
                      placeholder="Enter category name"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50">
                      Description
                    </label>

                    <textarea
                      className={`${inputClass} min-h-[90px] resize-y`}
                      maxLength={500}
                      value={categoryDescription}
                      onChange={(e) => setCategoryDescription(e.target.value)}
                      placeholder="Enter category description"
                    />
                  </div>

                  <div className="rounded-xl border border-ink/10 p-4 dark:border-paper/10">
                    <Toggle
                      checked={categoryIsActive}
                      onChange={setCategoryIsActive}
                      label="Category Active"
                    />

                    <p className="mt-2 text-xs text-ink/45 dark:text-paper/45">
                      Inactive categories cannot be assigned to new products.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 gap-3 border-t border-ink/8 px-4 py-4 dark:border-paper/10 sm:px-6">
                <Button
                  variant="outline"
                  className="flex-1"
                  disabled={saving}
                  onClick={resetForm}
                >
                  Back
                </Button>

                <Button
                  className="flex-1"
                  disabled={!categoryName.trim() || saving}
                  onClick={handleSubmitCategory}
                >
                  {saving
                    ? "Saving..."
                    : editingCategory
                      ? "Update Category"
                      : "Save Category"}
                </Button>
              </div>
            </>
          )}

          <div className="mt-6 flex justify-end">
            <Button
              variant="outline"
              disabled={saving}
              onClick={handleClose}
            >
              Close
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ProductsManager({ storeId, backendUrl, token, openCategoriesTrigger = 0 }) {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [managedCategories, setManagedCategories] = useState([]);
  const [categorySaving, setCategorySaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [availability, setAvailability] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const { subscription, fetchSubscriptionData } = useContext(AuthContext);
  const [deletingProductId, setDeletingProductId] = useState(null);
  const [deletingCategoryId, setDeletingCategoryId] = useState(null);
  const [togglingProductId, setTogglingProductId] = useState(null);
  const maxImagesPerProduct = Number(subscription?.maxImagesPerProduct || 3);

  useEffect(() => {
    if (openCategoriesTrigger > 0) {
      setCategoryModalOpen(true);
      fetchManagedCategories();
    }
  }, [openCategoriesTrigger]);

  useEffect(() => {
    if (!backendUrl || !token || subscription) return;
    fetchSubscriptionData?.();
  }, [backendUrl, token, subscription, fetchSubscriptionData]);

  const fetchProducts = async ({ silent = false } = {}) => {
    if (!storeId || !backendUrl || !token) return;

    try {
      if (!silent) {
        setLoading(true);
      }
      setError("");

      const { data } = await axios.get(`${backendUrl}/api/products/${storeId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const formattedProducts = (data.products || []).map((product) => ({
        id: product.product_id,
        name: product.name,
        price: Number(product.price) || 0,
        original_price:
          product.original_price != null ? Number(product.original_price) : null,
        category: product.category_name || "Uncategorized",
        category_id: product.category_id,
        available: product.is_available,
        status: product.status || "Draft",
        description: product.description || "",
        images: product.images || [],
      }));

      setProducts(formattedProducts);
    } catch (err) {
      console.error("Fetch products error:", err);
      setError(
        err.response?.data?.message || err.message || "Unable to load products"
      );
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  };

  const fetchCategories = async () => {
    if (!storeId || !backendUrl || !token) return;

    try {
      setCategoriesLoading(true);

      const { data } = await axios.get(
        `${backendUrl}/api/products/${storeId}/categories`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      setCategories(data.categories || []);

      console.log("Categories loaded:", data.categories);
    } catch (err) {
      console.error("Fetch categories error:", err);
    } finally {
      setCategoriesLoading(false);
    }
  };


  const fetchManagedCategories = async () => {
    if (!storeId || !backendUrl || !token) return;

    try {
      const { data } = await axios.get(
        `${backendUrl}/api/products/${storeId}/categories/manage`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!data.success) {
        throw new Error(
          data.message || "Failed to fetch categories."
        );
      }

      setManagedCategories(data.categories || []);
    } catch (error) {
      console.error("Fetch managed categories error:", error);
      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Failed to fetch categories."
      );
    }
  };



  const handleSoftDeleteCategory = async (categoryToDelete) => {
    if (!storeId || !backendUrl || !token) {
      toast.error("Store information is missing.");
      return;
    }

    const assignedCount = products.filter(
      (p) => p.category_id === categoryToDelete.category_id,
    ).length;

    if (assignedCount > 0) {
      toast.error(
        `Cannot delete "${categoryToDelete.name}" because ${assignedCount} product(s) are assigned to it. Reassign or remove those products first.`,
      );
      return;
    }

    showConfirmToast({
      id: `confirm-delete-category-${categoryToDelete.category_id}`,
      title: `Delete "${categoryToDelete.name}"?`,
      warning:
        "This will permanently delete this category from your store. This action cannot be undone.",
      confirmLabel: "Delete",
      onConfirm: async () => {
        try {
          setDeletingCategoryId(categoryToDelete.category_id);
          const { data } = await axios.delete(
            `${backendUrl}/api/products/${storeId}/categories/${categoryToDelete.category_id}`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            },
          );

          if (!data.success) {
            throw new Error(
              data.message || "Failed to delete category.",
            );
          }

          if (category === categoryToDelete.category_id) {
            setCategory("All");
          }

          toast.success(data.message || "Category deleted successfully.");

          await Promise.all([
            fetchManagedCategories(),
            fetchCategories(),
            fetchProducts({ silent: true }),
          ]);
        } catch (error) {
          console.error("Category deletion error:", error);
          toast.error(
            error.response?.data?.message ||
              error.message ||
              "Failed to delete category.",
          );
        } finally {
          setDeletingCategoryId(null);
        }
      },
    });
  };


  const handleSaveCategory = async (categoryData) => {
    if (!storeId || !backendUrl || !token) {
      toast.error("Store information is missing.");
      return false;
    }

    const isEditing = Boolean(categoryData.category_id);

    try {
      setCategorySaving(true);

      const url = isEditing
        ? `${backendUrl}/api/products/${storeId}/categories/${categoryData.category_id}`
        : `${backendUrl}/api/products/${storeId}/categories`;

      const { data } = await axios({
        method: isEditing ? "put" : "post",
        url,
        headers: {
          Authorization: `Bearer ${token}`,
        },
        data: {
          name: categoryData.name,
          description: categoryData.description,
          is_active: categoryData.is_active,
        },
      });

      if (!data.success) {
        throw new Error(
          data.message ||
          `Failed to ${isEditing ? "update" : "create"} category.`,
        );
      }

      toast.success(
        data.message ||
        `Category ${isEditing ? "updated" : "created"} successfully.`,
      );

      // Refresh both category lists
      await Promise.all([fetchManagedCategories(), fetchCategories()]);

      return true;
    } catch (error) {
      console.error("Save category error:", error);

      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Failed to save category.",
      );

      return false;
    } finally {
      setCategorySaving(false);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, [storeId, backendUrl, token]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesSearch = !term || p.name.toLowerCase().includes(term);
      const matchesCategory = category === "All" || p.category_id === category;
      const matchesAvailability =
        availability === "All" ||
        (availability === "Available" && p.available) ||
        (availability === "Unavailable" && !p.available);
      return matchesSearch && matchesCategory && matchesAvailability;
    });
  }, [products, search, category, availability]);

  const handleAdd = async (draft) => {
    if (!draft.name.trim()) {
      toast.error("Please enter product name.");
      return false;
    }

    const numericPrice = Number(draft.price);
    if (
      draft.price === "" ||
      draft.price === null ||
      draft.price === undefined ||
      Number.isNaN(numericPrice) ||
      numericPrice < 0
    ) {
      toast.error("Please enter a valid product price.");
      return false;
    }

    if (!draft.category_id) {
      toast.error("Please select a category.");
      return false;
    }

    try {
      const formData = new FormData();

      formData.append("name", draft.name.trim());
      formData.append("price", draft.price);
      if (draft.original_price !== "" && draft.original_price !== null) {
        formData.append("original_price", draft.original_price);
      }
      formData.append("category_id", draft.category_id);
      formData.append("description", draft.description || "");
      formData.append("is_available", String(draft.available));
      formData.append("status", "Draft");

      // Attach selected product images
      draft.images.forEach((image) => {
        formData.append("images", image);
      });

      await axios.post(`${backendUrl}/api/products/${storeId}`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      await fetchProducts({ silent: true });

      toast.success("Product created successfully!");

      return true;
    } catch (err) {
      console.error("Create product error:", err);
      toast.error(
        err.response?.data?.message ||
          err.message ||
          "Unable to create product."
      );
      return false;
    }
  };

  const handleUpdate = async (draft, imageItems = []) => {
    if (!editingProduct?.id) {
      toast.error("Product not found");
      return false;
    }

    const numericPrice = Number(draft.price);
    if (
      !draft.name.trim() ||
      draft.price === "" ||
      draft.price === null ||
      draft.price === undefined ||
      Number.isNaN(numericPrice) ||
      numericPrice < 0 ||
      !draft.category_id
    ) {
      toast.error("Please fill all required fields");
      return false;
    }

    try {
      // STEP 1: Update product details
      const response = await axios.put(
        `${backendUrl}/api/products/${storeId}/${editingProduct.id}`,
        {
          name: draft.name.trim(),
          price: Number(draft.price),
          original_price:
            draft.original_price === "" || draft.original_price === null
              ? null
              : Number(draft.original_price),
          category_id: draft.category_id,
          description: draft.description || "",
          is_available: draft.available,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (!response.data.success) {
        throw new Error(response.data.message || "Failed to update product");
      }

      // STEP 2: Separate existing images and newly selected files
      const existingImageIds = new Set(
        imageItems
          .filter((item) => item.type === "existing")
          .map((item) => item.image.image_id),
      );

      const newFiles = imageItems
        .filter((item) => item.type === "new")
        .map((item) => item.file);

      let newlyUploadedImages = [];

      // STEP 3: Upload newly selected images
      if (newFiles.length > 0) {
        const formData = new FormData();

        newFiles.forEach((file) => {
          formData.append("images", file);
        });

        const uploadResponse = await axios.post(
          `${backendUrl}/api/products/${storeId}/${editingProduct.id}/images`,
          formData,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        if (!uploadResponse.data.success) {
          throw new Error(uploadResponse.data.message || "Image upload failed");
        }

        // Get only the newly uploaded images
        newlyUploadedImages = (uploadResponse.data.images || [])
          .filter((image) => !existingImageIds.has(image.image_id))
          .sort((a, b) => a.display_order - b.display_order);

        if (newlyUploadedImages.length !== newFiles.length) {
          throw new Error("Could not identify all newly uploaded images.");
        }
      }

      // STEP 4: Build the final image order
      let newImageIndex = 0;

      const orderedImageIds = imageItems.map((item) => {
        if (item.type === "existing") {
          return item.image.image_id;
        }

        const uploadedImage = newlyUploadedImages[newImageIndex];

        newImageIndex++;

        return uploadedImage.image_id;
      });

      // STEP 5: Save the image order and primary image
      if (orderedImageIds.length > 0) {
        const reorderResponse = await axios.patch(
          `${backendUrl}/api/products/${storeId}/${editingProduct.id}/images/reorder`,
          {
            imageIds: orderedImageIds,
          },
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        if (!reorderResponse.data.success) {
          throw new Error(
            reorderResponse.data.message || "Failed to save image order",
          );
        }
      }

      // STEP 6: Refresh products
      await fetchProducts({ silent: true });

      toast.success("Product updated successfully");

      return true;
    } catch (error) {
      console.error("Update product error:", error);

      toast.error(
        error.response?.data?.message ||
        error.message ||
        "Failed to update product",
      );

      return false;
    }
  };

  const executeDeleteProduct = async (id) => {
    try {
      setDeletingProductId(id);

      const response = await axios.delete(
        `${backendUrl}/api/products/${storeId}/${id}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (response.data.success === false) {
        throw new Error(response.data.message || "Failed to delete product.");
      }

      await fetchProducts({ silent: true });

      toast.success("Product deleted successfully.");
    } catch (error) {
      console.error("Delete product error:", error);

      toast.error(
        error.response?.data?.message ||
        error.message ||
        "Unable to delete product.",
      );
    } finally {
      setDeletingProductId(null);
    }
  };

  const handleDelete = (id) => {
    if (deletingProductId) return;

    const product = products.find((p) => p.id === id);

    if (!product) {
      toast.error("Product not found.");
      return;
    }

    showConfirmToast({
      id: `confirm-delete-product-${id}`,
      title: `Delete "${product.name}"?`,
      warning: "This product and its details will be permanently deleted.",
      confirmLabel: "Delete",
      confirmVariant: "danger",
      onConfirm: () => executeDeleteProduct(id),
    });
  };

  const handleTogglePublish = async (product) => {
    if (!product?.id) {
      toast.error("Product not found.");
      return;
    }

    const newStatus =
      product.status === "Published" ? "Draft" : "Published";

    if (
      newStatus === "Published" &&
      (!Array.isArray(product.images) || product.images.length === 0)
    ) {
      toast.error("Please upload at least one product image before publishing.");
      return;
    }

    try {
      setTogglingProductId(product.id);
      const response = await axios.put(
        `${backendUrl}/api/products/${storeId}/${product.id}`,
        {
          status: newStatus,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Unable to update product status."
        );
      }

      toast.success(
        newStatus === "Published"
          ? "Product published successfully!"
          : "Product unpublished successfully!"
      );

      await fetchProducts({ silent: true });
    } catch (error) {
      console.error("Product publishing error:", error);

      toast.error(
        error.response?.data?.message ||
        error.message ||
        "Failed to update product status."
      );
    } finally {
      setTogglingProductId(null);
    }
  };


  return (
    <div className="space-y-6">
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35 dark:text-paper/35" />
            <input type="search" maxLength={100} className={`${inputClass} pl-10`} placeholder="Search products…" value={search} onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className={`${inputClass} w-full sm:w-auto`}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            disabled={categoriesLoading}
          >
            <option value="All">
              {categoriesLoading ? "Loading categories..." : "All Categories"}
            </option>

            {categories.map((c) => (
              <option key={c.category_id} value={c.category_id}>
                {c.name}
              </option>
            ))}
          </select>
          <select className={`${inputClass} w-full sm:w-auto`} value={availability} onChange={(e) => setAvailability(e.target.value)}
          >
            {["All", "Available", "Unavailable"].map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <Button
            className="w-full sm:w-auto"
            onClick={() => {
              setEditingProduct(null); setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Product
          </Button>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-ink/8 pt-2.5 text-xs dark:border-paper/10">
          <span className="text-ink-light dark:text-paper/55">
            {loading
              ? "Loading products..."
              : filtered.length === products.length
                ? `${products.length} product${products.length === 1 ? "" : "s"}`
                : `Showing ${filtered.length} of ${products.length} product${products.length === 1 ? "" : "s"}`}
          </span>
          {subscription && (
            <span className="font-mono text-ink-light dark:text-paper/55">
              {products.length} / {Number(subscription.effectiveProductLimit ?? subscription.product_limit ?? 10)} used
            </span>
          )}
        </div>
      </Card>
      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <Card key={n} className="overflow-hidden p-4">
              <Skeleton className="h-36 w-full rounded-xl" />
              <Skeleton className="mt-4 h-4 w-2/3" />
              <Skeleton className="mt-2 h-4 w-1/4" />
              <div className="mt-4 flex gap-2">
                <Skeleton className="h-8 flex-1 rounded-xl" />
                <Skeleton className="h-8 flex-1 rounded-xl" />
                <Skeleton className="h-8 flex-1 rounded-xl" />
              </div>
            </Card>
          ))}
        </div>
      ) : error ? (
        <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <p className="text-sm text-red-500">{error}</p>
          <Button variant="outline" onClick={fetchProducts}>
            Try Again
          </Button>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <Package
            className="h-8 w-8 text-ink/25 dark:text-paper/25"
            strokeWidth={1.5}
          />
          <p className="text-sm text-ink-light dark:text-paper/60">
            No products match your filters.
          </p>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((product) => (
            <Card
              key={product.id}
              className="group overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:border-teal-500/30 hover:shadow-xl hover:shadow-teal-900/10"
            >
              <div className="flex h-36 items-center justify-center overflow-hidden bg-teal-50 dark:bg-teal-500/10">
                {product.images?.length > 0 ? (
                  <img
                    src={
                      product.images.find((image) => image.is_primary)
                        ?.image_url || product.images[0].image_url
                    }
                    alt={product.name}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Package
                    className="h-9 w-9 text-teal-400 dark:text-teal-100/50"
                    strokeWidth={1.5}
                  />
                )}
              </div>
              <div className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="min-w-0 break-words font-display text-base font-semibold leading-snug text-ink dark:text-paper">
                    {product.name}
                  </h3>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${product.available
                      ? "bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-100"
                      : "bg-ink/5 text-ink/45 dark:bg-paper/10 dark:text-paper/45"
                      }`}
                  >
                    {product.available ? "Available" : "Unavailable"}
                  </span>
                </div>
                <p className="mt-1.5 font-mono text-lg font-semibold text-ink dark:text-paper">
                  ₹{product.price.toLocaleString("en-IN")}
                </p>
                <span className="mt-2 inline-block max-w-full truncate rounded-full bg-gold-100 px-2.5 py-0.5 text-[11px] font-semibold text-gold-600 dark:bg-gold-500/10 dark:text-gold-400">
                  {product.category}
                </span>
                <div className="mt-4 flex flex-wrap gap-2">
  {/* Publish / Unpublish */}
  <Button
    variant="outline"
    size="sm"
    className={`flex-1 ${
      product.status === "Published"
        ? "border-amber-400/40 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-500/10"
        : "border-teal-400/40 text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-500/10"
    }`}
    disabled={togglingProductId === product.id}
    onClick={() => handleTogglePublish(product)}
  >
    {togglingProductId === product.id
      ? "Updating..."
      : product.status === "Published"
        ? "Unpublish"
        : "Publish"}
  </Button>

  {/* Edit */}
  <Button
    variant="outline"
    size="sm"
    className="flex-1"
    onClick={() => {
      setEditingProduct(product);
      setModalOpen(true);
    }}
  >
    <Pencil className="h-3.5 w-3.5" /> Edit
  </Button>

  {/* Delete */}
  <Button
    variant="outline"
    size="sm"
    className="flex-1 hover:border-red-400/40 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
    disabled={deletingProductId === product.id}
    onClick={() => handleDelete(product.id)}
  >
    <Trash2 className="h-3.5 w-3.5" />
    {deletingProductId === product.id
      ? "Deleting..."
      : "Delete"}
  </Button>
</div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <ProductModal
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);

          if (!open) {
            setEditingProduct(null);
          }
        }} onSave={editingProduct ? handleUpdate : handleAdd} categories={categories} editProduct={editingProduct} backendUrl={backendUrl} storeId={storeId} token={token} onImagesChanged={() => fetchProducts({ silent: true })} maxImages={maxImagesPerProduct}
      />
      <CategoryManagementModal open={categoryModalOpen} onOpenChange={setCategoryModalOpen} categories={managedCategories} onDelete={handleSoftDeleteCategory} onSave={handleSaveCategory} saving={categorySaving} deletingCategoryId={deletingCategoryId}
      />
    </div>
  );
}
