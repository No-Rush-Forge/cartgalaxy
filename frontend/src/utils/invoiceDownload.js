function formatMoney(amount, currency = "INR") {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 2,
    }).format(Number(amount || 0));
  } catch {
    return `${currency || "INR"} ${Number(amount || 0).toFixed(2)}`;
  }
}

function formatFullDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
}

function slugify(value, fallback = "store") {
  const s = String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return s || fallback;
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text || "").split(/\s+/);
  const lines = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [""];
}

function buildPdfFromJpeg(jpegBytes, imgWidth, imgHeight) {
  const encoder = new TextEncoder();
  const chunks = [];
  const offsets = [0];
  let byteLength = 0;

  const pushBytes = (bytes) => {
    chunks.push(bytes);
    byteLength += bytes.length;
  };
  const pushStr = (str) => pushBytes(encoder.encode(str));

  pushStr("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");

  const startObj = (id) => {
    offsets[id] = byteLength;
    pushStr(`${id} 0 obj\n`);
  };
  const endObj = () => pushStr("\nendobj\n");

  startObj(1);
  pushStr("<< /Type /Catalog /Pages 2 0 R >>");
  endObj();

  startObj(2);
  pushStr("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  endObj();

  startObj(3);
  pushStr(
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>"
  );
  endObj();

  startObj(4);
  pushStr(
    `<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr("\nendstream");
  endObj();

  const contentStream = "q 595 0 0 842 0 0 cm /Im0 Do Q";
  startObj(5);
  pushStr(
    `<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream`
  );
  endObj();

  const xrefOffset = byteLength;
  pushStr("xref\n0 6\n0000000000 65535 f \n");
  for (let i = 1; i <= 5; i += 1) {
    pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`
  );

  const total = new Uint8Array(byteLength);
  let pos = 0;
  for (const chunk of chunks) {
    total.set(chunk, pos);
    pos += chunk.length;
  }
  return total;
}

export function downloadOrderInvoice({ order, items = [], store = null }) {
  if (!order) return;

  const WIDTH = 1240;
  const HEIGHT = 1754;
  const PAD = 84;
  const RIGHT = WIDTH - PAD;

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");

  // White background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const currency = order.currency || store?.currency || "INR";
  const storeName = store?.business_name || order.store_name || "Store";
  const storePhone = store?.phone || "";
  const storeEmail = store?.email || "";
  const storeAddress = [
    store?.address,
    store?.city,
    store?.state,
    store?.postal_code,
    store?.country,
  ]
    .filter(Boolean)
    .join(", ");

  const deliveryAddress = [
    order.delivery_address,
    order.delivery_city,
    order.delivery_state,
    order.delivery_postal_code,
    order.delivery_country,
  ]
    .filter(Boolean)
    .join(", ");

  let y = 96;

  // Header - Store Info (left)
  ctx.fillStyle = "#111827";
  ctx.font = "bold 38px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.fillText(storeName, PAD, y);

  // Header - Invoice Meta (right)
  ctx.textAlign = "right";
  ctx.fillStyle = "#0d9488";
  ctx.font = "bold 20px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.fillText("ORDER INVOICE", RIGHT, y - 10);

  ctx.fillStyle = "#111827";
  ctx.font = "bold 26px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.fillText(String(order.order_number || ""), RIGHT, y + 24);

  ctx.fillStyle = "#6b7280";
  ctx.font = "20px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.fillText(`Date: ${formatFullDate(order.created_at || new Date())}`, RIGHT, y + 54);
  ctx.fillText(
    `Status: ${String(order.status || "Pending").replace(/^\w/, (c) => c.toUpperCase())}`,
    RIGHT,
    y + 82
  );

  // Store contact lines (left)
  ctx.textAlign = "left";
  let leftY = y + 36;
  ctx.fillStyle = "#6b7280";
  ctx.font = "20px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  if (storeAddress) {
    for (const line of wrapText(ctx, storeAddress, 620)) {
      ctx.fillText(line, PAD, leftY);
      leftY += 28;
    }
  }
  if (storePhone) {
    ctx.fillText(`Phone: ${storePhone}`, PAD, leftY);
    leftY += 28;
  }
  if (storeEmail) {
    ctx.fillText(`Email: ${storeEmail}`, PAD, leftY);
    leftY += 28;
  }

  y = Math.max(leftY, y + 110) + 24;

  // Divider
  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD, y);
  ctx.lineTo(RIGHT, y);
  ctx.stroke();

  y += 36;

  // Info Card
  const cardStartY = y;
  ctx.font = "20px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  const addrLines =
    order.fulfillment_type === "delivery" && deliveryAddress
      ? wrapText(ctx, deliveryAddress, 500)
      : [];
  const cardHeight = 148 + addrLines.length * 28;

  ctx.fillStyle = "#f9fafb";
  ctx.fillRect(PAD, cardStartY, WIDTH - PAD * 2, cardHeight);

  let cy = cardStartY + 36;
  ctx.fillStyle = "#6b7280";
  ctx.font = "bold 16px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.fillText("BILLED TO", PAD + 28, cy);
  ctx.fillText("ORDER INFO", WIDTH / 2 + 28, cy);

  cy += 34;
  ctx.fillStyle = "#111827";
  ctx.font = "bold 22px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.fillText(String(order.customer_name || "Customer"), PAD + 28, cy);

  ctx.fillStyle = "#4b5563";
  ctx.font = "20px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  const fulfillmentText = String(order.fulfillment_type || "—").replace(
    /^\w/,
    (c) => c.toUpperCase()
  );
  const paymentText = String(order.payment_method || "—").replace(
    /^\w/,
    (c) => c.toUpperCase()
  );
  ctx.fillText(`Fulfillment: ${fulfillmentText}`, WIDTH / 2 + 28, cy);
  ctx.fillText(`Payment: ${paymentText}`, WIDTH / 2 + 28, cy + 32);

  cy += 30;
  if (order.customer_phone) {
    ctx.fillText(String(order.customer_phone), PAD + 28, cy);
    cy += 28;
  }
  if (order.customer_email) {
    ctx.fillText(String(order.customer_email), PAD + 28, cy);
    cy += 28;
  }
  for (const line of addrLines) {
    ctx.fillText(line, PAD + 28, cy);
    cy += 28;
  }

  y = cardStartY + cardHeight + 48;

  // Table Header
  ctx.fillStyle = "#6b7280";
  ctx.font = "bold 18px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("#", PAD, y);
  ctx.fillText("ITEM", PAD + 60, y);
  ctx.textAlign = "right";
  ctx.fillText("QTY", RIGHT - 300, y);
  ctx.fillText("PRICE", RIGHT - 150, y);
  ctx.fillText("AMOUNT", RIGHT, y);

  y += 18;
  ctx.strokeStyle = "#d1d5db";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD, y);
  ctx.lineTo(RIGHT, y);
  ctx.stroke();

  y += 38;

  // Table Rows
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const name = item.product_name || item.name || "Item";
    const qty = Number(item.quantity || 1);
    const lineTotal = Number(
      item.line_total ?? Number(item.unit_price ?? item.price ?? 0) * qty
    );
    const unitPrice = Number(
      item.unit_price ?? item.price ?? (qty > 0 ? lineTotal / qty : 0)
    );

    ctx.font = "22px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    const nameLines = wrapText(ctx, name, 540);

    ctx.textAlign = "left";
    ctx.fillStyle = "#6b7280";
    ctx.fillText(String(i + 1), PAD, y);

    ctx.fillStyle = "#111827";
    nameLines.forEach((line, idx) => {
      ctx.fillText(line, PAD + 60, y + idx * 28);
    });

    ctx.textAlign = "right";
    ctx.fillStyle = "#374151";
    ctx.fillText(String(qty), RIGHT - 300, y);
    ctx.fillText(formatMoney(unitPrice, currency), RIGHT - 150, y);
    ctx.fillStyle = "#111827";
    ctx.font = "bold 22px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    ctx.fillText(formatMoney(lineTotal, currency), RIGHT, y);

    y += Math.max(1, nameLines.length) * 28 + 18;

    ctx.strokeStyle = "#f3f4f6";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(PAD, y - 10);
    ctx.lineTo(RIGHT, y - 10);
    ctx.stroke();

    y += 18;
    if (y > HEIGHT - 320) break;
  }

  y += 20;

  // Totals (right-aligned)
  const totalsLeft = RIGHT - 420;
  ctx.font = "22px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.fillStyle = "#4b5563";
  ctx.textAlign = "left";
  ctx.fillText("Subtotal", totalsLeft, y);
  ctx.textAlign = "right";
  ctx.fillText(
    formatMoney(order.subtotal ?? order.total_amount ?? 0, currency),
    RIGHT,
    y
  );

  y += 38;
  const deliveryCharge = Number(order.delivery_charge || 0);
  const deliveryLabel =
    order.fulfillment_type === "pickup"
      ? "Not applicable"
      : deliveryCharge === 0
      ? "FREE"
      : formatMoney(deliveryCharge, currency);

  ctx.textAlign = "left";
  ctx.fillText("Delivery Charge", totalsLeft, y);
  ctx.textAlign = "right";
  ctx.fillText(deliveryLabel, RIGHT, y);

  y += 24;
  ctx.strokeStyle = "#111827";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(totalsLeft, y);
  ctx.lineTo(RIGHT, y);
  ctx.stroke();

  y += 42;
  ctx.fillStyle = "#111827";
  ctx.font = "bold 28px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("Total", totalsLeft, y);
  ctx.textAlign = "right";
  ctx.fillText(formatMoney(order.total_amount ?? 0, currency), RIGHT, y);

  // Footer
  ctx.textAlign = "center";
  ctx.fillStyle = "#6b7280";
  ctx.font = "20px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.fillText(
    `Thank you for shopping with ${storeName}!`,
    WIDTH / 2,
    HEIGHT - 84
  );

  // Convert Canvas -> JPEG -> PDF and download directly
  const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
  const base64 = dataUrl.split(",")[1];
  const binary = atob(base64);
  const jpegBytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    jpegBytes[i] = binary.charCodeAt(i);
  }

  const pdfBytes = buildPdfFromJpeg(jpegBytes, WIDTH, HEIGHT);
  const blob = new Blob([pdfBytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slugify(storeName)}-invoice-${order.order_number || "order"}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
