const flowViews = {
  inbox: document.querySelector("#view-inbox"),
  floor: document.querySelector("#view-floor"),
  signal: document.querySelector("#view-signal"),
  reports: document.querySelector("#view-reports")
};

const flowNames = Object.keys(flowViews);
const seenFlows = new Set();
const counterFrames = new WeakMap();
const animatedCounters = new Set();
const timers = new Set();
const resolutionTimers = new Set();
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const state = {
  activeFlow: "inbox",
  selectedTicket: null,
  resolving: false,
  resolved: false
};

const tickets = {
  maria: {
    name: "Maria K.",
    initials: "MK",
    channel: "Instagram - 9:04 PM",
    message: "hi! ordered the trail runners tuesday, size 10.5 but they're tight. any chance i can swap for an 11?",
    orders: 14,
    product: "Trail Runner",
    variant: "Size 10.5",
    price: "$138",
    pickup: "bought online, pickup was at Oakwood store"
  },
  vip: {
    name: "Thomas R.",
    initials: "TR",
    channel: "Email - 8:46 PM",
    message: "This is the third delayed delivery this month. I need someone to fix this today.",
    orders: 22,
    product: "City Shell Jacket",
    variant: "Size L",
    price: "$248",
    pickup: "ordered online, delivery delayed in transit",
    vip: true
  },
  evan: {
    name: "Evan C.",
    initials: "EC",
    channel: "SMS - 8:31 PM",
    message: "Can I pick up my order at Riverside today?",
    orders: 6,
    product: "Trail Runner",
    variant: "Size 11",
    price: "$138",
    pickup: "bought online, pickup selected at Riverside store"
  },
  sophie: {
    name: "Sophie N.",
    initials: "SN",
    channel: "Web chat - 8:15 PM",
    message: "Do you have the Trail Runners in an 11?",
    orders: 9,
    product: "Trail Runner",
    variant: "Size 11",
    price: "$138",
    pickup: "asked about pickup at Riverside store"
  },
  alex: {
    name: "Alex M.",
    initials: "AM",
    channel: "Email - 7:56 PM",
    message: "Can I return a gift I ordered online?",
    orders: 3,
    product: "Summit Fleece",
    variant: "Size M",
    price: "$98",
    pickup: "bought online, delivered to Riverside"
  },
  jordan: {
    name: "Jordan B.",
    initials: "JB",
    channel: "Instagram - 7:22 PM",
    message: "Is the new hiking pack waterproof?",
    orders: 11,
    product: "Summit Daypack",
    variant: "One size",
    price: "$119",
    pickup: "bought online, pickup was at Oakwood store"
  }
};

const inboxQueue = document.querySelector("#inbox-queue");
const ticketWorkspace = document.querySelector("#ticket-workspace");
const resolveButton = document.querySelector("#resolve-button");
const inboxTyping = document.querySelector("#inbox-typing");
const agentReply = document.querySelector("#agent-reply");
const exchangeOrder = document.querySelector("#exchange-order");
const customerOrders = document.querySelector("#customer-orders [data-count]");
const automationRate = document.querySelector("#automation-rate");
const stockCheckButton = document.querySelector("#stock-check");
const stockResult = document.querySelector("#stock-result");
const holdButton = document.querySelector("#hold-button");
const holdConfirmation = document.querySelector("#hold-confirmation");
const hqQuestion = document.querySelector("#hq-question");
const hqTyping = document.querySelector("#hq-typing");
const hqAnswer = document.querySelector("#hq-answer");
const hqError = document.querySelector("#hq-error");
const askHqButton = document.querySelector("#ask-hq");
const storeSelector = document.querySelector("#store-selector");
const storeMenu = document.querySelector("#store-menu");

function formatCount(value, format) {
  const rounded = Math.round(value);
  if (format === "percent") return `${rounded}%`;
  if (format === "orders") return `${rounded} orders`;
  if (format === "times") return `${rounded}x`;
  if (format === "comma") return new Intl.NumberFormat("en-US").format(rounded);
  return String(rounded);
}

function animateCounter(element, target, from = 0) {
  const previousFrame = counterFrames.get(element);
  if (previousFrame) cancelAnimationFrame(previousFrame);
  animatedCounters.delete(element);

  const format = element.dataset.countFormat || "";
  if (prefersReducedMotion) {
    element.dataset.count = String(target);
    element.textContent = formatCount(target, format);
    return;
  }

  const startedAt = performance.now();
  animatedCounters.add(element);
  element.dataset.count = String(target);
  element.textContent = formatCount(from, format);

  const tick = (now) => {
    const progress = Math.min((now - startedAt) / 600, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = from + (target - from) * eased;
    element.textContent = formatCount(current, format);

    if (progress < 1) {
      counterFrames.set(element, requestAnimationFrame(tick));
    } else {
      counterFrames.delete(element);
      animatedCounters.delete(element);
    }
  };

  counterFrames.set(element, requestAnimationFrame(tick));
}

function animateCounters(root) {
  root.querySelectorAll("[data-count]").forEach((element) => {
    if (element.closest("[hidden]")) return;
    animateCounter(element, Number(element.dataset.count));
  });
}

function setTimer(callback, delay, timerGroup = timers) {
  const timer = window.setTimeout(() => {
    timerGroup.delete(timer);
    callback();
  }, delay);
  timerGroup.add(timer);
  return timer;
}

function clearTimerGroup(timerGroup) {
  timerGroup.forEach((timer) => window.clearTimeout(timer));
  timerGroup.clear();
}

function clearTimers() {
  clearTimerGroup(timers);
  clearTimerGroup(resolutionTimers);
}

function showSkeleton(view) {
  if (prefersReducedMotion) return;
  const skeleton = view.querySelector(".flow-skeleton");
  if (!skeleton) return;

  skeleton.classList.add("is-active");
  setTimer(() => skeleton.classList.remove("is-active"), 400);
}

function showFlow(name) {
  if (!flowViews[name]) return;

  state.activeFlow = name;
  flowNames.forEach((flow) => {
    const view = flowViews[flow];
    view.hidden = flow !== name;
  });

  document.querySelectorAll("[data-flow]").forEach((button) => {
    const isActive = button.dataset.flow === name;
    button.classList.toggle("is-active", isActive);
    if (isActive) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });

  const view = flowViews[name];
  if (!seenFlows.has(name)) {
    seenFlows.add(name);
    showSkeleton(view);
  }
  animateCounters(view);
}

function setCustomerCount(count, animate = true) {
  customerOrders.dataset.count = String(count);
  customerOrders.textContent = String(count);
  if (animate) animateCounter(customerOrders, count);
}

function setAutomationRate(rate, animate = true) {
  const current = Number(automationRate.textContent.replace(/[^\d]/g, "")) || 0;
  automationRate.dataset.count = String(rate);
  automationRate.textContent = formatCount(rate, "percent");
  if (animate) animateCounter(automationRate, rate, current);
}

function clearResolutionTimers() {
  clearTimerGroup(resolutionTimers);
  state.resolving = false;
  if (resolveButton) {
    resolveButton.disabled = false;
    resolveButton.textContent = "Let AI resolve";
  }
  inboxTyping.hidden = true;
  agentReply.hidden = true;
  exchangeOrder.hidden = true;
}

function renderTicket(ticketId) {
  const ticket = tickets[ticketId];
  if (!ticket) return;

  state.selectedTicket = ticketId;
  document.querySelectorAll(".conversation-row").forEach((row) => {
    const selected = row.dataset.ticket === ticketId;
    row.classList.toggle("is-selected", selected);
    row.setAttribute("aria-pressed", String(selected));
  });

  document.querySelector("#thread-avatar").textContent = ticket.initials;
  document.querySelector("#thread-customer-name").textContent = ticket.name;
  document.querySelector("#thread-channel").textContent = ticket.channel;
  document.querySelector("#customer-message-text").textContent = ticket.message;
  document.querySelector("#customer-avatar").textContent = ticket.initials;
  document.querySelector("#customer-name").textContent = ticket.name;
  document.querySelector("#customer-product").textContent = ticket.product;
  document.querySelector("#customer-product-variant").textContent = ticket.variant;
  document.querySelector("#customer-price").textContent = ticket.price;
  document.querySelector("#customer-pickup").textContent = ticket.pickup;
  setCustomerCount(ticketId === "maria" && state.resolved ? 15 : ticket.orders, false);

  const vip = Boolean(ticket.vip);
  const resolved = ticketId === "maria" && state.resolved;
  const status = document.querySelector("#ticket-status");
  const confidence = document.querySelector("#confidence-label");
  const guidance = document.querySelector("#agent-guidance");
  const assignee = document.querySelector("#agent-assignee");

  status.classList.toggle("is-escalated", vip);
  status.classList.toggle("is-resolved", resolved);
  status.textContent = vip ? "Escalated" : resolved ? "Resolved by AI" : "Open";
  confidence.textContent = vip ? "Low confidence" : "High confidence";
  guidance.textContent = vip
    ? "Low confidence - sent to your team with full history"
    : "Order and store availability are confirmed. Ready to resolve.";
  assignee.hidden = !vip;
  resolveButton.hidden = vip;
  resolveButton.disabled = resolved;
  resolveButton.textContent = resolved ? "Resolved by AI" : "Let AI resolve";
  document.querySelector("#agent-footnote").textContent = vip
    ? "Assigned to Sarah with the full conversation history."
    : "Review the suggested action before it is sent.";
  document.querySelector("#thread-footer-text").textContent = vip
    ? "Escalated to Sarah with full history"
    : resolved
      ? "Resolved by Relay AI"
      : "AI can resolve this request";
  document.querySelector("#reply-message-label").textContent = resolved ? "Sent by Relay" : "AI reply draft";
  agentReply.hidden = !resolved;
  exchangeOrder.hidden = !resolved;
  setAutomationRate(state.resolved ? 58 : 57, false);
  animateCounters(ticketWorkspace);
}

function openTicket(ticketId) {
  if (state.resolving) clearResolutionTimers();
  inboxQueue.hidden = true;
  ticketWorkspace.hidden = false;
  renderTicket(ticketId);
}

function backToQueue() {
  if (state.resolving) clearResolutionTimers();
  ticketWorkspace.hidden = true;
  inboxQueue.hidden = false;
}

function resolveWithAi() {
  if (state.resolving || state.resolved || !state.selectedTicket || tickets[state.selectedTicket].vip) return;

  state.resolving = true;
  resolveButton.disabled = true;
  resolveButton.textContent = "Resolving...";
  inboxTyping.hidden = false;
  document.querySelector("#ticket-status").textContent = "In progress";
  document.querySelector("#thread-footer-text").textContent = "Relay is checking stock and preparing the exchange";

  setTimer(() => {
    inboxTyping.hidden = true;
    agentReply.hidden = false;
    document.querySelector("#reply-message-label").textContent = "AI reply draft";
  }, 1000, resolutionTimers);

  setTimer(() => {
    exchangeOrder.hidden = false;
    setCustomerCount(15);
  }, 2000, resolutionTimers);

  setTimer(() => {
    state.resolving = false;
    state.resolved = true;
    resolveButton.textContent = "Resolved by AI";
    document.querySelector("#ticket-status").textContent = "Resolved by AI";
    document.querySelector("#ticket-status").classList.add("is-resolved");
    document.querySelector("#reply-message-label").textContent = "Sent by Relay";
    document.querySelector("#thread-footer-text").textContent = "Resolved by Relay AI";
    document.querySelector("#agent-footnote").textContent = "Exchange confirmed. Pickup is ready for tomorrow.";
    setAutomationRate(58);
  }, 3000, resolutionTimers);
}

function handleStockCheck() {
  stockResult.hidden = false;
  stockCheckButton.textContent = "Stock updated";
}

function holdForCustomer() {
  holdConfirmation.hidden = false;
  holdButton.textContent = "Held for customer";
  holdButton.disabled = true;
}

function askHeadquarters() {
  if (!hqQuestion.value.trim()) {
    hqError.hidden = false;
    hqError.textContent = "Enter a question for HQ support.";
    return;
  }

  hqError.hidden = true;
  hqAnswer.hidden = true;
  hqTyping.hidden = false;
  askHqButton.disabled = true;
  setTimer(() => {
    hqTyping.hidden = true;
    hqAnswer.hidden = false;
    askHqButton.disabled = false;
  }, 2000);
}

function resetDemo() {
  clearTimers();
  animatedCounters.forEach((element) => {
    const frame = counterFrames.get(element);
    if (frame) cancelAnimationFrame(frame);
    counterFrames.delete(element);
  });
  animatedCounters.clear();
  document.querySelectorAll(".flow-skeleton").forEach((skeleton) => skeleton.classList.remove("is-active"));
  state.resolving = false;
  state.resolved = false;
  state.selectedTicket = null;
  inboxQueue.hidden = false;
  ticketWorkspace.hidden = true;
  document.querySelectorAll(".conversation-row").forEach((row) => {
    row.classList.remove("is-selected");
    row.setAttribute("aria-pressed", "false");
  });
  resolveButton.disabled = false;
  resolveButton.hidden = false;
  resolveButton.textContent = "Let AI resolve";
  inboxTyping.hidden = true;
  agentReply.hidden = true;
  exchangeOrder.hidden = true;
  document.querySelector("#ticket-status").textContent = "Open";
  document.querySelector("#ticket-status").classList.remove("is-resolved", "is-escalated");
  document.querySelector("#confidence-label").textContent = "High confidence";
  document.querySelector("#agent-guidance").textContent = "Order and store availability are confirmed. Ready to resolve.";
  document.querySelector("#agent-assignee").hidden = true;
  document.querySelector("#agent-footnote").textContent = "Review the suggested action before it is sent.";
  document.querySelector("#thread-footer-text").textContent = "AI can resolve this request";
  document.querySelector("#reply-message-label").textContent = "AI reply draft";
  setCustomerCount(14, false);
  setAutomationRate(57, false);

  stockResult.hidden = true;
  stockCheckButton.disabled = false;
  stockCheckButton.textContent = "Stock check";
  holdButton.disabled = false;
  holdButton.textContent = "Hold for customer";
  holdConfirmation.hidden = true;
  hqQuestion.value = "customer wants to return online order at the counter";
  hqTyping.hidden = true;
  hqAnswer.hidden = true;
  hqError.hidden = true;
  askHqButton.disabled = false;
  document.querySelectorAll(".location-option").forEach((option, index) => {
    const selected = index === 0;
    option.classList.toggle("is-selected", selected);
    option.setAttribute("aria-pressed", String(selected));
  });
  storeSelector.querySelector("span").textContent = "Riverside Outfitters - 12 locations";
  storeSelector.setAttribute("aria-expanded", "false");
  storeMenu.hidden = true;
  showFlow("inbox");
}

document.querySelectorAll("[data-flow]").forEach((button) => {
  button.addEventListener("click", () => showFlow(button.dataset.flow));
});

document.querySelectorAll(".conversation-row").forEach((row) => {
  row.addEventListener("click", () => openTicket(row.dataset.ticket));
});

document.querySelector("#back-to-queue").addEventListener("click", backToQueue);
resolveButton.addEventListener("click", resolveWithAi);
stockCheckButton.addEventListener("click", handleStockCheck);
holdButton.addEventListener("click", holdForCustomer);
askHqButton.addEventListener("click", askHeadquarters);
document.querySelector("#reset-demo").addEventListener("click", resetDemo);

storeSelector.addEventListener("click", () => {
  const isExpanded = storeSelector.getAttribute("aria-expanded") === "true";
  storeSelector.setAttribute("aria-expanded", String(!isExpanded));
  storeMenu.hidden = isExpanded;
});

document.querySelectorAll(".location-option").forEach((option) => {
  option.addEventListener("click", () => {
    document.querySelectorAll(".location-option").forEach((item) => {
      const selected = item === option;
      item.classList.toggle("is-selected", selected);
      item.setAttribute("aria-pressed", String(selected));
    });
    storeSelector.querySelector("span").textContent = option.textContent;
    storeSelector.setAttribute("aria-expanded", "false");
    storeMenu.hidden = true;
  });
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".store-select-wrap")) {
    storeSelector.setAttribute("aria-expanded", "false");
    storeMenu.hidden = true;
  }
});

document.addEventListener("keydown", (event) => {
  if (event.target.closest("input, textarea, select, [contenteditable='true']")) return;

  if (event.key.toLowerCase() === "r") {
    event.preventDefault();
    resetDemo();
    return;
  }

  const flow = { "1": "inbox", "2": "floor", "3": "signal", "4": "reports" }[event.key];
  if (flow) {
    event.preventDefault();
    showFlow(flow);
  }

  if (event.key === "Escape") {
    storeSelector.setAttribute("aria-expanded", "false");
    storeMenu.hidden = true;
  }
});

showFlow("inbox");
