
const translations = {
  uz: {
    home: "Bosh sahifa",
    projects: "Loyihalar",
    services: "Xizmatlar",
    about: "Biz haqimizda",
    contact: "Aloqa",
    eyebrow: "ARXITEKTURA • DIZAYN • 3D",
    heroTitle: 'Kelajakni<br>biz bilan <span>loyihalang.</span>',
    heroDesc: "Har bir makonda o‘ziga xoslik. Har bir loyihada mukammallik.",
    explore: "Loyihalarni ko‘rish ↗",
    introTitle: 'Biz makonlarni emas, <span>kelajakni</span> yaratamiz.',
    introDesc: "ARCHVISION.7 — zamonaviy arxitektura, interyer va 3D vizualizatsiya orqali yangi imkoniyatlarni yaratuvchi ijodiy platforma.",
    projectTitle: "Tanlangan loyihalar",
    serviceTitle: "Bizning xizmatlarimiz",
    s1: "Arxitektura loyihalash",
    s2: "Interyer dizayni",
    s3: "Eksteryer dizayni",
    s4: "3D vizualizatsiya",
    aboutTitle: 'Har bir detalda <span>mukammallik.</span>',
    aboutDesc: "Bizning maqsadimiz — estetikani, qulaylikni va zamonaviy arxitekturani yagona makonda birlashtirish.",
    contactUs: "Biz bilan bog‘laning ↗",
    contactTitle: 'Loyihangizni <span>boshlaymizmi?</span>',
    contactDesc: "G‘oyangizni biz bilan baham ko‘ring.",
    send: "Xabar yuborish ↗",
    name: "Ismingiz",
    phone: "Telefon raqamingiz",
    message: "Loyihangiz haqida yozing...",
    all: "Barchasi",
    houses: "Uylar",
    interior: "Interyer",
    modern: "Zamonaviy",
    formError: "Iltimos, barcha maydonlarni to‘ldiring.",
    formDemo: "Xabar yuborilmadi: GitHub Pages server ishlatmaydi. Saytni Render backendiga joylang."
  },

  ru: {
    home: "Главная",
    projects: "Проекты",
    services: "Услуги",
    about: "О нас",
    contact: "Контакты",
    eyebrow: "АРХИТЕКТУРА • ДИЗАЙН • 3D",
    heroTitle: 'Проектируйте<br><span>будущее</span> вместе с нами.',
    heroDesc: "Уникальность в каждом пространстве. Совершенство в каждом проекте.",
    explore: "Смотреть проекты ↗",
    introTitle: 'Мы создаём не просто пространства, а <span>будущее.</span>',
    introDesc: "ARCHVISION.7 — творческая студия современной архитектуры, интерьера и 3D-визуализации.",
    projectTitle: "Избранные проекты",
    serviceTitle: "Наши услуги",
    s1: "Архитектурное проектирование",
    s2: "Дизайн интерьера",
    s3: "Дизайн экстерьера",
    s4: "3D-визуализация",
    aboutTitle: '<span>Совершенство</span> в каждой детали.',
    aboutDesc: "Наша цель — объединить эстетику, комфорт и современную архитектуру в едином пространстве.",
    contactUs: "Связаться с нами ↗",
    contactTitle: 'Начнём ваш <span>проект?</span>',
    contactDesc: "Поделитесь с нами своей идеей.",
    send: "Отправить сообщение ↗",
    name: "Ваше имя",
    phone: "Ваш номер телефона",
    message: "Расскажите о вашем проекте...",
    all: "Все",
    houses: "Дома",
    interior: "Интерьер",
    modern: "Современные",
    formError: "Пожалуйста, заполните все поля.",
    formDemo: "Сообщение не отправлено: GitHub Pages не запускает сервер. Разместите сайт с backend на Render."
  },

  en: {
    home: "Home",
    projects: "Projects",
    services: "Services",
    about: "About",
    contact: "Contact",
    eyebrow: "ARCHITECTURE • DESIGN • 3D",
    heroTitle: 'Design the<br><span>future</span> with us.',
    heroDesc: "Uniqueness in every space. Excellence in every project.",
    explore: "Explore projects ↗",
    introTitle: 'We create more than spaces. We create the <span>future.</span>',
    introDesc: "ARCHVISION.7 is a creative studio focused on modern architecture, interior design and 3D visualization.",
    projectTitle: "Selected projects",
    serviceTitle: "Our services",
    s1: "Architectural design",
    s2: "Interior design",
    s3: "Exterior design",
    s4: "3D visualization",
    aboutTitle: '<span>Excellence</span> in every detail.',
    aboutDesc: "Our mission is to combine aesthetics, comfort and modern architecture in one space.",
    contactUs: "Contact us ↗",
    contactTitle: 'Shall we start your <span>project?</span>',
    contactDesc: "Share your idea with us.",
    send: "Send message ↗",
    name: "Your name",
    phone: "Your phone number",
    message: "Tell us about your project...",
    all: "All",
    houses: "Houses",
    interior: "Interior",
    modern: "Modern",
    formError: "Please fill in all fields.",
    formDemo: "Message not sent: GitHub Pages cannot run a server. Deploy the site with its backend on Render."
  }
};

const managedContent = {};
// LANGUAGE SWITCHER
const languageSelect = document.getElementById("language");

function changeLanguage(lang) {
  const dictionary = translations[lang];

  document.querySelectorAll("[data-i18n]").forEach(element => {
    const key = element.dataset.i18n;

    if (dictionary[key]) {
      element.innerHTML = dictionary[key];
    }
  });

  document.getElementById("name").placeholder = dictionary.name;
  document.getElementById("phone").placeholder = dictionary.phone;
  document.getElementById("message").placeholder = dictionary.message;

  const filters = document.querySelectorAll(".filter");
  filters[0].textContent = dictionary.all;
  filters[1].textContent = dictionary.houses;
  filters[2].textContent = dictionary.interior;
  filters[3].textContent = dictionary.modern;

  if (lang === "uz") {
    document.querySelectorAll("[data-site-content]").forEach(element => {
      const value = managedContent[element.dataset.siteContent];
      if (value) element.textContent = value;
    });
  }
  document.documentElement.lang = lang;
  localStorage.setItem("archvision-language", lang);
}

const savedLanguage =
  localStorage.getItem("archvision-language") || "uz";

languageSelect.value = savedLanguage;
changeLanguage(savedLanguage);

languageSelect.addEventListener("change", event => {
  changeLanguage(event.target.value);
});

fetch("/api/content").then(response => response.ok ? response.json() : {}).then(content => {
  Object.assign(managedContent, content || {});
  if (languageSelect.value === "uz") {
    document.querySelectorAll("[data-site-content]").forEach(element => {
      const value = managedContent[element.dataset.siteContent];
      if (value) element.textContent = value;
    });
  }
  const contactInfo = document.getElementById("contactInfo");
  if (contactInfo) contactInfo.textContent = [managedContent.contactPhone, managedContent.contactEmail].filter(Boolean).join(" · ");
}).catch(() => {});
loadManagedProjects();
loadManagedServices();

// MOBILE MENU
const menuBtn = document.getElementById("menuBtn");
const nav = document.getElementById("nav");

menuBtn.addEventListener("click", () => {
  nav.classList.toggle("show");
});

document.querySelectorAll(".nav a").forEach(link => {
  link.addEventListener("click", () => {
    nav.classList.remove("show");
  });
});

// PROJECT FILTER
const filterButtons = document.querySelectorAll(".filter");
function filterProjectCards(selected) {
  document.querySelectorAll(".project-card").forEach(card => {
    const categories = (card.dataset.category || "").split(" ");
    card.classList.toggle("hidden", selected !== "all" && !categories.includes(selected));
  });
}
filterButtons.forEach(button => button.addEventListener("click", () => {
  filterButtons.forEach(item => item.classList.remove("active"));
  button.classList.add("active");
  filterProjectCards(button.dataset.filter);
}));
async function loadManagedProjects() {
  try {
    const response = await fetch("/api/projects");
    if (!response.ok) return;
    const projects = await response.json();
    if (!Array.isArray(projects) || !projects.length) return;
    const grid = document.querySelector(".project-grid");
    grid.replaceChildren();
    projects.forEach(project => {
      const card = document.createElement("article");
      card.className = "project-card";
      card.dataset.category = project.category || "other";
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", project.title + " — tafsilot");
      if (project.imageUrl) {
        const image = document.createElement("img");
        image.src = project.imageUrl;
        image.alt = project.title;
        image.loading = "lazy";
        card.append(image);
      }
      const info = document.createElement("div");
      info.className = "project-info";
      const copy = document.createElement("div");
      const title = document.createElement("h3");
      const description = document.createElement("p");
      title.textContent = project.title;
      description.textContent = project.description || project.category || "";
      copy.append(title, description);
      const arrow = document.createElement("span");
      arrow.textContent = "↗";
      info.append(copy, arrow);
      card.append(info);
      const openDetails = () => {
        let dialog = document.getElementById("projectDetail");
        if (!dialog) {
          dialog = document.createElement("dialog");
          dialog.id = "projectDetail";
          dialog.className = "project-dialog";
          const close = document.createElement("button");
          close.className = "project-dialog-close";
          close.type = "button";
          close.textContent = "×";
          close.setAttribute("aria-label", "Yopish");
          close.onclick = () => dialog.close();
          dialog.append(close, document.createElement("h2"), document.createElement("p"));
          dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
          document.body.append(dialog);
        }
        dialog.querySelector("h2").textContent = project.title;
        dialog.querySelector("p").textContent = project.description || "";
        dialog.showModal();
      };
      card.addEventListener("click", openDetails);
      card.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openDetails(); } });
      grid.append(card);
    });
    filterProjectCards(document.querySelector(".filter.active")?.dataset.filter || "all");
  } catch (_) { /* Static Pages keeps its built-in portfolio. */ }
}
async function loadManagedServices() {
  try {
    const response = await fetch("/api/services");
    if (!response.ok) return;
    const services = await response.json();
    if (!Array.isArray(services) || !services.length) return;
    const list = document.querySelector(".service-list");
    list.replaceChildren();
    services.forEach((service, index) => {
      const row = document.createElement("div");
      row.className = "service-item";
      const number = document.createElement("span");
      number.textContent = String(index + 1).padStart(2, "0");
      const title = document.createElement("h3");
      title.textContent = service.title;
      const arrow = document.createElement("span");
      arrow.textContent = "↗";
      row.append(number, title, arrow);
      list.append(row);
    });
  } catch (_) { /* Use built-in service list when the API is unavailable. */ }
}

const contactForm = document.getElementById("contactForm");
const formStatus = document.getElementById("formStatus");

contactForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const lang = languageSelect.value;

  const data = {
    name: document.getElementById("name").value.trim(),
    phone: document.getElementById("phone").value.trim(),
    message: document.getElementById("message").value.trim()
  };

  if (!data.name || !data.phone || !data.message) {
    formStatus.textContent = translations[lang].formError;
    return;
  }

  const button = contactForm.querySelector("button[type='submit']");
  button.disabled = true;
  button.textContent = "Yuborilmoqda...";

  try {
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data)
    });

    let result = {};
    try { result = await response.json(); } catch (_) {}
    if (!response.ok) {
      if (response.status === 404) throw new Error(translations[lang].formDemo);
      throw new Error(result.message || translations[lang].formDemo);
    }

    formStatus.textContent = result.message;
    contactForm.reset();

  } catch (error) {
    formStatus.textContent = error instanceof TypeError ? translations[lang].formDemo : (error.message || translations[lang].formDemo);
  } finally {
    button.disabled = false;
    button.textContent = translations[lang].send;
  }
});
