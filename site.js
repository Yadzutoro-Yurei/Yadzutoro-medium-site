const one = selector => document.querySelector(selector);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const money = new Intl.NumberFormat("ru-RU", {minimumFractionDigits: 0});
const price = amount => money.format(amount) + " ₽";

document.title = crew.name + " · " + crew.headline.join(" ");
document.querySelectorAll("[data-brand]").forEach(node => node.textContent = crew.name);
document.querySelectorAll("[data-area]").forEach(node => node.textContent = crew.area);
document.querySelectorAll("#headline span").forEach((node, i) => node.textContent = crew.headline[i]);
one(".intro").textContent = crew.intro;
one("#demo").hidden = !crew.demo;

const toggle = one(".toggle");
function setMenu(open) {
  toggle.setAttribute("aria-expanded", String(open));
  one("#menu").classList.toggle("open", open);
}
toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
document.addEventListener("click", event => {
  if (!toggle.contains(event.target)) setMenu(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && one("#menu").classList.contains("open")) {
    setMenu(false);
    toggle.focus();
  }
});

const photos = [...document.querySelectorAll(".scene")];
const captions = ["Гостиная · Настенная сплит-система", "Спальня · Скрытая вентиляция", "Офис · Кассетный кондиционер"];
let active = 0;
function switchScene(step) {
  active = (active + step + photos.length) % photos.length;
  photos.forEach((image, index) => {
    image.classList.toggle("current", index === active);
    image.setAttribute("aria-hidden", String(index !== active));
  });
  one("#position").textContent = String(active + 1).padStart(2, "0");
  one(".track").style.setProperty("--offset", active * 100 + "%");
  const caption = one(".caption");
  caption.textContent = captions[active];
  if (!reducedMotion.matches) caption.animate([{ opacity: .2 }, { opacity: 1 }], 480);
}
one("#prev").addEventListener("click", () => switchScene(-1));
one("#next").addEventListener("click", () => switchScene(1));
let touchStart;
one(".hero").addEventListener("touchstart", event => {
  touchStart = event.touches.length === 1 ? event.touches[0] : null;
}, { passive: true });
one(".hero").addEventListener("touchend", event => {
  if (!touchStart) return;
  const deltaX = event.changedTouches[0].clientX - touchStart.clientX;
  const deltaY = event.changedTouches[0].clientY - touchStart.clientY;
  if (Math.abs(deltaX) > Math.max(55, 1.5 * Math.abs(deltaY))) switchScene(deltaX < 0 ? 1 : -1);
  touchStart = null;
}, { passive: true });

const service = one("#service");
const quantity = one("#quantity");
const options = crew.services.flatMap(group => group.options);
const selected = () => options[service.selectedIndex];

function updateEstimate() {
  const valid = quantity.validity.valid;
  const count = quantity.valueAsNumber;
  const current = selected();
  one("#minus").disabled = valid && count <= 1;
  one("#plus").disabled = valid && count >= 99;
  one(".error").hidden = valid;
  one("#scope").textContent = current.scope;
  one("#unit").textContent = valid ? price(current.price) + " × " + count + " шт." : "Стоимость работ";
  one("#result").textContent = valid ? "от " + price(current.price * count) : "—";
}

function addService(group) {
  const groupOptions = document.createElement("optgroup");
  groupOptions.label = group.name;
  const firstOption = service.options.length;
  for (const work of group.options) groupOptions.append(new Option(work.name, work.name));
  service.append(groupOptions);

  const article = document.createElement("article");
  article.className = "service";
  const ns = "http://www.w3.org/2000/svg";
  const icon = document.createElementNS(ns, "svg");
  const symbol = document.createElementNS(ns, "use");
  symbol.setAttribute("href", "#" + group.icon);
  icon.setAttribute("aria-hidden", "true");
  icon.append(symbol);
  const title = document.createElement("h3");
  title.textContent = group.name;
  const description = document.createElement("p");
  description.textContent = group.description;
  const rate = document.createElement("div");
  rate.className = "rate";
  group.options.forEach((item, index) => {
    const choose = document.createElement("a");
    const value = document.createElement("strong");
    choose.href = "#estimate";
    choose.textContent = item.short || item.name;
    value.textContent = "от " + price(item.price);
    choose.append(value);
    choose.setAttribute("aria-label", item.name + ", " + value.textContent + ". Рассчитать");
    choose.addEventListener("click", () => {
      service.selectedIndex = firstOption + index;
      updateEstimate();
    });
    rate.append(choose);
  });
  article.append(icon, title, description, rate);
  one("#service-list").append(article);
}

crew.services.forEach(addService);
one("#calculator").addEventListener("input", updateEstimate);
for (const [id, delta] of [["#minus", -1], ["#plus", 1]]) {
  one(id).addEventListener("click", () => {
    const next = quantity.validity.valid ? quantity.valueAsNumber + delta : 1;
    quantity.value = Math.max(1, Math.min(99, next));
    updateEstimate();
  });
}
updateEstimate();

const dialog = one("dialog");
const draft = one("#draft");
const contact = one("#contact-link");
if (/^(https:\/\/|tel:\+|mailto:)/.test(crew.contactUrl)) {
  contact.href = crew.contactUrl;
  contact.hidden = false;
  one("#demo-note").hidden = true;
}

function openMessage(message) {
  draft.value = message;
  one("#status").textContent = "";
  dialog.showModal();
}
document.querySelectorAll("[data-discuss]").forEach(button => {
  button.addEventListener("click", () => openMessage("Здравствуйте! Хочу обсудить выбор оборудования и стоимость установки. "));
});
one("#calculator").addEventListener("submit", event => {
  event.preventDefault();
  const total = price(quantity.valueAsNumber * selected().price);
  openMessage(`Здравствуйте! Меня интересует услуга «${selected().name}», ${quantity.value} шт. На сайте получилось от ${total} за работу. Что ещё потребуется для точной сметы?`);
});
one(".close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
});
draft.addEventListener("input", () => one("#status").textContent = "");
one("#copy").addEventListener("click", async () => {
  if (!draft.value.trim()) {
    one("#status").textContent = "Введите текст сообщения.";
    draft.focus();
    return;
  }
  try {
    await navigator.clipboard.writeText(draft.value);
    one("#status").textContent = "Текст скопирован.";
  } catch {
    draft.focus();
    draft.select();
    one("#status").textContent = "Текст выделен. Выберите «Копировать» в меню выделения.";
  }
});

if ("IntersectionObserver" in window && !reducedMotion.matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      if (reducedMotion.matches) continue;
      entry.target.animate([
        { opacity: .3, transform: "translateY(16px)" },
        { opacity: 1, transform: "translateY(0)" }
      ], { duration: 540, easing: "cubic-bezier(.22,.7,.25,1)" });
    }
  }, { threshold: .08 });
  document.querySelectorAll("[data-reveal], .service").forEach(node => observer.observe(node));
}

