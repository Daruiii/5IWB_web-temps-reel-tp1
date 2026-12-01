const STEPS = ["preparing", "shipped", "delivered"];

const orderId = new URLSearchParams(window.location.search).get("id");
const title = document.getElementById("title");
const summary = document.getElementById("summary");
const statusSlot = document.getElementById("status");
const steps = document.querySelectorAll("#steps li");
const connection = document.getElementById("connection");
const log = document.getElementById("log");

let products = [];
let hasReceivedOrder = false;

function renderSteps(status) {
  const currentIndex = STEPS.indexOf(status);
  steps.forEach((step, index) => {
    step.classList.toggle("done", currentIndex !== -1 && index < currentIndex);
    step.classList.toggle("current", index === currentIndex);
  });
}

function renderOrder(order) {
  hasReceivedOrder = true;
  const productName = products.find((product) => product.id === order.productId)?.name ?? `produit #${order.productId}`;
  title.textContent = `Commande n° ${order.id}`;
  summary.textContent = `${order.quantity} × ${productName}, passée le ${new Date(order.createdAt).toLocaleString("fr-FR")}`;
  statusSlot.replaceChildren(createStatusBadge(order.status));
  renderSteps(order.status);
}

function addLogLine(eventName, order) {
  const line = document.createElement("li");
  line.textContent = `${new Date().toLocaleTimeString("fr-FR")} — ${eventName} : ${STATUS_LABELS[order.status]}`;
  log.prepend(line);
}

function followOrder() {
  const source = new EventSource(`/api/orders/${encodeURIComponent(orderId)}/events`);

  source.addEventListener("order-snapshot", (event) => renderOrder(JSON.parse(event.data)));
  for (const eventName of ["order-status-changed", "order-cancelled"]) {
    source.addEventListener(eventName, (event) => {
      const order = JSON.parse(event.data);
      renderOrder(order);
      addLogLine(eventName, order);
    });
  }
  source.addEventListener("end", () => {
    source.close();
    connection.textContent = "Commande terminée, suivi arrêté.";
  });
  source.addEventListener("open", () => (connection.textContent = "Suivi en direct"));
  source.addEventListener("error", () => {
    if (source.readyState === EventSource.CLOSED) {
      connection.textContent = hasReceivedOrder ? "Suivi arrêté." : "Commande introuvable.";
    } else {
      connection.textContent = "Connexion perdue, nouvel essai dans 5 secondes…";
    }
  });

  window.addEventListener("pagehide", () => source.close());
}

async function init() {
  if (!orderId) {
    connection.textContent = "Aucune commande indiquée : ajoutez ?id=1 à l'adresse.";
    return;
  }
  products = await fetch("/api/products").then((response) => response.json());
  followOrder();
}

init();
