const state = { users: [], products: [], orders: [] };

const productsBody = document.getElementById("products");
const ordersBody = document.getElementById("orders");
const orderForm = document.getElementById("order-form");
const formError = document.getElementById("form-error");
const actionError = document.getElementById("action-error");
const connection = document.getElementById("connection");

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json" },
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error);
  return body;
}

function findName(items, id) {
  return items.find((item) => item.id === id)?.name ?? `#${id}`;
}

function fillSelect(select, items) {
  select.replaceChildren(...items.map((item) => new Option(item.name, item.id)));
}

function renderProducts() {
  productsBody.replaceChildren(
    ...state.products.map((product) => {
      const row = document.createElement("tr");
      row.insertCell().textContent = product.name;
      const stockCell = row.insertCell();
      stockCell.className = "number";
      stockCell.textContent = product.stock;
      return row;
    }),
  );
}

function createActionButton(label, onClick, className = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.className = className;
  button.addEventListener("click", onClick);
  return button;
}

async function changeStatus(orderId, status) {
  actionError.textContent = "";
  try {
    await requestJson(`/api/orders/${orderId}`, { method: "PATCH", body: JSON.stringify({ status }) });
  } catch (error) {
    actionError.textContent = error.message;
  }
}

function renderOrderActions(order) {
  const actions = document.createElement("div");
  actions.className = "actions";
  if (order.status === "preparing") {
    actions.append(
      createActionButton("Expédier", () => changeStatus(order.id, "shipped")),
      createActionButton("Annuler", () => changeStatus(order.id, "cancelled"), "danger"),
    );
  }
  if (order.status === "shipped") {
    actions.append(createActionButton("Livrer", () => changeStatus(order.id, "delivered")));
  }
  const trackingLink = document.createElement("a");
  trackingLink.href = `/order.html?id=${order.id}`;
  trackingLink.target = "_blank";
  trackingLink.textContent = "Suivre";
  actions.append(trackingLink);
  return actions;
}

function renderOrders() {
  const newestFirst = [...state.orders].sort((a, b) => b.id - a.id);
  ordersBody.replaceChildren(
    ...newestFirst.map((order) => {
      const row = document.createElement("tr");
      row.insertCell().textContent = order.id;
      row.insertCell().textContent = findName(state.users, order.userId);
      row.insertCell().textContent = findName(state.products, order.productId);
      row.insertCell().textContent = order.quantity;
      row.insertCell().append(createStatusBadge(order.status));
      row.insertCell().append(renderOrderActions(order));
      return row;
    }),
  );
}

function upsert(items, updatedItem) {
  const index = items.findIndex((item) => item.id === updatedItem.id);
  if (index === -1) items.push(updatedItem);
  else items[index] = updatedItem;
}

function listenToShopEvents() {
  const source = new EventSource("/api/events");
  const onOrderEvent = (event) => {
    upsert(state.orders, JSON.parse(event.data));
    renderOrders();
  };
  source.addEventListener("order-created", onOrderEvent);
  source.addEventListener("order-status-changed", onOrderEvent);
  source.addEventListener("order-cancelled", onOrderEvent);
  source.addEventListener("stock-changed", (event) => {
    upsert(state.products, JSON.parse(event.data));
    renderProducts();
  });
  source.addEventListener("open", () => (connection.textContent = "Mises à jour en direct"));
  source.addEventListener("error", () => (connection.textContent = "Connexion perdue, nouvel essai…"));
}

orderForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  formError.textContent = "";
  const formData = new FormData(orderForm);
  const order = {
    userId: Number(formData.get("userId")),
    productId: Number(formData.get("productId")),
    quantity: Number(formData.get("quantity")),
  };
  try {
    await requestJson("/api/orders", { method: "POST", body: JSON.stringify(order) });
  } catch (error) {
    formError.textContent = error.message;
  }
});

async function init() {
  [state.users, state.products, state.orders] = await Promise.all([
    requestJson("/api/users"),
    requestJson("/api/products"),
    requestJson("/api/orders"),
  ]);
  fillSelect(document.getElementById("user-select"), state.users);
  fillSelect(document.getElementById("product-select"), state.products);
  renderProducts();
  renderOrders();
  listenToShopEvents();
}

init();
