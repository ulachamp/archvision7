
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
    formDemo: "Forma tayyor. Xabar yuborish uchun server ulanishi hali sozlanmagan."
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
    formDemo: "Форма готова. Подключение сервера для отправки сообщений ещё не настроено."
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
    formDemo: "The form is ready. A server connection is still needed to send messages."
  }
};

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
const projectCards = document.querySelectorAll(".project-card");

filterButtons.forEach(button => {
  button.addEventListener("click", () => {
    filterButtons.forEach(item => item.classList.remove("active"));
    button.classList.add("active");

    const selected = button.dataset.filter;

    projectCards.forEach(card => {
      const categories = card.dataset.category.split(" ");

      if (selected === "all" || categories.includes(selected)) {
        card.classList.remove("hidden");
      } else {
        card.classList.add("hidden");
      }
    });
  });
});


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

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message);
    }

    formStatus.textContent = result.message;
    contactForm.reset();

  } catch (error) {
    formStatus.textContent = error.message || "Xatolik yuz berdi.";
  } finally {
    button.disabled = false;
    button.textContent = translations[lang].send;
  }
});
