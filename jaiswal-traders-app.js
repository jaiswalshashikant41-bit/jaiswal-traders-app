const SUPABASE_URL = "https://xmcajoyyphformkhwnaa.supabase.co";
const SUPABASE_KEY = "sb_publishable_0jLUEBSD0l3REewabiiX-w_zbD5i3j4";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
// AWS Cognito configuration
const COGNITO_POOL_ID = "ap-south-1_mVQtTvgMo";
const COGNITO_CLIENT_ID = "266914jn4ipohjlpgjcvckjrub";

const cognitoPool = new AmazonCognitoIdentity.CognitoUserPool({
  UserPoolId: COGNITO_POOL_ID,
  ClientId: COGNITO_CLIENT_ID
});
const JT_SHOP_ADDRESS = "Sindhora Bazar, Beside Sindhora Indane Gas Agency Office, Varanasi, Uttar Pradesh 221208, India";
const JT_DELIVERY_RATE_PER_KM = 50;
let calculatedDeliveryKm = 0;
let deliveryLookupTimer = null;
const $ = id => document.getElementById(id);
window.addEventListener("error", function(e) {
  console.error("Jaiswal Traders app error:", e.message, "Line:", e.lineno);
});

window.addEventListener("unhandledrejection", function(e) {
  console.error("Jaiswal Traders unhandled promise rejection:", e.reason);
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

// Authentication: every new account is a customer by default.
// Owner access is granted only by an administrator in Supabase (profiles.role = 'owner').
let currentUser = null;
let currentRole = null;

const ownerSection = $("owner");

// Turn the long owner dashboard into focused, mobile-friendly pages while
// preserving the existing form/control IDs used by the application logic.
function buildOwnerPages() {
  const children = [...ownerSection.children];
  const groups = [
    { id: "owner-overview", title: "Overview", icon: "📊", test: n => /totalSales|totalOrders|productCount/.test(n.innerHTML) || /Sales Dashboard|Shop Management/.test(n.textContent) },
    { id: "owner-products", title: "Products & Stock", icon: "🎨", test: n => /pName|ownerProducts/.test(n.innerHTML) || /Add product|Products$/.test(n.textContent.trim()) },
    { id: "owner-tax", title: "HSN & GST", icon: "🧾", test: n => /hsnCode|hsnList/.test(n.innerHTML) },
    { id: "owner-orders", title: "Orders", icon: "📦", test: n => /id="orders"/.test(n.outerHTML) || /Order requests/.test(n.textContent) },
    { id: "owner-settings", title: "Delivery & Settings", icon: "⚙️", test: n => /deliveryCharge|exportData/.test(n.innerHTML) }
  ];
  const pages = Object.fromEntries(groups.map(g => { const page=document.createElement("section"); page.className="workspace-page hidden"; page.id=g.id; page.innerHTML=`<h2 class="workspace-title">${g.icon} ${g.title}</h2>`; ownerSection.appendChild(page); return [g.id,page]; }));
  children.forEach(node => {
    const group = groups.find(g => g.test(node)) || groups[0];
    pages[group.id].appendChild(node);
  });
  const nav=document.createElement("nav"); nav.className="workspace-nav owner-nav"; nav.setAttribute("aria-label","Owner pages");
  groups.forEach((g,i)=>{const b=document.createElement("button");b.type="button";b.className="workspace-tab";b.dataset.target=g.id;b.textContent=`${g.icon} ${g.title}`;nav.appendChild(b);});
  ownerSection.parentNode.insertBefore(nav,ownerSection);
  return { pages, nav };
}
const ownerWorkspace = buildOwnerPages();
const ownerNodes = [...ownerSection.children];
const gate = document.createElement("div");
gate.id = "ownerGate";
gate.className = "panel auth-card";
gate.innerHTML = `
  <span class="eyebrow">JAISWAL TRADERS · ADMIN</span>
  <h2>Owner sign in</h2>
  <p>Sign in with the owner account to manage products, orders and sales.</p>
  <label>Email address<input id="ownerEmail" type="email" autocomplete="username" placeholder="owner@example.com"></label>
  <label>Password<input id="ownerPassword" type="password" autocomplete="current-password" placeholder="Your password"></label>
  <button id="ownerLogin" class="primary" type="button">Sign in to dashboard</button>
  <p id="loginMessage" class="hint" aria-live="polite"></p>
`;
ownerSection.prepend(gate);

const customerAuth = document.createElement("section");
customerAuth.id = "customerAuth";
customerAuth.className = "panel auth-card";
customerAuth.innerHTML = `
  <div class="auth-heading">
    <div><span class="eyebrow">YOUR JAISWAL TRADERS ACCOUNT</span><h3 id="customerAuthTitle">Sign in or create an account</h3></div>
    <span class="auth-mark">JT</span>
  </div>
  <p id="customerAuthIntro" class="hint">Sign in to place orders and keep your order history in one place.</p>
  <div id="customerAuthFields">
    <label id="customerNameWrap">Full name<input id="authCustomerName" type="text" autocomplete="name" placeholder="Your full name"></label>
    <label>Mobile number<input id="authCustomerPhone" type="tel" autocomplete="tel" placeholder="10-digit mobile number"></label>
    <label>Email address<input id="customerEmail" type="email" autocomplete="email" placeholder="you@example.com"></label>
    <label>Password<input id="customerPassword" type="password" autocomplete="new-password" minlength="8" placeholder="At least 8 characters"></label>
  </div>
  <div class="auth-actions">
    <button id="customerAuthSubmit" class="primary" type="button">Create customer account</button>
    <button id="customerAuthSwitch" class="outline" type="button">Already registered? Sign in</button>
  </div>
  <p id="customerAuthMessage" class="hint" aria-live="polite"></p>
  <div id="customerSignedIn" class="signed-in hidden">
    <span class="signed-dot"></span><span id="customerSignedInText"></span>
    <button id="customerLogout" class="outline" type="button">Sign out</button>
  </div>
`;
$("customer").insertBefore(customerAuth, $("customer").children[1]);

// Separate customer shopping into individual pages. Authentication is the
// landing page; shopping pages become available after customer sign-in.
function buildCustomerPages() {
  const customer = $("customer");
  const authPage=document.createElement("section"); authPage.id="customer-auth-page"; authPage.className="workspace-page";
  authPage.appendChild(customerAuth); customer.insertBefore(authPage,customer.firstChild);
  const trackingPanel=$("trackOrderId")?.closest(".panel");
  if(trackingPanel && trackingPanel.parentElement!==customer) trackingPanel.remove();
  const nodes=[...customer.children].filter(n=>n!==authPage);
  const groups=[
    {id:"customer-shop",title:"Shop",icon:"🛍️",test:n=>/catalogue|categoryFilter|customerWelcomeGate/.test(n.outerHTML)||/welcomeTitle/.test(n.innerHTML)},
    {id:"customer-cart",title:"My Cart",icon:"🛒",test:n=>/id="cart"/.test(n.outerHTML)},
    {id:"customer-checkout",title:"Checkout",icon:"💳",test:n=>/custName|placeOrder/.test(n.innerHTML)},
    {id:"customer-orders",title:"My Orders & Tracking",icon:"📦",test:n=>/trackOrderId|orderHistoryBtn/.test(n.innerHTML)}
  ];
  const pages=Object.fromEntries(groups.map(g=>{const page=document.createElement("section");page.className="workspace-page hidden";page.id=g.id;page.innerHTML=`<h2 class="workspace-title">${g.icon} ${g.title}</h2>`;customer.appendChild(page);return[g.id,page];}));
  nodes.forEach(node=>{const g=groups.find(x=>x.test(node))||groups[0];pages[g.id].appendChild(node);});
  if(trackingPanel){ pages["customer-orders"].appendChild(trackingPanel); }
  const nav=document.createElement("nav");nav.className="workspace-nav customer-nav";nav.setAttribute("aria-label","Customer pages");
  groups.forEach(g=>{const b=document.createElement("button");b.type="button";b.className="workspace-tab";b.dataset.target=g.id;b.textContent=`${g.icon} ${g.title}`;nav.appendChild(b);});
  customer.parentNode.insertBefore(nav,customer);
  pages[authPage.id]=authPage;
  return {pages,nav,authPage};
}
const customerWorkspace=buildCustomerPages();
function activateWorkspacePage(workspace,id){
  Object.values(workspace.pages).forEach(p=>p.classList.toggle("hidden",p.id!==id));
  workspace.nav.querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.target===id));
}
function bindWorkspaceNav(workspace){workspace.nav.addEventListener("click",e=>{const b=e.target.closest("button[data-target]");if(!b)return;activateWorkspacePage(workspace,b.dataset.target);});}
bindWorkspaceNav(ownerWorkspace);bindWorkspaceNav(customerWorkspace);
activateWorkspacePage(customerWorkspace,"customer-auth-page");
activateWorkspacePage(ownerWorkspace,"owner-overview");

let customerAuthMode = "signup";
function setCustomerAuthMode(mode) {
  customerAuthMode = mode;
  $("customerAuthTitle").textContent = mode === "signup" ? "Create your customer account" : "Welcome back";
  $("customerAuthIntro").textContent = mode === "signup"
    ? "Create an account to place orders and access your order history."
    : "Sign in to continue shopping and manage your orders.";
  $("customerNameWrap").classList.toggle("hidden", mode !== "signup");
  $("authCustomerPhone").closest("label").classList.toggle("hidden", mode !== "signup");
  $("customerPassword").autocomplete = mode === "signup" ? "new-password" : "current-password";
  $("customerAuthSubmit").textContent = mode === "signup" ? "Create customer account" : "Sign in";
  $("customerAuthSwitch").textContent = mode === "signup" ? "Already registered? Sign in" : "New here? Create account";
  $("customerAuthMessage").textContent = "";
}
$("customerAuthSwitch").onclick = () => setCustomerAuthMode(customerAuthMode === "signup" ? "signin" : "signup");

function showOwner(yes) {
  ownerLoggedIn = !!yes;
  gate.classList.toggle("hidden", ownerLoggedIn);
  ownerWorkspace.nav.classList.toggle("hidden", !ownerLoggedIn);
  ownerNodes.forEach(node => node.classList.toggle("hidden", !ownerLoggedIn || node.classList.contains("warning")));
  let logout = $("ownerLogout");
  if (ownerLoggedIn && !logout) {
    logout = document.createElement("button");
    logout.id = "ownerLogout";
    logout.className = "outline";
    logout.textContent = "Sign out";
    ownerSection.insertBefore(logout, gate.nextSibling);
    logout.onclick = async () => {
  signOutCognito();
  currentUser = null;
  currentRole = null;
  await refreshAuthState();
};
  }
  if (!ownerLoggedIn && logout) logout.remove();
}
// AWS Cognito authentication helpers
function getCognitoUser(email) {
  return new AmazonCognitoIdentity.CognitoUser({
    Username: email,
    Pool: cognitoPool
  });
}

function getCognitoSession() {
  return new Promise((resolve, reject) => {
    const user = cognitoPool.getCurrentUser();

    if (!user) {
      resolve(null);
      return;
    }

    user.getSession((error, session) => {
      if (error || !session || !session.isValid()) {
        resolve(null);
        return;
      }

      resolve({ user, session });
    });
  });
}

function getCognitoGroups(session) {
  const payload = session.getIdToken().payload;
  return payload["cognito:groups"] || [];
}


async function refreshAuthState() {
  try {
    const auth = await getCognitoSession();
    currentUser = null;
    currentRole = null;

    if (auth) {
      const payload = auth.session.getIdToken().payload;
      const groups = getCognitoGroups(auth.session);

      currentUser = {
        id: payload.sub,
        email: payload.email || payload.phone_number || "",
        user_metadata: {
          full_name: payload.name || "",
          phone: payload.phone_number || ""
        }
      };

      currentRole = groups.includes("Owners") ? "owner" : "customer";

      if (currentRole === "customer") {
        const displayName = currentUser.user_metadata.full_name;
        const displayPhone = currentUser.user_metadata.phone;

        if (displayName && !$("custName").value) {
          $("custName").value = displayName;
        }

        if (displayPhone && !$("custPhone").value) {
          $("custPhone").value = displayPhone;
        }
      } else {
        $("custName").value = "";
        $("custPhone").value = "";
      }
    }

    const isOwner = !!currentUser && currentRole === "owner";

    showOwner(isOwner);
    $("customerAuthFields").classList.toggle("hidden", !!currentUser);
    $("customerAuthSubmit").classList.toggle("hidden", !!currentUser);
    $("customerAuthSwitch").classList.toggle("hidden", !!currentUser);
    $("customerSignedIn").classList.toggle("hidden", !currentUser || isOwner);
    $("customerAuthIntro").classList.toggle("hidden", !!currentUser);

    if (currentUser && !isOwner) {
      $("customerSignedInText").textContent =
        "Signed in as " + (currentUser.email || "customer");

      $("customerAuthTitle").textContent = "Your account";
      customerWorkspace.nav.classList.remove("hidden");
      activateWorkspacePage(customerWorkspace, "customer-shop");

    } else if (!currentUser) {
      customerWorkspace.nav.classList.add("hidden");
      activateWorkspacePage(customerWorkspace, "customer-auth-page");
      setCustomerAuthMode(customerAuthMode);
    }

    if (isOwner) {
      $("loginMessage").textContent = "Owner access verified.";
      await loadProducts();
      await loadOrders();
      await loadHsn();
    } else {
      await loadProducts();
    }

  } catch (error) {
    console.error("Cognito authentication error:", error);
    currentUser = null;
    currentRole = null;
    showOwner(false);
    $("loginMessage").textContent =
      "Could not verify your AWS login. Please sign in again.";
  }
}





function authenticateCognito(email, password) {
  return new Promise((resolve, reject) => {
    const user = getCognitoUser(email);

    const authDetails = new AmazonCognitoIdentity.AuthenticationDetails({
      Username: email,
      Password: password
    });

    user.authenticateUser(authDetails, {
      onSuccess: session => resolve(session),

      onFailure: error => reject(error),

      newPasswordRequired: (userAttributes, requiredAttributes) => {
        const newPassword = window.prompt(
          "Enter your new permanent password:"
        );

        if (!newPassword) {
          reject(new Error("Password change cancelled."));
          return;
        }

        const confirmPassword = window.prompt(
          "Confirm your new permanent password:"
        );

        if (newPassword !== confirmPassword) {
          reject(new Error("Passwords do not match."));
          return;
        }

        
const attributeData = {};

const ownerName = window.prompt("Enter the Owner's full name:");

if (!ownerName || !ownerName.trim()) {
  reject(new Error("Owner name is required."));
  return;
}

attributeData.name = ownerName.trim();

(requiredAttributes || []).forEach(attribute => {
  if (attribute === "name") return;

  const value = window.prompt(
    "Enter your " + attribute.replace("_", " ") + ":"
  );

  if (!value || !value.trim()) {
    reject(new Error(attribute + " is required."));
    return;
  }

  attributeData[attribute] = value.trim();
});
        (requiredAttributes || []).forEach(attribute => {
          const value = window.prompt(
            "Enter your " + attribute.replace("_", " ") + ":"
          );

          if (!value) {
            reject(new Error(attribute + " is required."));
            return;
          }

          attributeData[attribute] = value;
        });

        user.completeNewPasswordChallenge(
          newPassword,
          attributeData,
          {
            onSuccess: session => resolve(session),
            onFailure: error => reject(error)
          }
        );
      }
    });
  });
}



function signOutCognito() {
  const user = cognitoPool.getCurrentUser();
  if (user) user.signOut();
}

$("customerAuthSubmit").onclick = async () => {
  const email = $("customerEmail").value.trim();
  const password = $("customerPassword").value;
  const fullName = $("authCustomerName").value.trim();
  const phone = $("authCustomerPhone").value.replace(/\D/g, "");
  const button = $("customerAuthSubmit");

  if (!email || !email.includes("@") || !password || password.length < 8) {
    $("customerAuthMessage").textContent =
      "Enter a valid email and a password with at least 8 characters.";
    return;
  }

  if (customerAuthMode === "signup" &&
      (!fullName || !/^[6-9]\d{9}$/.test(phone))) {
    $("customerAuthMessage").textContent =
      "Enter your name and a valid 10-digit Indian mobile number.";
    return;
  }

  button.disabled = true;

  try {
    if (customerAuthMode === "signup") {
      $("customerAuthMessage").textContent = "Creating account...";

      const attributes = [
        new AmazonCognitoIdentity.CognitoUserAttribute({
          Name: "email",
          Value: email
        }),
        new AmazonCognitoIdentity.CognitoUserAttribute({
          Name: "name",
          Value: fullName
        }),
        new AmazonCognitoIdentity.CognitoUserAttribute({
          Name: "phone_number",
          Value: "+91" + phone
        })
      ];

      const result = await new Promise((resolve, reject) => {
        cognitoPool.signUp(
          email,
          password,
          attributes,
          null,
          (error, data) => {
            if (error) reject(error);
            else resolve(data);
          }
        );
      });

      const code = prompt(
        "Enter the verification code sent to your email:"
      );

      if (!code || !code.trim()) {
        $("customerAuthMessage").textContent =
          "Account created. Verify your email before signing in.";
        return;
      }

      await new Promise((resolve, reject) => {
        result.user.confirmRegistration(
          code.trim(),
          true,
          (error, data) => {
            if (error) reject(error);
            else resolve(data);
          }
        );
      });

      $("customerAuthMessage").textContent =
        "Email verified. Signing in...";

    } else {
      $("customerAuthMessage").textContent = "Signing in...";
    }

    await authenticateCognito(email, password);

    $("customerAuthMessage").textContent =
      "Signed in successfully.";

    await refreshAuthState();

  } catch (error) {
    $("customerAuthMessage").textContent =
      error.message || "Authentication failed.";
  } finally {
    button.disabled = false;
  }
};

$("customerLogout").onclick = async () => {
  signOutCognito();
  currentUser = null;
  currentRole = null;
  await refreshAuthState();
};

async function login() {
  const email = $("ownerEmail").value.trim();
  const password = $("ownerPassword").value;

  if (!email || !password) {
    $("loginMessage").textContent =
      "Enter your owner email and password.";
    return;
  }

  $("ownerLogin").disabled = true;
  $("loginMessage").textContent =
    "Verifying owner account...";

  try {
    const session = await authenticateCognito(email, password);
    const groups =
      session.getIdToken().payload["cognito:groups"] || [];

    if (!groups.includes("Owners")) {
      signOutCognito();
      currentUser = null;
      currentRole = null;
      throw new Error(
        "This account does not have owner access. Use customer sign-in."
      );
    }

    currentUser = null;
    currentRole = null;

    $("loginMessage").textContent =
      "Owner access verified. Loading dashboard...";

    await refreshAuthState();

  } catch (error) {
    signOutCognito();
    currentUser = null;
    currentRole = null;
    showOwner(false);

    $("loginMessage").textContent =
      error.message || "Could not sign in.";
  } finally {
    $("ownerLogin").disabled = false;
  }
}

$("ownerLogin").onclick = login;


async function loadProducts() {
  try {
    const response = await fetch(
      "https://um9yeqkxp8.execute-api.ap-south-1.amazonaws.com/products"
    );

    if (!response.ok) {
      throw new Error("Could not load products from AWS.");
    }

    const result = await response.json();

    products = (result.products || [])
      .filter(product => product.active !== false)
      .sort((a, b) =>
        new Date(b.created_at || 0) - new Date(a.created_at || 0)
      );

    refreshCategoryOptions();
    render();

  } catch (error) {
    console.error("AWS product loading error:", error);
    alert("Product loading error: " + String(error));
  }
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

function getProductCategory(p) {
  const value = `${p.name || ""} ${p.brand || ""} ${p.description || ""}`.toLowerCase();
  if (/brush|roller|sandpaper|scraper|putty knife|painting tool/.test(value)) return "Painting tools";
  if (/putty|wall care|primer|undercoat|sealer|waterproof/.test(value)) return "Wall care & primer";
  if (/enamel|emulsion|distemper|paint|shyne|ultima|apex|tractor/.test(value)) return "Paints";
  if (/pipe|tap|fitting|switch|wire|nail|screw|lock|hinge|hardware/.test(value)) return "Hardware";
  return "Other products";
}

function refreshCategoryOptions() {
  const select = $("categoryFilter");
  if (!select) return;
  const current = select.value || "all";
  const categories = [...new Set(products.map(getProductCategory))].sort();
  select.innerHTML = '<option value="all">All categories</option>' +
    categories.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
  select.value = categories.includes(current) ? current : "all";
}

function render() {
  const q = ($("search").value || "").trim().toLowerCase();
  const category = $("categoryFilter")?.value || "all";
  const sort = $("productSort")?.value || "featured";
  let visibleProducts = products.filter(p => {
    const searchable = `${p.name || ""} ${p.brand || ""} ${p.description || ""} ${p.hsn_code || ""}`.toLowerCase();
    return searchable.includes(q) && (category === "all" || getProductCategory(p) === category);
  });
  if (sort === "name") visibleProducts.sort((a,b) => String(a.name).localeCompare(String(b.name)));
  if (sort === "price-low") visibleProducts.sort((a,b) => Number(a.price || 0) - Number(b.price || 0));
  if (sort === "price-high") visibleProducts.sort((a,b) => Number(b.price || 0) - Number(a.price || 0));

  $("catalogueCount").textContent = `${visibleProducts.length} product${visibleProducts.length === 1 ? "" : "s"} found`;
  $("catalogue").innerHTML = visibleProducts.map(p => `
      <article class="product">
        <div class="product-image-wrap">
          ${p.image_url ? `<img class="product-image" src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy" onerror="this.closest('.product-image-wrap').classList.add('image-missing');this.remove()">` : `<div class="product-image-placeholder"><span>🛍️</span><small>Product image</small></div>`}
        </div>
        <span class="product-category">${esc(getProductCategory(p))}</span>
        <h4>${esc(p.name)}</h4>
        ${p.brand ? `<p class="product-brand">${esc(p.brand)}</p>` : ""}
        ${p.description ? `<p class="product-description">${esc(p.description)}</p>` : ""}
        <p class="product-price">${money(p.price)}</p>
        <p class="product-stock ${Number(p.stock || 0) <= 0 ? "stock-out" : ""}">${Number(p.stock || 0) <= 0 ? "Currently unavailable" : `${Math.max(0, Number(p.stock || 0))} in stock`}</p>
        ${p.hsn_code ? `<p class="product-tax">HSN ${esc(p.hsn_code)} · GST ${Number(p.gst_rate || 0)}%</p>` : ""}
        <button class="primary" data-add="${esc(p.id)}" ${Number(p.stock || 0) <= 0 ? "disabled" : ""}>
          ${Number(p.stock || 0) <= 0 ? "Out of stock" : "Add to cart"}
        </button>
      </article>
    `).join("") || '<p class="hint">No products match your search. Try another name or category.</p>';

  $("cart").innerHTML = cart.map((p, i) => `
    <p>
      ${esc(p.name)} — ${money(p.price)}
      <button class="outline" data-remove="${i}">Remove</button>
    </p>
  `).join("") || '<p class="hint">Your cart is empty.</p>';

  const km = calculatedDeliveryKm;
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
    <div class="order owner-product-row">
      ${p.image_url ? `<img class="owner-product-image" src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy" onerror="this.style.display='none'">` : `<div class="owner-product-placeholder">🛍️</div>`}
      <div class="owner-product-details"><b>${esc(p.name)}</b> · ${esc(p.brand || "")}
      <p>Selling price: ${money(sellingPrice)}</p>
      <p>Purchase price: ${
        hasPurchasePrice ? money(purchasePrice) : "Not entered"
      }</p>
      <p>Margin per unit: ${
        hasPurchasePrice ? money(margin) : "Not available"
      }</p>
      <p>Stock: ${stock}</p>
      <button class="outline" data-delete="${esc(p.id)}">Delete</button></div>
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


// Customer welcome: sign-up/sign-in or browse the public catalogue without an account.
const welcomeAuthBtn = $("welcomeAuthBtn");
const welcomeSkipBtn = $("welcomeSkipBtn");
if (welcomeAuthBtn) welcomeAuthBtn.onclick = () => {
  const auth = $("customerAuth");
  if (auth) auth.scrollIntoView({ behavior: "smooth", block: "center" });
};
if (welcomeSkipBtn) welcomeSkipBtn.onclick = () => {
  const gate = $("customerWelcomeGate");
  if (gate) gate.classList.add("hidden");
  $("catalogue")?.scrollIntoView({ behavior: "smooth", block: "start" });
};

if ($("searchBtn")) $("searchBtn").onclick = render;
async function geocodeAddress(address) {
  const url = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=" + encodeURIComponent(address);
  const response = await fetch(url, { headers: { "Accept": "application/json" } });
  if (!response.ok) throw new Error("Address lookup is temporarily unavailable.");
  const rows = await response.json();
  if (!rows.length) throw new Error("Could not find this delivery address. Please add locality, city and PIN code.");
  return { lat: Number(rows[0].lat), lon: Number(rows[0].lon) };
}
async function calculateRoadDelivery(address) {
  const status = $("deliveryStatus");
  status.textContent = "Calculating road distance…";
  calculatedDeliveryKm = 0;
  $("deliveryKm").value = "";
  render();
  try {
    const [origin, destination] = await Promise.all([
      geocodeAddress(JT_SHOP_ADDRESS), geocodeAddress(address + ", India")
    ]);
    const routeUrl = `https://router.project-osrm.org/route/v1/driving/${origin.lon},${origin.lat};${destination.lon},${destination.lat}?overview=false`;
    const response = await fetch(routeUrl);
    if (!response.ok) throw new Error("Road distance service is unavailable.");
    const data = await response.json();
    if (data.code !== "Ok" || !data.routes?.length) throw new Error("No driving route found for this address.");
    calculatedDeliveryKm = Math.ceil((data.routes[0].distance / 1000) * 10) / 10;
    $("deliveryKm").value = calculatedDeliveryKm.toFixed(1);
    status.textContent = `Road distance: ${calculatedDeliveryKm.toFixed(1)} km · Fixed delivery rate ₹50/km · Charge ${money(calculatedDeliveryKm * JT_DELIVERY_RATE_PER_KM)}`;
    render();
  } catch (error) {
    calculatedDeliveryKm = 0;
    status.textContent = error.message + " Please check the address and try again.";
    render();
  }
}
$("custAddress").addEventListener("blur", () => {
  const address = $("custAddress").value.trim();
  if (address.length >= 12) calculateRoadDelivery(address);
});
$("custAddress").addEventListener("input", () => {
  clearTimeout(deliveryLookupTimer);
  deliveryLookupTimer = setTimeout(() => {
    const address = $("custAddress").value.trim();
    if (address.length >= 12) calculateRoadDelivery(address);
  }, 1400);
});
$("search").addEventListener("input", render);
$("categoryFilter").addEventListener("change", render);
$("productSort").addEventListener("change", render);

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

// Product image discovery, URL preview and local upload helpers.
function setProductImageMessage(text, isError = false) {
  const node = $("productImageMessage");
  if (node) { node.textContent = text; node.classList.toggle("image-error", isError); }
}
function showProductImagePreview(src) {
  const preview = $("productImagePreview");
  const empty = $("productImageEmpty");
  if (!preview) return;
  preview.onload = () => { preview.classList.remove("hidden"); empty?.classList.add("hidden"); setProductImageMessage("Image preview loaded. Save the product to add it to your catalogue."); };
  preview.onerror = () => { preview.classList.add("hidden"); empty?.classList.remove("hidden"); setProductImageMessage("This address did not return a viewable image. Use a direct public JPG, PNG or WebP image URL.", true); };
  preview.src = src;
}
$("pImageFile")?.addEventListener("change", event => {
  const file = event.target.files?.[0];
  if (!file) return;
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 5 * 1024 * 1024) {
    alert("Choose a JPG, PNG or WebP image under 5 MB."); event.target.value = ""; return;
  }
  const url = URL.createObjectURL(file);
  showProductImagePreview(url);
  setProductImageMessage(`${file.name} selected · ${(file.size / 1024).toFixed(0)} KB. It will upload securely when you save the product.`);
});
$("pImageUrl")?.addEventListener("change", () => $("previewProductImageBtn")?.click());
$("previewProductImageBtn")?.addEventListener("click", () => {
  const raw = $("pImageUrl")?.value.trim();
  if (!raw) return setProductImageMessage("Paste a direct image URL first.", true);
  let url;
  try { url = new URL(raw); } catch { return setProductImageMessage("Enter a valid image URL beginning with https://", true); }
  if (url.protocol !== "https:" && url.protocol !== "http:") return setProductImageMessage("Only HTTP or HTTPS image addresses are supported.", true);
  showProductImagePreview(url.href);
});
$("importOnlineImageBtn")?.addEventListener("click", async () => {
  if (!ownerLoggedIn) return alert("Please sign in with the owner account first.");
  const raw = $("pImageUrl")?.value.trim();
  if (!raw) return setProductImageMessage("Paste a direct image URL first.", true);
  let url;
  try { url = new URL(raw); } catch { return setProductImageMessage("Enter a valid image URL beginning with https://", true); }
  if (url.protocol !== "https:") return setProductImageMessage("For secure storage import, use an HTTPS image URL.", true);
  const button = $("importOnlineImageBtn");
  if (button) { button.disabled = true; button.textContent = "Importing image…"; }
  setProductImageMessage("Fetching the online image and checking its file type and size…");
  try {
    const response = await fetch(url.href, { mode: "cors", credentials: "omit" });
    if (!response.ok) throw new Error(`Image host returned ${response.status}.`);
    const blob = await response.blob();
    const type = (blob.type || response.headers.get("content-type") || "").split(";")[0].toLowerCase();
    if (!["image/jpeg", "image/png", "image/webp"].includes(type)) throw new Error("The URL did not return a JPG, PNG or WebP image.");
    if (!blob.size || blob.size > 5 * 1024 * 1024) throw new Error("The image must be larger than 0 bytes and no more than 5 MB.");
    const extension = type === "image/jpeg" ? "jpg" : type.split("/")[1];
    const filePath = `online-${Date.now()}.${extension}`;
    const upload = await db.storage.from("product-images").upload(filePath, blob, { upsert: false, contentType: type });
    if (upload.error) throw new Error(upload.error.message);
    const publicUrl = db.storage.from("product-images").getPublicUrl(filePath).data.publicUrl;
    $("pImageUrl").value = publicUrl;
    if ($("pImageFile")) $("pImageFile").value = "";
    showProductImagePreview(publicUrl);
    setProductImageMessage(`Online image imported to Supabase Storage · ${(blob.size / 1024).toFixed(0)} KB. Save the product to attach it to the catalogue.`);
  } catch (error) {
    setProductImageMessage(`${error.message || "Online image import failed."} Some image websites block browser imports (CORS). Try another direct image URL or save the public URL without importing.`, true);
  } finally {
    if (button) { button.disabled = false; button.textContent = "Import online image to storage"; }
  }
});
$("clearProductImageBtn")?.addEventListener("click", () => {
  if ($("pImageUrl")) $("pImageUrl").value = "";
  if ($("pImageFile")) $("pImageFile").value = "";
  const preview = $("productImagePreview");
  if (preview) { preview.onload = null; preview.onerror = null; preview.removeAttribute("src"); preview.classList.add("hidden"); }
  $("productImageEmpty")?.classList.remove("hidden");
  setProductImageMessage("Image selection cleared.");
});
$("productSearchBtn")?.addEventListener("click", () => {
  const query = $("productSearchQuery")?.value.trim() || [$("pBrand")?.value.trim(), $("pName")?.value.trim()].filter(Boolean).join(" ");
  if (!query) return alert("Enter a product name or brand to search for images.");
  const searchUrl = `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(query + " product photo")}`;
  window.open(searchUrl, "_blank", "noopener,noreferrer");
  const results = $("productSearchResults");
  if (results) results.innerHTML = `<p class="hint">Image search opened in a new tab. Choose a suitable product photo, open the image itself, then copy its image address into the Product Photography URL field. Check image-use permissions before publishing.</p>`;
});
$("productImportUrlBtn")?.addEventListener("click", () => {
  const raw = $("productImportUrl")?.value.trim();
  if (!raw) return alert("Paste a product page URL first.");
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error();
    window.open(url.href, "_blank", "noopener,noreferrer");
    $("productImportMessage").textContent = "Product page opened in a new tab. Copy the direct address of its product photo and paste it into Product Photography.";
  } catch { $("productImportMessage").textContent = "Enter a valid HTTP or HTTPS product page URL."; }
});

// Save a new product


// Save a new product to AWS
$("addProduct").onclick = async () => {
  if (!ownerLoggedIn) {
    return alert("Please login first.");
  }

  const name = $("pName").value.trim();
  const brand = $("pBrand").value.trim();
  const description = $("pDescription").value.trim();
  const price = Number($("pPrice").value);
  const stock = Number($("pStock").value);
  const hsnId = $("pHsn").value;

  if (
    !name ||
    $("pPrice").value === "" ||
    $("pStock").value === "" ||
    !Number.isFinite(price) || price < 0 ||
    !Number.isFinite(stock) || stock < 0
  ) {
    alert("Enter a product name, valid price and stock.");
    return;
  }

  const purchasePrice = $("pPurchasePrice").value === ""
    ? 0
    : Number($("pPurchasePrice").value);

  if (!Number.isFinite(purchasePrice) || purchasePrice < 0) {
    alert("Enter a valid purchase price.");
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

  const imageUrl = $("pImageUrl").value.trim();

  const imageFile = $("pImageFile").files?.[0];

  if (imageFile) {
    alert(
      "Device photo uploads are not yet connected to AWS S3. Please use a direct public image URL for now."
    );
    return;
  }

  const button = $("addProduct");
  button.disabled = true;
  button.textContent = "Saving...";

  try {
    const auth = await getCognitoSession();

    if (!auth) {
      throw new Error("Please sign in again as owner.");
    }

    const token = auth.session.getIdToken().getJwtToken();

    const response = await fetch(
      "https://um9yeqkxp8.execute-api.ap-south-1.amazonaws.com/products",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + token
        },
        body: JSON.stringify({
          name,
          brand,
          description,
          image_url: imageUrl || null,
          price,
          stock,
          active: true,
          hsn: hsnData?.hsn_code || null,
          gst: hsnData?.gst_rate ?? 0
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || result.error || "AWS could not save the product."
      );
    }

    [
      "pName",
      "pBrand",
      "pDescription",
      "pImageUrl",
      "pPrice",
      "pPurchasePrice",
      "pStock"
    ].forEach(id => $(id).value = "");

    $("pHsn").value = "";
    $("pImageFile").value = "";
    $("productImagePreview").removeAttribute("src");
    $("productImagePreview").classList.add("hidden");
    $("productImageEmpty")?.classList.remove("hidden");

    await loadProducts();

    alert("Product saved successfully to AWS.");

  } catch (error) {
    console.error("AWS product save error:", error);
    alert(error.message || "Could not save product.");
  } finally {
    button.disabled = false;
    button.textContent = "Save product";
  }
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

  // Save delivery charge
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
  if (!currentUser || currentRole !== "customer") {
    $("customerAuthMessage").textContent = "Please create a customer account or sign in before placing an order.";
    $("customerAuth").scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  const name = $("custName").value.trim();
  const phone = $("custPhone").value.replace(/\D/g, "");
  const address = $("custAddress").value.trim();

  if (!cart.length) {
    alert("Please add a product to your cart.");
    return;
  }

  if (!name || !address) {
    alert("Enter your name and delivery address.");
    return;
  }
  if (!/^[6-9]\d{9}$/.test(phone)) {
    alert("Enter a valid 10-digit Indian mobile number starting with 6, 7, 8 or 9.");
    $("custPhone").focus();
    return;
  }

  const km = calculatedDeliveryKm;

  if (!Number.isFinite(km) || km <= 0) {
    alert("Please enter a valid delivery distance in kilometres.");
    return;
  }

  const deliveryCharge = Math.round((km * JT_DELIVERY_RATE_PER_KM + Number.EPSILON) * 100) / 100;
  const bill = calculateCartBill(cart, deliveryCharge);
  const total = bill.subtotal;
  const gstAmount = bill.gst;
  const finalTotal = bill.total;
  const cgstAmount = Number((gstAmount / 2).toFixed(2));
  const sgstAmount = Number((gstAmount - cgstAmount).toFixed(2));
  const igstAmount = 0;

  const { data: savedOrder, error } = await db.from("orders").insert({
    customer_id: currentUser.id,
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
  calculatedDeliveryKm = 0;
  if ($("deliveryStatus")) $("deliveryStatus").textContent = "Enter complete delivery address to calculate road distance.";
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

  const { error } = await db.rpc("set_customer_order_payment", {
    p_order_id: currentOrderId,
    p_payment_method: choice.value === "full" ? "Full UPI" : "75% UPI + 25% COD",
    p_advance_amount: amount
  });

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
  const list = $("hsnList");
  const dropdown = $("pHsn");

  if (list) list.textContent = "Loading HSN records...";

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

    if (c === '"' && quoted && text[i + 1] === '"') {
      cell += '"';
      i++;
    } else if (c === '"') {
      quoted = !quoted;
    } else if (c === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some(v => v !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += c;
    }
  }

  row.push(cell.trim());
  if (row.some(v => v !== "")) rows.push(row);
  if (rows.length < 2) return [];

  const headers = rows.shift().map(h =>
    h.toLowerCase().replace(/[\s-]+/g, "_")
  );

  return rows.map(values =>
    Object.fromEntries(headers.map((h, i) => [h, values[i] || ""]))
  );
}

function normalizeHsnRow(row) {
  const hsn_code = String(
    row.hsn_code ?? row.hsn ?? row.code ?? ""
  ).trim();

  const description = String(
    row.description ?? row.desc ?? ""
  ).trim();

  const gstRaw = row.gst_rate ?? row.gst ?? row.tax_rate ?? 18;
  const gst_rate = Number(String(gstRaw).replace(/%/g, "").trim());

  const verifiedRaw = row.verified;

  const verified = verifiedRaw === true ||
    ["true", "yes", "1", "verified"].includes(
      String(verifiedRaw).toLowerCase()
    );

  if (
    !/^[0-9]{4,8}$/.test(hsn_code) ||
    !description ||
    !Number.isFinite(gst_rate) ||
    gst_rate < 0 ||
    gst_rate > 100
  ) return null;

  return { hsn_code, description, gst_rate, verified, active: true };
}

async function saveHsnWithoutDuplicate(record) {
  const found = await db.from("hsn_master")
    .select("id")
    .eq("hsn_code", record.hsn_code)
    .limit(1);

  if (found.error) throw found.error;

  if (found.data?.length) {
    const updated = await db.from("hsn_master")
      .update({
        description: record.description,
        gst_rate: record.gst_rate,
        verified: record.verified,
        active: true
      })
      .eq("id", found.data[0].id);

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
      raw = Array.isArray(parsed)
        ? parsed
        : (parsed.records || parsed.hsn || []);
    } else {
      raw = parseHsnCsv(content);
    }

    if (!Array.isArray(raw) || !raw.length) {
      throw new Error("No HSN rows found. Check the file format.");
    }

    let inserted = 0, updated = 0, skipped = 0;

    for (const item of raw) {
      const record = normalizeHsnRow(item || {});

      if (!record) {
        skipped++;
        continue;
      }

      const result = await saveHsnWithoutDuplicate(record);

      if (result === "inserted") inserted++;
      else updated++;
    }

    await loadHsn();

    alert(`HSN import complete. Added: ${inserted}, updated: ${updated}, skipped: ${skipped}.`);
    $("hsnImportFile").value = "";
  } catch (err) {
    message(err);
  }
};

$("addHsn").onclick = async () => {
  const hsn_code = $("hsnCode").value.trim();
  const description = $("hsnDescription").value.trim();
  const gst_rate = Number($("hsnGstRate").value);
  const verified = $("hsnVerified").checked;

  if (
    !/^[0-9]{4,8}$/.test(hsn_code) ||
    !description ||
    !Number.isFinite(gst_rate) ||
    gst_rate < 0 ||
    gst_rate > 100
  ) {
    alert("Enter a valid HSN code, description and GST rate.");
    return;
  }

  try {
    await saveHsnWithoutDuplicate({
      hsn_code,
      description,
      gst_rate,
      verified,
      active: true
    });
  } catch (error) {
    return message(error);
  }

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

// Restore the signed-in Cognito user when the app starts.

async function startApp() {
  await refreshAuthState();
}

if (
  "serviceWorker" in navigator &&
  location.protocol.startsWith("http")
) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

startApp();
