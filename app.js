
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
let currentOrderId = null;
let finalOrderAmount = null;

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;",
    '"':"&quot;", "'":"&#39;"
  }[c]));
}

function money(n) {
  return "₹" + Number(n || 0).toFixed(2);
}

// Keep the customer estimate and saved order totals consistent.
function calculateCartBill(items, deliveryCharge = 0) {
  const subtotal = items.reduce((sum, item) =>
    sum + Number(item.price || 0), 0
  );
  const gst = items.reduce((sum, item) => {
    const lineTax = Number(item.price || 0) *
      Number(item.gst_rate || 0) / 100;
    return sum + Math.round((lineTax + Number.EPSILON) * 100) / 100;
  }, 0);
  const delivery = Math.round(
    (Number(deliveryCharge || 0) + Number.EPSILON) * 100
  ) / 100;
  return {
    subtotal: Math.round((subtotal + Number.EPSILON) * 100) / 100,
    gst: Math.round((gst + Number.EPSILON) * 100) / 100,
    delivery,
    total: Math.round((subtotal + gst + delivery + Number.EPSILON) * 100) / 100
  };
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
      await loadProducts();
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
  const productColumns = ownerLoggedIn
    ? "*"
    : "id, name, brand, description, price, stock, active, hsn_code, gst_rate, hsn_verified";

  const { data, error } = await db
    .from("products")
    .select(productColumns)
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
await loadSalesSummary();
}
async function loadSalesSummary() {
  if (!ownerLoggedIn) return;

  const { data, error } = await db
    .from("owner_sales_summary")
    .select("*")
    .single();

  if (error) {
    console.error("Sales summary error:", error);
    return;
  }

  $("totalSales").textContent = money(data.total_sales);
  $("todaySales").textContent = money(data.today_sales);
  $("monthlySales").textContent = money(data.monthly_sales);

  $("totalOrders").textContent = data.total_orders;
  $("pendingOrders").textContent = data.pending_orders;
  $("acceptedOrders").textContent = data.accepted_orders;
  $("rejectedOrders").textContent = data.rejected_orders;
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
        <p>Stock available: ${Math.max(0, Number(p.stock || 0))}</p>
        <button class="primary" data-add="${esc(p.id)}"
          ${Number(p.stock || 0) <= 0 ? "disabled" : ""}>
          ${Number(p.stock || 0) <= 0 ? "Out of stock" : "Add to cart"}
        </button>
      </article>
    `).join("") || '<p class="hint">No products available.</p>';
$("cart").innerHTML = cart.map((p, i) => `
  <p>
    ${esc(p.name)} — ${money(p.price)}
    <button class="outline" data-remove="${i}">Remove</button>
  </p>
`).join("") || '<p class="hint">Your cart is empty.</p>';
  
const km = Number($("deliveryKm").value || 0);
const bill = calculateCartBill(cart, km > 0 ? km * 50 : 0);

$("productSubtotal").textContent = money(bill.subtotal);
$("gstEstimate").textContent = money(bill.gst);
$("deliveryEstimate").textContent = money(bill.delivery);
$("finalEstimate").textContent = money(bill.total);
  $("ownerProducts").innerHTML = products.map(p => {
  const sellingPrice = Number(p.price || 0);
  const purchasePrice = Number(p.purchase_price || 0);
  const stock = Number(p.stock || 0);
  const hasPurchasePrice = purchasePrice > 0;
  const margin = sellingPrice - purchasePrice;

  return `
    <div class="order">
      <b>${esc(p.name)}</b> · ${esc(p.brand || "")}
      <p>Selling price: ${money(sellingPrice)}</p>
      <p>Purchase price: ${
        hasPurchasePrice ? money(purchasePrice) : "Not entered"
      }</p>
      <p>Margin per unit: ${
        hasPurchasePrice ? money(margin) : "Not available"
      }</p>
      <p>Stock: ${stock}</p>
      <button class="outline" data-delete="${esc(p.id)}">Delete</button>
    </div>
  `;
}).join("") || '<p class="hint">No products yet.</p>';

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
  const rawKm = $("deliveryKm").value;
  const km = rawKm === "" ? 0 : Number(rawKm);
  const bill = calculateCartBill(cart, Number.isFinite(km) && km > 0 ? km * 50 : 0);
  $("productSubtotal").textContent = money(bill.subtotal);
  $("gstEstimate").textContent = money(bill.gst);
  $("deliveryEstimate").textContent = money(bill.delivery);
  $("finalEstimate").textContent = money(bill.total);
});
$("search").addEventListener("input", render);

// Add product to cart
$("catalogue").addEventListener("click", e => {
  const b = e.target.closest("[data-add]");
  if (!b) return;

  const p = products.find(x => x.id === b.dataset.add);
  if (p) {
    const alreadyInCart = cart.filter(item => String(item.id) === String(p.id)).length;
    const availableStock = Math.max(0, Number(p.stock || 0));
    if (alreadyInCart >= availableStock) {
      alert(availableStock <= 0
        ? "This product is out of stock."
        : "You have added all available stock of this product.");
      return;
    }
    cart.push({ ...p, purchase_price: Number(p.purchase_price || 0) });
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

  const purchasePrice = $("pPurchasePrice").value === ""
    ? 0
    : Number($("pPurchasePrice").value);

  if (!Number.isFinite(purchasePrice) || purchasePrice < 0) {
    alert("Enter a valid non-negative purchase price.");
    return;
  }

const { error } = await db.from("products").insert({
  name,
  brand,
  description,
  price,
  purchase_price: purchasePrice,
  stock,
  active: true,
  hsn_master_id: hsnData?.id || null,
  hsn_code: hsnData?.hsn_code || null,
  gst_rate: hsnData?.gst_rate ?? null,
  hsn_verified: !!hsnData
});

if (error) return message(error);
    [
    "pName",
    "pBrand",
    "pDescription",
    "pPrice",
    "pPurchasePrice",
    "pStock"
  ].forEach(id => $(id).value = "");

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


// Accept, reject and set delivery charge
$("orders").addEventListener("click", async e => {
  
    

  const invoiceButton = e.target.closest("[data-invoice]");

  if (invoiceButton) {
    const order = orders.find(
      o => String(o.id) === String(invoiceButton.dataset.invoice)
    );

    if (!order) {
      alert("Order not found.");
      return;
    }

    if (!window.jspdf) {
      alert("PDF library not loaded. Refresh the app.");
      return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF("p", "mm", "a4");

    const money = value =>
      "Rs. " + Number(value || 0).toFixed(2);

    let y = 15;

    // Header
    doc.setFillColor(23, 59, 103);
    doc.rect(0, 0, 210, 42, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.text("JAISWAL TRADERS", 105, 16, { align: "center" });

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("Sindhora Bazar, Varanasi, UP - 221208", 105, 24, {
      align: "center"
    });
    doc.text("GSTIN: 09BBQPJ7679Q1Z9", 105, 30, {
      align: "center"
    });
    doc.text("PROVISIONAL GST BILL", 105, 38, {
      align: "center"
    });

    y = 52;
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(10);

    // Bill details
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
      doc.text(label + ":", 15, y);
      doc.setFont("helvetica", "normal");

      const lines = doc.splitTextToSize(String(value), 140);
      doc.text(lines, 48, y);
      y += Math.max(6, lines.length * 4);
    });

    y += 5;

    // Product heading
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("PRODUCT DETAILS", 15, y);
    y += 8;

    // Product table
    const items = Array.isArray(order.items) ? order.items : [];

    const tableRows = items.map(item => [
      String(item.name || "Product"),
      String(item.hsn_code || "-"),
      Number(item.gst_rate || 0) + "%",
      money(item.price)
    ]);

    if (typeof doc.autoTable === "function") {
      doc.autoTable({
        startY: y,
        head: [["Product", "HSN", "GST", "Price"]],
        body: tableRows,
        theme: "grid",
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [23, 59, 103] },
        margin: { left: 15, right: 15 }
      });
      y = doc.lastAutoTable.finalY + 8;
    } else {
      doc.setFontSize(8);
      doc.text("Product", 15, y);
      doc.text("HSN", 105, y);
      doc.text("GST", 135, y);
      doc.text("Price", 165, y);
      y += 6;

      tableRows.forEach(row => {
        if (y > 260) {
          doc.addPage();
          y = 20;
        }

        doc.text(row[0].substring(0, 38), 15, y);
        doc.text(row[1], 105, y);
        doc.text(row[2], 135, y);
        doc.text(row[3], 165, y);
        y += 7;
      });

      y += 5;
    }

    // Payment summary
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

    if (y > 185) {
      doc.addPage();
      y = 20;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("PAYMENT SUMMARY", 15, y);
    y += 8;

    summary.forEach(([label, value]) => {
      if (y > 260) {
        doc.addPage();
        y = 20;
      }

      doc.setFont("helvetica",
        label === "FINAL PAYABLE" ? "bold" : "normal"
      );
      doc.setFontSize(9);
      doc.text(label, 15, y);
      doc.text(money(value), 190, y, { align: "right" });
      y += 7;
    });

    // Signatures
    if (y > 235) {
      doc.addPage();
      y = 50;
    } else {
      y += 15;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("Customer's Signature", 52, y, { align: "center" });
    doc.text("For JAISWAL TRADERS", 157, y, { align: "center" });

    doc.line(20, y + 18, 85, y + 18);
    doc.line(125, y + 18, 190, y + 18);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Customer", 52, y + 24, { align: "center" });
    doc.text("Authorized Signatory", 157, y + 24, {
      align: "center"
    });

    doc.save("Jaiswal-Traders-" + order.id + ".pdf");
    return;
  }
  
    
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

    const total = Number(order.total || 0) +
      Number(order.gst_amount || 0) + charge;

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

const deliveryCharge = Math.round((km * 50 + Number.EPSILON) * 100) / 100;
const bill = calculateCartBill(cart, deliveryCharge);
const total = bill.subtotal;
const gstAmount = bill.gst;
const finalTotal = bill.total;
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
  $("productSubtotal").textContent = "₹0.00";
  $("gstEstimate").textContent = "₹0.00";
  $("finalEstimate").textContent = "₹0.00";

  render();
  alert("Order submitted successfully. The shop will contact you to confirm delivery and payment.");
};
// Customer UPI payment
async function updatePaymentAmount() {
  const choice = document.querySelector(
    'input[name="paymentChoice"]:checked'
  );

  if (!choice) return;

  if (!currentOrderId || !Number.isFinite(finalOrderAmount) || finalOrderAmount <= 0) {
    alert("Please submit an order before choosing a payment method.");
    return;
  }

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

// Customer order history and tracking: require a verified Supabase phone session.
let pendingHistoryPhone = null;
let verifiedCustomerSession = null;

function normalizeIndiaPhone(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 10) return "+91" + digits;
  if (digits.length === 12 && digits.startsWith("91")) return "+" + digits;
  if (digits.length === 11 && digits.startsWith("0")) return "+91" + digits.slice(1);
  return null;
}

function showHistoryAuthState(isSignedIn, phone = "") {
  $("otpEntry").classList.toggle("hidden", isSignedIn || !pendingHistoryPhone);
  $("sendHistoryOtpBtn").classList.toggle("hidden", isSignedIn);
  $("historyPhone").disabled = isSignedIn;
  $("signOutHistoryBtn").classList.toggle("hidden", !isSignedIn);
  $("trackOwnOrder").classList.toggle("hidden", !isSignedIn);
  if (isSignedIn) {
    $("historyAuthStatus").textContent = `Verified mobile: ${phone || "signed in"}`;
  }
}

async function loadMyOrderHistory() {
  $("orderHistoryResult").textContent = "Loading your previous orders...";
  const { data, error } = await db.rpc("get_my_order_history");
  if (error) {
    $("orderHistoryResult").textContent = "Could not load order history. Please contact the shop.";
    console.error("get_my_order_history:", error);
    return;
  }
  if (!Array.isArray(data) || data.length === 0) {
    $("orderHistoryResult").innerHTML = '<p class="hint">No previous orders were found for this verified mobile number.</p>';
    return;
  }
  $("orderHistoryResult").innerHTML = `
    <h3>My Previous Orders</h3>
    <div class="cards">
      ${data.map(o => `
        <div class="order">
          <p><strong>Invoice:</strong> ${esc(o.invoice_number || "Pending")}</p>
          <p><strong>Order ID:</strong> ${esc(o.order_id)}</p>
          <p><strong>Status:</strong> ${esc(o.status || "Pending")}</p>
          <p><strong>Payment:</strong> ${esc(o.payment_status || "Unpaid")}</p>
          <p><strong>Total:</strong> ${money(o.total_amount)}</p>
          <p><strong>Received:</strong> ${money(o.amount_received)}</p>
          <p><strong>Date:</strong> ${esc(new Date(o.created_at).toLocaleString())}</p>
        </div>
      `).join("")}
    </div>`;
}

$("sendHistoryOtpBtn").onclick = async () => {
  const phone = normalizeIndiaPhone($("historyPhone").value);
  if (!phone) {
    $("historyAuthStatus").textContent = "Enter a valid 10-digit Indian mobile number.";
    return;
  }
  $("historyAuthStatus").textContent = "Requesting OTP...";
  const { error } = await db.auth.signInWithOtp({ phone });
  if (error) {
    $("historyAuthStatus").textContent = error.message;
    return;
  }
  pendingHistoryPhone = phone;
  $("historyPhone").value = phone;
  $("otpEntry").classList.remove("hidden");
  $("historyAuthStatus").textContent = "OTP requested. Enter the code configured for this test number.";
};

$("verifyHistoryOtpBtn").onclick = async () => {
  const token = $("historyOtp").value.trim();
  if (!pendingHistoryPhone || !/^\d{6}$/.test(token)) {
    $("historyAuthStatus").textContent = "Enter the 6-digit OTP.";
    return;
  }
  $("historyAuthStatus").textContent = "Verifying OTP...";
  const { data, error } = await db.auth.verifyOtp({
    phone: pendingHistoryPhone,
    token,
    type: "sms"
  });
  if (error) {
    $("historyAuthStatus").textContent = error.message;
    return;
  }
  verifiedCustomerSession = data.session;
  const verifiedPhone = data.user?.phone || pendingHistoryPhone;
  showHistoryAuthState(true, verifiedPhone);
  $("historyOtp").value = "";
  await loadMyOrderHistory();
};

$("signOutHistoryBtn").onclick = async () => {
  const { error } = await db.auth.signOut();
  if (error) {
    $("historyAuthStatus").textContent = error.message;
    return;
  }
  verifiedCustomerSession = null;
  pendingHistoryPhone = null;
  $("historyPhone").disabled = false;
  $("historyPhone").value = "";
  $("historyOtp").value = "";
  $("otpEntry").classList.add("hidden");
  $("sendHistoryOtpBtn").classList.remove("hidden");
  $("signOutHistoryBtn").classList.add("hidden");
  $("trackOwnOrder").classList.add("hidden");
  $("historyAuthStatus").textContent = "You have signed out.";
  $("orderHistoryResult").textContent = "";
  $("trackingResult").textContent = "";
};

$("trackOrderBtn").onclick = async () => {
  if (!verifiedCustomerSession) {
    $("trackingResult").textContent = "Verify your mobile number first.";
    return;
  }
  const orderId = $("trackOrderId").value.trim();
  if (!orderId) {
    $("trackingResult").textContent = "Enter your order ID.";
    return;
  }
  $("trackingResult").textContent = "Checking order...";
  const { data, error } = await db.rpc("get_my_order_history");
  if (error) {
    $("trackingResult").textContent = "Unable to check this order.";
    console.error("Order tracking:", error);
    return;
  }
  const order = (data || []).find(o => String(o.order_id).toLowerCase() === orderId.toLowerCase());
  if (!order) {
    $("trackingResult").textContent = "This order was not found under your verified mobile number.";
    return;
  }
  $("trackingResult").innerHTML = `
    <div class="panel">
      <h3>Order Details</h3>
      <p>Invoice: ${esc(order.invoice_number || "Pending")}</p>
      <p>Order ID: ${esc(order.order_id)}</p>
      <p>Status: <b>${esc(order.status || "Pending")}</b></p>
      <p>Payment: ${esc(order.payment_status || "Unpaid")}</p>
      <p>Final Bill: ${money(order.total_amount)}</p>
      <p>Amount Received: ${money(order.amount_received)}</p>
      <p>Remaining Balance: ${money(Math.max(0, Number(order.total_amount || 0) - Number(order.amount_received || 0)))}</p>
    </div>`;
};

// Restore an existing verified session when the customer reopens the app.
(async () => {
  const { data, error } = await db.auth.getSession();
  if (error || !data.session?.user?.phone) return;
  verifiedCustomerSession = data.session;
  pendingHistoryPhone = data.session.user.phone;
  $("historyPhone").value = pendingHistoryPhone;
  showHistoryAuthState(true, pendingHistoryPhone);
  await loadMyOrderHistory();
})();

// HSN and GST management

async function loadHsn() {
  const list = $("hsnList");
  const dropdown = $("pHsn");
  if (list) list.textContent = "Loading HSN records...";

  // Fetch without an active filter first. This avoids hiding valid rows if
  // older records have NULL active values or inconsistent boolean storage.
  const { data, error } = await db
    .from("hsn_master")
    .select("id, hsn_code, description, gst_rate, verified, active")
    .order("hsn_code", { ascending: true });

  if (error) {
    if (list) list.textContent = "Could not load HSN records: " + error.message;
    if (dropdown) dropdown.innerHTML = '<option value="">HSN records could not be loaded</option>';
    console.error("HSN load failed:", error);
    return message(error);
  }

  const records = (data || []).filter(h => h.active !== false);
  window.hsnRecords = records;
  renderHsnList();

  const verifiedRecords = records.filter(h =>
    h.verified === true || h.verified === "true" || h.verified === 1
  );
  if (dropdown) {
    dropdown.innerHTML = '<option value="">Select verified HSN</option>' +
      verifiedRecords.map(h => `
        <option value="${esc(h.id)}">
          ${esc(h.hsn_code)} - ${esc(h.description)} (${Number(h.gst_rate || 0)}% GST)
        </option>
      `).join("");
  }
  if (list && records.length === 0) {
    list.textContent = "No active HSN records returned by Supabase. Check the table and SELECT policy.";
  }
  if (verifiedRecords.length === 0 && records.length > 0) {
    console.warn("HSN rows loaded, but none are marked verified:", records);
  }
}

function renderHsnList() {
  const records = window.hsnRecords || [];
  const q = ($("hsnSearch")?.value || "").trim().toLowerCase();
  const visible = records.filter(h =>
    `${h.hsn_code || ""} ${h.description || ""}`.toLowerCase().includes(q)
  );
  $("hsnList").innerHTML = visible.map(h => `
    <div class="order">
      <b>HSN: ${esc(h.hsn_code)}</b>
      <p>${esc(h.description)}</p>
      <p>GST: ${Number(h.gst_rate)}%</p>
      <p>${h.verified ? "Verified" : "Needs verification"}</p>
    </div>
  `).join("") || (records.length ? "<p>No matching HSN records.</p>" : "<p>No HSN records yet.</p>");
}

$("hsnSearch").addEventListener("input", renderHsnList);
$("refreshHsn").onclick = async () => {
  if (!ownerLoggedIn) return alert("Please login first.");
  await loadHsn();
};

function parseHsnCsv(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' && quoted && text[i + 1] === '"') { cell += '"'; i++; }
    else if (c === '"') quoted = !quoted;
    else if (c === "," && !quoted) { row.push(cell.trim()); cell = ""; }
    else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some(v => v !== "")) rows.push(row);
      row = []; cell = "";
    } else cell += c;
  }
  row.push(cell.trim());
  if (row.some(v => v !== "")) rows.push(row);
  if (rows.length < 2) return [];
  const headers = rows.shift().map(h => h.toLowerCase().replace(/[\s-]+/g, "_") );
  return rows.map(values => Object.fromEntries(headers.map((h, i) => [h, values[i] || ""])));
}

function normalizeHsnRow(row) {
  const hsn_code = String(row.hsn_code ?? row.hsn ?? row.code ?? "").trim();
  const description = String(row.description ?? row.desc ?? "").trim();
  const gstRaw = row.gst_rate ?? row.gst ?? row.tax_rate ?? 18;
  const gst_rate = Number(String(gstRaw).replace(/%/g, "").trim());
  const verifiedRaw = row.verified;
  const verified = verifiedRaw === true || ["true", "yes", "1", "verified"].includes(String(verifiedRaw).toLowerCase());
  if (!/^[0-9]{4,8}$/.test(hsn_code) || !description || !Number.isFinite(gst_rate) || gst_rate < 0 || gst_rate > 100) return null;
  return { hsn_code, description, gst_rate, verified, active: true };
}

async function saveHsnWithoutDuplicate(record) {
  const found = await db.from("hsn_master").select("id").eq("hsn_code", record.hsn_code).limit(1);
  if (found.error) throw found.error;
  if (found.data?.length) {
    const updated = await db.from("hsn_master").update({
      description: record.description, gst_rate: record.gst_rate,
      verified: record.verified, active: true
    }).eq("id", found.data[0].id);
    if (updated.error) throw updated.error;
    return "updated";
  }
  const inserted = await db.from("hsn_master").insert(record);
  if (inserted.error) throw inserted.error;
  return "inserted";
}

$("importHsn").onclick = async () => {
  if (!ownerLoggedIn) return alert("Please login first.");
  const file = $("hsnImportFile").files[0];
  if (!file) return alert("Please select a CSV or JSON file.");
  try {
    const content = await file.text();
    let raw;
    if (file.name.toLowerCase().endsWith(".json")) {
      const parsed = JSON.parse(content);
      raw = Array.isArray(parsed) ? parsed : (parsed.records || parsed.hsn || []);
    } else raw = parseHsnCsv(content);
    if (!Array.isArray(raw) || !raw.length) throw new Error("No HSN rows found. Check the file format.");
    let inserted = 0, updated = 0, skipped = 0;
    for (const item of raw) {
      const record = normalizeHsnRow(item || {});
      if (!record) { skipped++; continue; }
      const result = await saveHsnWithoutDuplicate(record);
      if (result === "inserted") inserted++; else updated++;
    }
    await loadHsn();
    alert(`HSN import complete. Added: ${inserted}, updated: ${updated}, skipped: ${skipped}.`);
    $("hsnImportFile").value = "";
  } catch (err) { message(err); }
};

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

  try {
    await saveHsnWithoutDuplicate({ hsn_code, description, gst_rate, verified, active: true });
  } catch (error) { return message(error); }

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
  }
}

db.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_OUT") {
    showOwner(false);
    loadProducts();
  }
});

if ("serviceWorker" in navigator &&
    location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
startApp();

