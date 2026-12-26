const $ = id => document.getElementById(id);
const KEY = "jaiswalTradersPwa_v1";
const starter = {products:[], orders:[]};
let data;
try { data = JSON.parse(localStorage.getItem(KEY)) || starter; } catch { data = starter; }
let cart = [];
let hindi = false;
function save(){localStorage.setItem(KEY,JSON.stringify(data));render();}
function money(n){return "₹"+Number(n||0).toFixed(2);}
function render(){
  const q = ($("search").value||"").toLowerCase();
  $("catalogue").innerHTML = data.products.filter(p=>(p.name+" "+p.brand).toLowerCase().includes(q)).map((p,i)=>`<article class="product"><h4>${esc(p.name)}</h4><p>${esc(p.brand||"")}</p><p><b>${money(p.price)}</b></p><p>Stock: ${p.stock}</p><button class="primary" data-add="${data.products.indexOf(p)}">Add to cart</button></article>`).join("") || '<p class="hint">No products added yet. The shop owner can add products in the Owner section.</p>';
  $("cart").innerHTML = cart.map((c,i)=>`<p>${esc(c.name)} — ${money(c.price)} <button data-remove="${i}" class="outline">Remove</button></p>`).join("") || '<p class="hint">Your cart is empty.</p>';
  $("ownerProducts").innerHTML = data.products.map((p,i)=>`<div class="order">${esc(p.name)} · ${esc(p.brand)} · ${money(p.price)} · Stock ${p.stock} <button class="outline" data-delete="${i}">Delete</button></div>`).join("") || '<p class="hint">No products yet.</p>';
  $("orders").innerHTML = data.orders.map(o=>`<div class="order"><b>${esc(o.name)}</b> (${esc(o.phone)})<p>${esc(o.address)}</p><p>${o.items.map(x=>esc(x.name)).join(", ")}</p><b>${money(o.total)}</b><p class="hint">${esc(o.date)}</p></div>`).join("") || '<p class="hint">No order requests yet.</p>';
  $("productCount").textContent=data.products.length; $("orderCount").textContent=data.orders.length;
}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".page").forEach(p=>p.classList.toggle("hidden",p.id!==b.dataset.page));}));
$("searchBtn").onclick=render; $("search").addEventListener("input",render);
$("catalogue").addEventListener("click",e=>{const b=e.target.closest("[data-add]");if(b){const p=data.products[Number(b.dataset.add)];if(p){cart.push({...p});render();}}});
$("cart").addEventListener("click",e=>{const b=e.target.closest("[data-remove]");if(b){cart.splice(Number(b.dataset.remove),1);render();}});
$("addProduct").onclick=()=>{const name=$("pName").value.trim(),price=Number($("pPrice").value),stock=Number($("pStock").value);if(!name||!Number.isFinite(price)||price<0||!Number.isFinite(stock)||stock<0){alert("Enter a product name, valid price and stock quantity.");return;}data.products.push({name,brand:$("pBrand").value.trim(),price,stock});["pName","pBrand","pPrice","pStock"].forEach(id=>$(id).value="");save();alert("Product saved on this device.");};
$("ownerProducts").addEventListener("click",e=>{const b=e.target.closest("[data-delete]");if(b&&confirm("Delete this product?")){data.products.splice(Number(b.dataset.delete),1);save();}});
$("placeOrder").onclick=()=>{const name=$("custName").value.trim(),phone=$("custPhone").value.trim(),address=$("custAddress").value.trim();if(!cart.length){alert("Please add a product to your cart.");return;}if(!name||!phone||!address){alert("Please enter your name, mobile number and delivery address.");return;}const total=cart.reduce((s,p)=>s+Number(p.price),0);data.orders.push({name,phone,address,items:[...cart],total,date:new Date().toLocaleString()});cart=[];save();alert("Order request saved on this device. Contact the shop to confirm delivery charges and payment.");};
$("exportData").onclick=()=>{const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="jaiswal-traders-data.json";a.click();URL.revokeObjectURL(a.href);};
$("langBtn").onclick=()=>{hindi=!hindi;$("langBtn").textContent=hindi?"English":"हिन्दी";$("welcomeTitle").textContent=hindi?"जायसवाल ट्रेडर्स में आपका स्वागत है":"Welcome to Jaiswal Traders";$("welcomeText").textContent=hindi?"उत्पाद देखें और ऑर्डर अनुरोध भेजें।":"Browse products and send your order request.";};
if("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(()=>{});
render();
