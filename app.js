
const SUPABASE_URL = "https://xmcajoyyphformkhwnaa.supabase.co";
const SUPABASE_KEY = "sb_publishable_0jLUEBSD0l3REewabiiX-w_zbD5i3j4";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = id => document.getElementById(id);
window.addEventListener("error", function(e) {
  alert("APP ERROR: " + e.message +
        "\nLine: " + e.lineno);
});

window.addEventListener("unhandledrejection", function(e) {
  alert("APP ERROR: " + e.reason);
});

let products = [];
let orders = [];
let cart = [];
let hindi = false;
let ownerLoggedIn = false;

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;",
    '"':"&quot;", "'":"&#39;"
  }[c]));
}

function money(n) {
  return "₹" + Number(n || 0).toFixed(2);
}

function message(error) {
  alert(error?.message || "Something went wrong.");
}

// Owner login screen
const ownerSection = $("owner");
const ownerNodes = [...ownerSection.children];

const gate = document.createElement("div");
gate.id = "ownerGate";
gate.className = "panel";
gate.innerHTML = `
  <h2>Owner Login</h2>
  <p>Sign in to manage Jaiswal Traders.</p>
  <label>Email address
    <input id="ownerEmail" type="email" placeholder="Owner email">
  </label>
  <label>Password
    <input id="ownerPassword" type="password" placeholder="Password">
  </label>
  <button id="ownerLogin" class="primary">Login</button>
  <p id="loginMessage" class="hint"></p>
`;
ownerSection.prepend(gate);

function showOwner(yes) {
  ownerLoggedIn = yes;
  gate.classList.toggle("hidden", yes);

  ownerNodes.forEach(node => {
    node.classList.toggle(
      "hidden",
      !yes || node.classList.contains("warning")
    );
  });

  let logout = $("ownerLogout");

  if (yes && !logout) {
    logout = document.createElement("button");
    logout.id = "ownerLogout";
    logout.className = "outline";
    logout.textContent = "Logout";
    ownerSection.insertBefore(logout, gate.nextSibling);

    logout.onclick = async () => {
      const { error } = await db.auth.signOut();
      if (error) return message(error);
      showOwner(false);
    };
  }

  if (!yes && logout) logout.remove();
}

async function login() {
  const email = $("ownerEmail").value.trim();
  const password = $("ownerPassword").value;

  if (!email || !password) {
    $("loginMessage").textContent = "Enter your email and password.";
    return;
  }

  $("ownerLogin").disabled = true;
  $("loginMessage").textContent = "Signing in...";

  const { error } = await db.auth.signInWithPassword({
    email,
    password
  });

  $("ownerLogin").disabled = false;

  if (error) {
    $("loginMessage").textContent = error.message;
    return;
  }

  showOwner(true);
  await loadProducts();
  await loadOrders();
  await loadHsn();
}

$("ownerLogin").onclick = login;

async function loadProducts() {
  const { data, error } = await db
    .from("products")
    .select("*")
    .eq("active", true)
    .order("created_at", { ascending: false });

  if (error) return message(error);

  products = data || [];
  render();
}

async function loadOrders() {
  if (!ownerLoggedIn) return;

  const { data, error } = await db
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return message(error);

  orders = data || [];
  render();
}

function render() {
  const q = ($("search").value || "").toLowerCase();

  $("catalogue").innerHTML = products
    .filter(p => (p.name + " " + (p.brand || "")).toLowerCase().includes(q))
    .map(p => `
      <article class="product">
        <h4>${esc(p.name)}</h4>
        <p>${esc(p.brand || "")}</p>
        <p><b>${money(p.price)}</b></p>
        <p>Stock: ${Number(p.stock || 0)}</p>
        <button class="primary" data-add="${esc(p.id)}">Add to cart</button>
      </article>
    `).join("") || '<p class="hint">No products available.</p>';
$("cart").innerHTML = cart.map((p, i) => `
  <p>
    ${esc(p.name)} — ${money(p.price)}
    <button class="outline" data-remove="${i}">Remove</button>
  </p>
`).join("") || '<p class="hint">Your cart is empty.</p>';
  
const productSubtotal = cart.reduce(
  (sum, p) => sum + Number(p.price || 0), 0
);

const gstEstimate = cart.reduce(
  (sum, p) => sum +
    Number(p.price || 0) *
    Number(p.gst_rate || 0) / 100,
  0
);

const km = Number($("deliveryKm").value || 0);
const deliveryEstimate = km * 50;

$("productSubtotal").textContent = money(productSubtotal);
$("gstEstimate").textContent = money(gstEstimate);
$("deliveryEstimate").textContent = money(deliveryEstimate);

$("finalEstimate").textContent =
  money(productSubtotal + gstEstimate + deliveryEstimate);
  $("ownerProducts").innerHTML = products.map(p => `
    <div class="order">
      ${esc(p.name)} · ${esc(p.brand || "")} · ${money(p.price)}
      · Stock ${Number(p.stock || 0)}
      <button class="outline" data-delete="${esc(p.id)}">Delete</button>
    </div>
  `).join("") || '<p class="hint">No products yet.</p>';

$("orders").innerHTML = orders.map(o => `
  <div class="order">
    <b>${esc(o.customer_name)}</b>
    <p>Order ID: ${esc(o.id)}</p>
    (${esc(o.phone)})
    <p>${esc(o.address)}</p>
    <p>${(Array.isArray(o.items) ? o.items : [])
      .map(x => esc(x.name)).join(", ")}</p>

    <p>Product total: ${money(o.total)}</p>
<p>Product HSN and GST details:</p>
${(Array.isArray(o.items) ? o.items : []).map(x => `
  <p>
    ${esc(x.name)} —
    HSN: ${esc(x.hsn_code || "Not assigned")} —
    GST: ${Number(x.gst_rate || 0)}%
  </p>
`).join("")}
alert("Dropdown options: " + $("pHsn").options.length);

<p>CGST: ${money(o.cgst_amount || 0)}</p>
<p>SGST: ${money(o.sgst_amount || 0)}</p>
<p>IGST: ${money(o.igst_amount || 0)}</p>
<p>Total GST: ${money(o.gst_amount || 0)}</p>
    <label>Delivery charge (₹)
      <input
        type="number"
        min="0"
        step="0.01"
        value="${Number(o.delivery_charge || 0)}"
        data-charge-input="${esc(o.id)}"
      >
    </label>

    <button class="primary"
      data-save-charge="${esc(o.id)}">
      Save delivery charge
    </button>

    <p>Final bill: ${money(
      o.total_amount || o.total
    )}</p>
    <p>Payment method: ${esc(o.payment_method || "Not selected")}</p>

<p>Payment status: ${esc(o.payment_status || "Unpaid")}</p>
<label>Actual amount received (₹)
  <input
    type="number"
    min="0"
    step="0.01"
    value="${Number(o.amount_received || 0)}"
    data-payment-input="${esc(o.id)}"
  >
</label>

<button class="primary"
  data-save-payment="${esc(o.id)}">
  Verify and save payment
</button>

<p>Advance amount: ${money(o.advance_amount)}</p>
<button class="primary"
  data-invoice="${esc(o.id)}">
  Download GST Invoice PDF
</button>
<p>Remaining balance: ${
  money(
    Math.max(
      0,
      Number(o.total_amount || o.total || 0) -
      Number(o.amount_received || 0)
    )
  )
}</p>
    <p>Status: ${esc(o.status || "Pending")}</p>

    ${o.status === "Pending" ? `
  <button class="primary" data-accept="${esc(o.id)}">
    Accept
  </button>
  <button class="outline" data-reject="${esc(o.id)}">
    Reject
  </button>
` : o.status === "Accepted" ? `
  <button class="outline" data-reject="${esc(o.id)}">
    Reject
  </button>
` : ""}
  </div>
`).join("") || '<p class="hint">No order requests yet.</p>';
  

  $("productCount").textContent = products.length;
  $("orderCount").textContent = orders.length;
}

$("searchBtn").onclick = render;
$("deliveryKm").addEventListener("input", () => {
  const km = Number($("deliveryKm").value || 0);
  const charge = km * 50;

  const subtotal = cart.reduce(
    (sum, p) => sum + Number(p.price || 0), 0
  );

  const cgstAmount = cart.reduce(
  (sum, p) => sum +
    Number(p.price || 0) *
    Number(p.gst_rate || 0) / 200,
  0
);

const sgstAmount = cgstAmount;

const igstAmount = 0;

const gstAmount = cgstAmount + sgstAmount;
$("productSubtotal").textContent = money(subtotal);
$("gstEstimate").textContent = money(gstAmount);
$("deliveryEstimate").textContent = money(charge);

$("finalEstimate").textContent =
  money(subtotal + gstAmount + charge);
});
$("search").addEventListener("input", render);

// Add product to cart
$("catalogue").addEventListener("click", e => {
  const b = e.target.closest("[data-add]");
  if (!b) return;

  const p = products.find(x => x.id === b.dataset.add);
  if (p) {
    if (cart.length && Number(p.stock) <= 0) {
      alert("This product is out of stock.");
      return;
    }
    cart.push(p);
    render();
  }
});

// Remove from cart
$("cart").addEventListener("click", e => {
  const b = e.target.closest("[data-remove]");
  if (!b) return;

  cart.splice(Number(b.dataset.remove), 1);
  render();
});

// Save a new product

// Save a new product with HSN and GST
$("addProduct").onclick = async () => {
  if (!ownerLoggedIn) return alert("Please login first.");

  const name = $("pName").value.trim();
  const brand = $("pBrand").value.trim();
  const description = $("pDescription").value.trim();
  const price = Number($("pPrice").value);
  const stock = Number($("pStock").value);
  const hsnId = $("pHsn").value;

  if (!name || $("pPrice").value === "" ||
      $("pStock").value === "" ||
      !Number.isFinite(price) || price < 0 ||
      !Number.isFinite(stock) || stock < 0) {
    alert("Enter a product name, valid price and stock.");
    return;
  }

  let hsnData = null;

  if (hsnId) {
    const result = await db
      .from("hsn_master")
      .select("id, hsn_code, gst_rate, verified")
      .eq("id", hsnId)
      .eq("active", true)
      .eq("verified", true)
      .single();

    if (result.error) return message(result.error);

    hsnData = result.data;
  }

  const { error } = await db.from("products").insert({
    name,
    brand,
    description,
    price,
    stock,
    active: true,
    hsn_master_id: hsnData?.id || null,
    hsn_code: hsnData?.hsn_code || null,
    gst_rate: hsnData?.gst_rate ?? null,
    hsn_verified: !!hsnData
  });

  if (error) return message(error);

  ["pName", "pBrand", "pDescription", "pPrice", "pStock"]
    .forEach(id => $(id).value = "");

  $("pHsn").value = "";

  await loadProducts();
  alert("Product saved successfully.");
};
// Delete product
$("ownerProducts").addEventListener("click", async e => {
  const b = e.target.closest("[data-delete]");
  if (!b || !ownerLoggedIn) return;

  if (!confirm("Delete this product?")) return;

  const { error } = await db.from("products")
    .update({ active: false })
    .eq("id", b.dataset.delete);

  if (error) return message(error);

  await loadProducts();
});



// Professional A4 GST Bill PDF
$("orders").addEventListener("click", e => {
  const button = e.target.closest("[data-invoice]");
  if (!button) return;

  if (!window.jspdf) {
    alert("PDF library not loaded. Refresh the app.");
    return;
  }

  const order = orders.find(
    o => String(o.id) === String(button.dataset.invoice)
  );

  if (!order) {
    alert("Order not found.");
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF("p", "mm", "a4");

  const pageWidth = 210;
  const margin = 15;
  let y = 15;

  const money = value =>
    "Rs. " + Number(value || 0).toFixed(2);

  // Header
  doc.setFillColor(23, 59, 103);
  doc.rect(0, 0, pageWidth, 42, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(23);
  doc.text("JAISWAL TRADERS", pageWidth / 2, 16, {
    align: "center"
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("Sindhora Bazar, Varanasi, UP - 221208",
    pageWidth / 2, 24, { align: "center" });
  doc.text("GSTIN: 09BBQPJ7679Q1Z9",
    pageWidth / 2, 30, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("PROVISIONAL GST BILL",
    pageWidth / 2, 38, { align: "center" });

  y = 52;
  doc.setTextColor(0, 0, 0);

  // Order details
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("BILL DETAILS", margin, y);
  y += 7;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);

  const details = [
    ["Invoice No", order.invoice_number || "Not assigned"],
["Order ID", order.id],
    ["Date", order.created_at
      ? new Date(order.created_at).toLocaleDateString("en-IN")
      : "-"],
    ["Customer", order.customer_name || "-"],
    ["Mobile", order.phone || "-"],
    ["Address", order.address || "-"]
  ];

  details.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold");
    doc.text(label + ":", margin, y);
    doc.setFont("helvetica", "normal");

    const lines = doc.splitTextToSize(
      String(value), 135
    );
    doc.text(lines, 48, y);
    y += Math.max(6, lines.length * 4);
  });

  y += 5;

  // Product table
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("PRODUCT DETAILS", margin, y);
  y += 7;

  const columns = [
    { header: "Product", dataKey: "name" },
    { header: "HSN", dataKey: "hsn" },
    { header: "GST %", dataKey: "gst" },
    { header: "Price", dataKey: "price" }
  ];

  const rows = (
    Array.isArray(order.items) ? order.items : []
  ).map(item => ({
    name: String(item.name || "Product"),
    hsn: String(item.hsn_code || "-"),
    gst: Number(item.gst_rate || 0) + "%",
    price: money(item.price)
  }));

  if (typeof doc.autoTable === "function") {
    doc.autoTable({
      startY: y,
      columns,
      body: rows,
      theme: "grid",
      styles: {
        fontSize: 9,
        cellPadding: 3
      },
      headStyles: {
        fillColor: [23, 59, 103],
        textColor: 255
      },
      margin: { left: margin, right: margin }
    });
    y = doc.lastAutoTable.finalY + 10;
  } else {
    // Fallback if AutoTable plugin is not installed
    doc.setFontSize(9);
    doc.text("Product", margin, y);
    doc.text("HSN", 105, y);
    doc.text("GST", 135, y);
    doc.text("Price", 165, y);
    y += 6;

    rows.forEach(item => {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
      doc.text(item.name.substring(0, 35), margin, y);
      doc.text(item.hsn, 105, y);
      doc.text(item.gst, 135, y);
      doc.text(item.price, 165, y);
      y += 7;
    });

    y += 5;
  }

  // Amount summary
  const summary = [
    ["Product Subtotal", order.total],
    ["CGST", order.cgst_amount],
    ["SGST", order.sgst_amount],
    ["IGST", order.igst_amount],
    ["Total GST", order.gst_amount],
    ["Delivery Charge", order.delivery_charge],
    ["FINAL PAYABLE", order.total_amount || order.total],
    ["Amount Received", order.amount_received],
    ["Remaining Balance",
      Math.max(
        0,
        Number(order.total_amount || order.total || 0) -
        Number(order.amount_received || 0)
      )
    ]
  ];

  if (y > 220) {
    doc.addPage();
    y = 20;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("PAYMENT SUMMARY", margin, y);
  y += 8;

  summary.forEach(([label, value]) => {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }

    const isTotal = label === "FINAL PAYABLE";

    if (isTotal) {
      doc.setFillColor(230, 239, 249);
      doc.rect(margin, y - 5, 180, 9, "F");
      doc.setFont("helvetica", "bold");
    } else {
      doc.setFont("helvetica", "normal");
    }

    doc.setFontSize(10);
    doc.text(label, margin + 2, y);
    doc.text(money(value), 193, y, { align: "right" });
    y += 9;
  });

  // Footer
  if (y > 270) {
    doc.addPage();
    y = 20;
  }

  y += 8;
  doc.setDrawColor(180, 180, 180);
  doc.line(margin, y, 195, y);
  y += 8;

  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text("Thank you for shopping with Jaiswal Traders!",
    pageWidth / 2, y, { align: "center" });

  y += 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(
    "PROVISIONAL BILL - NOT A GST TAX INVOICE.",
    pageWidth / 2, y, { align: "center" }
  );
// Dedicated signature page
doc.addPage();

const pageHeight = doc.internal.pageSize.getHeight();

doc.setDrawColor(80, 80, 80);
doc.setTextColor(0, 0, 0);
doc.setFont("helvetica", "bold");
doc.setFontSize(12);

doc.text("SIGNATURES", 105, 35, {
  align: "center"
});

doc.setFont("helvetica", "normal");
doc.setFontSize(10);

// Customer signature
doc.line(20, 100, 85, 100);
doc.text("Customer's Signature", 52, 108, {
  align: "center"
});

// Shop signature
doc.setFont("helvetica", "bold");
doc.text("For JAISWAL TRADERS", 157, 75, {
  align: "center"
});

doc.line(125, 100, 190, 100);

doc.setFont("helvetica", "normal");
doc.text("Authorized Signatory", 157, 108, {
  align: "center"
});

doc.setFontSize(8);
doc.text("Jaiswal Traders | Varanasi", 105, pageHeight - 15, {
  align: "center"
});
  doc.save("Jaiswal-Traders-" + order.id + ".pdf");
});


// Accept, reject and set delivery charge
$("orders").addEventListener("click", async e => {
  const accept = e.target.closest("[data-accept]");
  const reject = e.target.closest("[data-reject]");

  if (!ownerLoggedIn) return;

  // Save delivery charge
  // Verify and save customer payment
const savePayment = e.target.closest("[data-save-payment]");

if (savePayment) {
  const id = savePayment.dataset.savePayment;

  const input = document.querySelector(
    `[data-payment-input="${id}"]`
  );

  const received = Number(input.value);
  const order = orders.find(o => o.id === id);

  if (!order || !Number.isFinite(received) || received < 0) {
    alert("Enter a valid payment amount.");
    return;
  }

  const bill = Number(order.total_amount || order.total || 0);

  if (received > bill) {
    alert("Received amount cannot exceed the final bill.");
    return;
  }

  const paymentStatus =
    received === 0 ? "Unpaid" :
    received < bill ? "Partially Paid" : "Paid";

  const { error } = await db.from("orders")
    .update({
      amount_received: received,
      payment_status: paymentStatus
    })
    .eq("id", id);

  if (error) return message(error);

  await loadOrders();
  alert("Verified payment amount saved successfully.");
  return;
}
  const saveCharge = e.target.closest("[data-save-charge]");

  if (saveCharge) {
    const id = saveCharge.dataset.saveCharge;
    const input = document.querySelector(
      `[data-charge-input="${id}"]`
    );

    const charge = Number(input?.value);

    if (!Number.isFinite(charge) || charge < 0) {
      alert("Enter a valid delivery charge.");
      return;
    }

    const order = orders.find(o => o.id === id);
    if (!order) return;

    const total = Number(order.total || 0) + charge;

    const { error } = await db.from("orders")
      .update({
        delivery_charge: charge,
        total_amount: total
      })
      .eq("id", id);

    if (error) return message(error);

    await loadOrders();
    alert("Delivery charge saved successfully.");
    return;
  }

  if (!accept && !reject) return;

  const id = (accept || reject).dataset.accept ||
             (accept || reject).dataset.reject;

  const status = accept ? "Accepted" : "Rejected";

  if (!confirm(status + " this customer order?")) return;

  let error;

if (accept) {
  const result = await db.rpc(
    "accept_order_and_reduce_stock",
    { p_order_id: id }
  );
  error = result.error;
} else {
  const order = orders.find(o => o.id === id);

  if (!order) {
    alert("Order not found.");
    return;
  }

  if (order.status === "Accepted") {
    const result = await db.rpc(
      "reject_order_and_restore_stock",
      { p_order_id: id }
    );
    error = result.error;
  } else {
    const result = await db.from("orders")
      .update({ status: "Rejected" })
      .eq("id", id);
    error = result.error;
  }
}

if (error) return message(error);

await loadProducts();
await loadOrders();

alert("Order " + status + " successfully.");
});


// Place customer order
$("placeOrder").onclick = async () => {
  const name = $("custName").value.trim();
  const phone = $("custPhone").value.trim();
  const address = $("custAddress").value.trim();
  

  if (!cart.length) {
    alert("Please add a product to your cart.");
    return;
  }

  if (!name || !phone || !address) {
    alert("Enter your name, mobile number and address.");
    return;
  }

  const km = Number($("deliveryKm").value);

if (!Number.isFinite(km) || km <= 0) {
  alert("Please enter a valid delivery distance in kilometres.");
  return;
}

const deliveryCharge = km * 50;

const total = cart.reduce(
  (s, p) => s + Number(p.price), 0
);

const gstAmount = cart.reduce(
  (s, p) => s + (
    Number(p.price) *
    Number(p.gst_rate || 0) / 100
  ), 0
);

const finalTotal = total + gstAmount + deliveryCharge;
  const cgstAmount = Number((gstAmount / 2).toFixed(2));
const sgstAmount = Number((gstAmount - cgstAmount).toFixed(2));
const igstAmount = 0;
  const { data: savedOrder, error } = await db.from("orders").insert({
    customer_name: name,
    phone,
    address,
    items: cart.map(p => ({
  id: p.id,
  name: p.name,
  brand: p.brand || "",
  price: Number(p.price),
  hsn_code: p.hsn_code || null,
  gst_rate: Number(p.gst_rate || 0)
})),
        total,
gst_amount: Number(gstAmount.toFixed(2)),
cgst_amount: Number(cgstAmount.toFixed(2)),
sgst_amount: Number(sgstAmount.toFixed(2)),
igst_amount: Number(igstAmount.toFixed(2)),
delivery_km: km,
delivery_charge: deliveryCharge,
total_amount: Number(finalTotal.toFixed(2)),
    status: "Pending"
      }).select().single();
  

  if (error) return message(error);
currentOrderId = savedOrder.id;
  finalOrderAmount = finalTotal;

$("paymentSection").classList.remove("hidden");

document.querySelectorAll(
  'input[name="paymentChoice"]'
).forEach(input => input.checked = false);

$("paymentAmount").textContent =
  "₹" + finalOrderAmount.toFixed(2);

  cart = [];
  $("custName").value = "";
  $("custPhone").value = "";
  $("custAddress").value = "";
  $("deliveryKm").value = "";
$("deliveryEstimate").textContent = "₹0.00";

  render();
  alert("Order submitted successfully. The shop will contact you to confirm delivery and payment.");
};
// Customer UPI payment
let finalOrderAmount = null;

async function updatePaymentAmount() {
  const choice = document.querySelector(
    'input[name="paymentChoice"]:checked'
  );

  if (!choice) return;

  const amount = choice.value === "advance"
    ? Math.ceil(finalOrderAmount * 0.75 * 100) / 100
    : finalOrderAmount;

  $("paymentAmount").textContent = "₹" + amount.toFixed(2);
  const { error } = await db.from("orders")
  .update({
    payment_method: choice.value === "full"
      ? "Full UPI"
      : "75% UPI + 25% COD",
    advance_amount: amount,
    payment_status: "Unpaid"
  })
  .eq("id", currentOrderId);

if (error) {
  message(error);
  return;
}
  $("upiQR").innerHTML = "";

  const upiLink =
    "upi://pay?pa=7521071852@upi" +
    "&pn=Jaiswal%20Traders" +
    "&am=" + amount.toFixed(2) +
    "&cu=INR";

  if (window.QRCode) {
    new QRCode($("upiQR"), {
      text: upiLink,
      width: 180,
      height: 180
    });
  }

  $("payUPI").onclick = () => {
    window.location.href = upiLink;
  };
}

document.querySelectorAll(
  'input[name="paymentChoice"]'
).forEach(input => {
  input.addEventListener("change", updatePaymentAmount);
});

// Customer order tracking
$("trackOrderBtn").onclick = async () => {
  const orderId = $("trackOrderId").value.trim();
  const phone = $("trackPhone").value.trim();

  if (!orderId || !phone) {
    alert("Enter your Order ID and mobile number.");
    return;
  }

  $("trackingResult").textContent = "Checking order...";

  const { data, error } = await db.rpc(
    "track_customer_order",
    {
      p_order_id: orderId,
      p_phone: phone
    }
  );

  if (error) {
    $("trackingResult").textContent = "";
    return message(error);
  }

  if (!data) {
    $("trackingResult").textContent =
      "Order not found. Please check your Order ID and mobile number.";
    return;
  }

  $("trackingResult").innerHTML = `
    <div class="panel">
      <h3>Order Details</h3>
      <p>Order ID: ${esc(data.order_id)}</p>
      <p>Status: <b>${esc(data.status)}</b></p>
      <p>Payment: ${esc(data.payment_status)}</p>
      <p>Final Bill: ${money(data.total_amount)}</p>
      <p>Amount Received: ${money(data.amount_received)}</p>
      <p>Remaining Balance: ${
        money(Math.max(
          0,
          Number(data.total_amount || 0) -
          Number(data.amount_received || 0)
        ))
      }</p>
    </div>
  `;
};
// Customer order history
$("orderHistoryBtn").onclick = async () => {
  const orderId = $("trackOrderId").value.trim();
  const phone = $("trackPhone").value.trim();

  if (!orderId || !phone) {
    alert("Enter your Order ID and mobile number first.");
    return;
  }

  $("orderHistoryResult").textContent = "Loading order history...";

  const { data, error } = await db.rpc(
    "get_customer_order_history",
    {
      p_order_id: orderId,
      p_phone: phone
    }
  );

  if (error) {
    $("orderHistoryResult").textContent = "";
    return message(error);
  }

  if (!data) {
    $("orderHistoryResult").textContent =
      "Verification failed. Check your Order ID and mobile number.";
    return;
  }

  $("orderHistoryResult").innerHTML = `
    <div class="panel">
      <h3>My Previous Orders</h3>
      ${data.map(o => `
        <div class="order">
          <p>Order ID: ${esc(o.order_id)}</p>
          <p>Status: ${esc(o.status)}</p>
          <p>Payment: ${esc(o.payment_status || "Unpaid")}</p>
          <p>Total: ${money(o.total_amount)}</p>
          <p>Received: ${money(o.amount_received)}</p>
          <p>Date: ${esc(new Date(o.created_at).toLocaleString())}</p>
        </div>
      `).join("")}
    </div>
  `;
};
// HSN and GST management

async function loadHsn() {
  const { data, error } = await db
    .from("hsn_master")
    .select("*")
    .eq("active", true)
    .order("hsn_code");

  if (error) return message(error);

  const records = data || [];
alert("HSN records received: " + records.length);
  $("hsnList").innerHTML = records.map(h => `
    <div class="order">
      <b>HSN: ${esc(h.hsn_code)}</b>
      <p>${esc(h.description)}</p>
      <p>GST: ${Number(h.gst_rate)}%</p>
      <p>${h.verified ? "Verified" : "Needs verification"}</p>
    </div>
  `).join("") || "<p>No HSN records yet.</p>";

  $("pHsn").innerHTML =
    '<option value="">Select verified HSN</option>' +
    records
      .filter(h => h.verified)
      .map(h => `
        <option value="${esc(h.id)}">
          ${esc(h.hsn_code)} - ${esc(h.description)}
          (${Number(h.gst_rate)}% GST)
        </option>
      `).join("");
}
$("addHsn").onclick = async () => {
  const hsn_code = $("hsnCode").value.trim();
  const description = $("hsnDescription").value.trim();
  const gst_rate = Number($("hsnGstRate").value);
  const verified = $("hsnVerified").checked;

  if (!/^[0-9]{4,8}$/.test(hsn_code) ||
      !description || !Number.isFinite(gst_rate) ||
      gst_rate < 0 || gst_rate > 100) {
    alert("Enter a valid HSN code, description and GST rate.");
    return;
  }

  const { error } = await db
    .from("hsn_master")
    .insert({
      hsn_code,
      description,
      gst_rate,
      verified
    });

  if (error) return message(error);

  $("hsnCode").value = "";
  $("hsnDescription").value = "";
  $("hsnGstRate").value = "18";
  $("hsnVerified").checked = false;

  await loadHsn();
  alert("HSN record saved successfully.");
};
// Export currently loaded shop data
$("exportData").onclick = () => {
  if (!ownerLoggedIn) return alert("Please login first.");

  const blob = new Blob(
    [JSON.stringify({ products, orders }, null, 2)],
    { type: "application/json" }
  );

  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "jaiswal-traders-data.json";
  a.click();
  URL.revokeObjectURL(a.href);
};

// Hindi / English
$("langBtn").onclick = () => {
  hindi = !hindi;
  $("langBtn").textContent = hindi ? "English" : "हिन्दी";
  $("welcomeTitle").textContent = hindi
    ? "जायसवाल ट्रेडर्स में आपका स्वागत है"
    : "Welcome to Jaiswal Traders";
  $("welcomeText").textContent = hindi
    ? "उत्पाद देखें और ऑर्डर अनुरोध भेजें।"
    : "Browse products and send your order request.";
};

// Customer and Owner tabs
document.querySelectorAll(".tab").forEach(b => {
  b.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(x =>
      x.classList.toggle("active", x === b)
    );

    document.querySelectorAll(".page").forEach(p =>
      p.classList.toggle("hidden", p.id !== b.dataset.page)
    );
  });
});

// Restore existing login session and start app
async function startApp() {
  const { data, error } = await db.auth.getSession();

  if (error) {
    message(error);
    return;
  }

  if (data.session) {
  showOwner(true);
  await loadProducts();
  await loadOrders();
  await loadHsn();
} else {
  showOwner(false);
  await loadProducts();
  await loadHsn();
  }
}

db.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_OUT") {
    showOwner(false);
  }
});

if ("serviceWorker" in navigator &&
    location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
startApp();

