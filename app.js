const SUPABASE_URL = "https://xmcajoyyphformkhwnaa.supabase.co";
const SUPABASE_KEY = "sb_publishable_0jLUEBSD0l3REewabiiX-w_zbD5i3j4";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const $ = id => document.getElementById(id);
let products = [];
let orders = [];
let cart = [];
let hindi = false;
let ownerLoggedIn = false;

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
}

function money(n) {
  return "₹" + Number(n || 0).toFixed(2);
}

function message(error) {
  alert(error?.message || "Something went wrong. Please try again.");
}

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
    node.classList.toggle("hidden", !yes || node.classList.contains("warning"));
  });

  let logout = $("ownerLogout");

  if (yes && !logout) {
    logout = document.createElement("button");
    logout.id = "ownerLogout";
    logout.className = "outline";
    logout.textContent = "Logout";
    ownerSection.insertBefore(logout, ownerSection.firstChild.nextSibling);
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

  $("ownerPassword").value = "";
}

gate.addEventListener("click", e => {
  if (e.target.id === "ownerLogin") login();
});

async function loadProducts() {
  const { data, error } = await db
    .from("products")
    .select("*")
    .eq("active", true)
    .order("created_at");

  if (error) throw error;
  products = data || [];
  render();
}

async function loadOrders() {
  if (!ownerLoggedIn) return;

  const { data, error } = await db
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  orders = data || [];
  render();
}

function render() {
  const q = ($("search").value || "").toLowerCase();

  $("catalogue").innerHTML = products
    .filter(p => (p.name + " " + p.brand).toLowerCase().includes(q))
    .map(p => `
      <article class="product">
        <h4>${esc(p.name)}</h4>
        <p>${esc(p.brand)}</p>
        <p><b>${money(p.price)}</b></p>
        <p>Stock: ${p.stock}</p>
        <button class="primary" data-add="${esc(p.id)}">Add to cart</button>
      </article>
    `).join("") || '<p class="hint">No products available.</p>';

  $("cart").innerHTML = cart.map((p,i) => `
    <p>${esc(p.name)} — ${money(p.price)}
    <button class="outline" data-remove="${i}">Remove</button></p>
  `).join("") || '<p class="hint">Your cart is empty.</p>';

  $("ownerProducts").innerHTML = products.map(p => `
    <div class="order">
      ${esc(p.name)} · ${esc(p.brand)} · ${money(p.price)}
      · Stock ${p.stock}
      <button class="outline" data-delete="${esc(p.id)}">Delete</button>
    </div>
  `).join("") || '<p class="hint">No products yet.</p>';

  $
}

$("catalogue").addEventListener("click", e => {
  const b = e.target.closest("[data-add]");
  if (!b) return;

  const p = products.find(x => x.id === b.dataset.add);
  if (p) {
    cart.push({...p});
    render();
  }

$("orders").innerHTML = orders.map(o => `
  <div class="order">
    <b>${esc(o.customer_name)}</b>
    (${esc(o.phone)})
    <p>${esc(o.address)}</p>
    <p>${(o.items || []).map(x => esc(x.name)).join(", ")}</p>
    <b>${money(o.total)}</b>
    <p>Status: <strong>${esc(o.status)}</strong></p>
    <button class="primary" data-accept="${esc(o.id)}">
      Accept
    </button>
    <button class="outline" data-reject="${esc(o.id)}">
      Reject
    </button>
  </div>
`).join("") || '<p class="hint">No order requests yet.</p>';
  

$("cart").addEventListener("click", e => {
  const b = e.target.closest("[data-remove]");
  if (!b) return;

  cart.splice(Number(b.dataset.remove), 1);
  render();
});

$("addProduct").onclick = async () => {
  if (!ownerLoggedIn) return;

  const name = $("pName").value.trim();
  const brand = $("pBrand").value.trim();
  const price = Number($("pPrice").value);
  const stock = Number($("pStock").value);

  if (!name || $("pPrice").value === "" ||
      $("pStock").value === "" ||
      !Number.isFinite(price) || price < 0 ||
      !Number.isInteger(stock) || stock < 0) {
    alert("Enter a valid product name, price and stock.");
    return;
  }

  const { error } = await db.from("products").insert({
    name, brand, price, stock
  });

  if (error) return message(error);

  ["pName","pBrand","pPrice","pStock"].forEach(id => $(id).value = "");

  try {
    await loadProducts();
    alert("Product saved to cloud successfully.");
  } catch (err) {
    message(err);
  }
};

$("ownerProducts").addEventListener("click", async e => {
  const b = e.target.closest("[data-delete]");
  if (!b || !ownerLoggedIn) return;

  if (!confirm("Delete this product?")) return;

  const { error } = await db.from("products")
    .delete()
    .eq("id", b.dataset.delete);

  if (error) return message(error);

  try {
    await loadProducts();
  } catch (err) {
    message(err);
  }
});

$("orders").addEventListener("click", async e => {
  const accept = e.target.closest("[data-accept]");
  const reject = e.target.closest("[data-reject]");

  if (!accept && !reject) return;
  if (!ownerLoggedIn) return;

  const id = (accept || reject).dataset.accept ||
             (accept || reject).dataset.reject;

  const status = accept ? "Accepted" : "Rejected";

  if (!confirm(status + " this customer order?")) return;

  const { error } = await db
    .from("orders")
    .update({ status })
    .eq("id", id);

  if (error) {
    message(error);
    return;
  }

  try {
    await loadOrders();
    alert("Order " + status + " successfully.");
  } catch (err) {
    message(err);
  }
});
  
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

  const items = cart.map(p => ({
    id: p.id,
    name: p.name,
    brand: p.brand,
    price: p.price
  }));

  const total = items.reduce((s,p) => s + Number(p.price), 0);

  const { error } = await db.from("orders").insert({
    customer_name: name,
    phone,
    address,
    items,
    total
  });

  if (error) return message(error);

  cart = [];
  render();
  alert("Order request submitted successfully!");
  $("custName").value = "";
  $("custPhone").value = "";
  $("custAddress").value = "";

  if (ownerLoggedIn) {
    try { await loadOrders(); } catch (err) { message(err); }
  }
};

$("searchBtn").onclick = render;
$("search").addEventListener("input", render);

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

db.auth.onAuthStateChange(async (event, session) => {
  const isOwner = !!session?.user &&
    session.user.id === "b881403b-b064-4737-aff2-0a04971c5f63";

  showOwner(isOwner);

  if (isOwner) {
    try {
      await loadProducts();
      await loadOrders();
    } catch (err) {
      message(err);
    }
  }
});

async function startApp() {
  showOwner(false);

  try {
    const { data, error } = await db.auth.getSession();
    if (error) throw error;

    const isOwner = data.session?.user?.id ===
      "b881403b-b064-4737-aff2-0a04971c5f63";

    showOwner(isOwner);
    await loadProducts();

    if (isOwner) await loadOrders();
  } catch (err) {
    message(err);
  }
}

startApp();

if ("serviceWorker" in navigator &&
    location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
