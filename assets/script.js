const CONFIG = {
  contactEmail: "kkjournals2014@gmail.com",
  whatsappNumber: "919990091467",
};

const toggle = document.querySelector("[data-menu-toggle]");
toggle?.addEventListener("click", () => {
  const menu = document.querySelector("[data-menu]");
  const open = menu.classList.toggle("open");
  toggle.setAttribute("aria-expanded", String(open));
});
document.querySelectorAll("[data-contact-email]").forEach((a) => {
  a.textContent = CONFIG.contactEmail;
  a.href = "mailto:" + CONFIG.contactEmail;
});
document
  .querySelectorAll("[data-whatsapp]")
  .forEach((a) => (a.href = "https://wa.me/" + CONFIG.whatsappNumber));
document
  .querySelectorAll("[data-year]")
  .forEach((a) => (a.textContent = new Date().getFullYear()));

async function submitLocalEnquiry(form, payload, status) {
  const submit = form.querySelector('[type="submit"]');
  const originalLabel = submit.textContent;
  submit.disabled = true;
  submit.textContent = "Sending…";
  status.textContent = "";
  try {
    if (location.protocol === "file:") {
      throw new Error(
        "Please open the contact page from the website server: http://127.0.0.1:3000/contact.html",
      );
    }
    const response = await fetch("/api/enquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok)
      throw new Error(result.error || "The enquiry could not be saved.");
    status.textContent = result.message || "Your enquiry was received.";
    if (result.emailed) {
      form.reset();
    } else if (result.saved) {
      const body = [
        `Name: ${payload.name}`,
        `Email: ${payload.email}`,
        payload.phone ? `Phone: ${payload.phone}` : "",
        payload.alternatePhone ? `Alternate Phone: ${payload.alternatePhone}` : "",
        payload.city ? `City: ${payload.city}` : "",
        payload.state ? `State: ${payload.state}` : "",
        payload.qualification ? `Qualification: ${payload.qualification}` : "",
        `Service: ${payload.service}`,
        "",
        payload.requirements,
      ]
        .filter(Boolean)
        .join("\n");
      const link = document.createElement("a");
      link.href = `mailto:${CONFIG.contactEmail}?subject=${encodeURIComponent(`Website enquiry from ${payload.name}`)}&body=${encodeURIComponent(body)}`;
      link.textContent = "Open an email draft to send this enquiry";
      link.style.display = "block";
      link.style.marginTop = "0.5rem";
      status.append(document.createElement("br"), link);
    }
  } catch (error) {
    status.textContent =
      error instanceof TypeError
        ? "Could not reach the website server. Open the site at http://127.0.0.1:3000/contact.html and try again."
        : error.message || "Could not send the enquiry. Please try again.";
  } finally {
    submit.disabled = false;
    submit.textContent = originalLabel;
  }
}

const form = document.addEventListener("DOMContentLoaded", function () {
    const form = document.querySelector("[data-enquiry-form]");
    if (!form) return;

    const statusEl = form.querySelector("[data-form-status]");
    const phoneInput = form.querySelector("#phone");
    const altMobileInput = form.querySelector("#altMobile");

    // Phone fields mein sirf numbers type hone dena
    [phoneInput, altMobileInput].forEach((input) => {
      if (!input) return;
      input.addEventListener("input", function () {
        this.value = this.value.replace(/\D/g, "").slice(0, 10);
      });
    });

    form.addEventListener("submit", function (e) {
      const name = form.name.value.trim();
      const phone = form.phone.value.trim();
      const altMobile = form.altMobile.value.trim();
      const email = form.email.value.trim();
      const city = form.city.value.trim();
      const state = form.state.value.trim();
      const qualification = form.qualification.value;
      const service = form.service.value;
      const message = form.message.value.trim();
      const agree = form.agree.checked;

      const nameRegex = /^[A-Za-z\s\.]{2,120}$/;
      const textRegex = /^[A-Za-z\s]{2,}$/;
      const phoneRegex = /^[6-9]\d{9}$/;
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

      let errorMessage = "";
      let invalidField = null;

      if (!nameRegex.test(name)) {
        errorMessage = "Please enter a valid full name (letters only, min 2 characters).";
        invalidField = form.name;
      } else if (!phoneRegex.test(phone)) {
        errorMessage = "Please enter a valid 10-digit mobile number.";
        invalidField = form.phone;
      } else if (altMobile !== "" && !phoneRegex.test(altMobile)) {
        errorMessage = "Please enter a valid 10-digit WhatsApp / Alternate number.";
        invalidField = form.altMobile;
      } else if (!emailRegex.test(email)) {
        errorMessage = "Please enter a valid email address.";
        invalidField = form.email;
      } else if (!textRegex.test(city)) {
        errorMessage = "Please enter a valid city name.";
        invalidField = form.city;
      } else if (!textRegex.test(state)) {
        errorMessage = "Please enter a valid state name.";
        invalidField = form.state;
      } else if (!qualification) {
        errorMessage = "Please select your highest qualification.";
        invalidField = form.qualification;
      } else if (!service) {
        errorMessage = "Please select a service or course.";
        invalidField = form.service;
      } else if (message.length < 15) {
        errorMessage = "Please describe your requirements in at least 15 characters.";
        invalidField = form.message;
      } else if (!agree) {
        errorMessage = "Please accept the agreement checkbox to proceed.";
        invalidField = form.agree;
      }

      if (errorMessage) {
        e.preventDefault();
        e.stopImmediatePropagation(); // Agar aapka koi purana submit script laga hai to use rokne ke liye
        if (statusEl) {
          statusEl.textContent = errorMessage;
          statusEl.style.color = "#dc2626";
        }
        if (invalidField) invalidField.focus();
      } else {
        if (statusEl) {
          statusEl.textContent = "";
          statusEl.style.color = "";
        }
      }
    }, true); // 'true' (capture phase) taaki aapke existing form submit handler se pehle validation run ho
  });


const admission = document.querySelector("[data-admission-form]");
if (admission) {
  const status = document.querySelector("[data-admission-status]");
  admission.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!admission.reportValidity()) return;
    const data = new FormData(admission);
    submitLocalEnquiry(
      admission,
      {
        formType: "admission",
        name: data.get("fullName"),
        email: data.get("email"),
        phone: data.get("mobile"),
        alternatePhone: data.get("altMobile"),
        city: data.get("city"),
        state: data.get("state"),
        qualification: data.get("qualification"),
        service: data.get("service"),
        requirements: data.get("message"),
        agree: data.get("agree") === "on",
      },
      status,
    );
  });
}

(() => {
  const carousel = document.querySelector(".home-slider");
  if (!carousel) return;
  const slides = [...carousel.querySelectorAll(".home-slide")],
    dots = [...carousel.querySelectorAll("[data-slide-to]")],
    pause = carousel.querySelector("[data-slide-pause]");
  let index = 0,
    paused = matchMedia("(prefers-reduced-motion: reduce)").matches,
    timer;
  function show(n) {
    index = (n + slides.length) % slides.length;
    slides.forEach((s, i) => (s.hidden = i !== index));
    dots.forEach((d, i) => d.setAttribute("aria-pressed", String(i === index)));
  }
  function stop() {
    clearInterval(timer);
  }
  function start() {
    stop();
    if (!paused && !document.hidden)
      timer = setInterval(() => {
        if (
          !carousel.matches(":hover") &&
          !carousel.contains(document.activeElement)
        )
          show(index + 1);
      }, 2000);
  }
  function manual(n) {
    show(n);
    start();
  }
  carousel
    .querySelector("[data-slide-prev]")
    .addEventListener("click", () => manual(index - 1));
  carousel
    .querySelector("[data-slide-next]")
    .addEventListener("click", () => manual(index + 1));
  dots.forEach((d, i) => d.addEventListener("click", () => manual(i)));
  pause.textContent = paused ? "Play" : "Pause";
  pause.addEventListener("click", () => {
    paused = !paused;
    pause.textContent = paused ? "Play" : "Pause";
    start();
  });
  document.addEventListener("visibilitychange", start);
  let touchX;
  carousel.addEventListener(
    "touchstart",
    (e) => (touchX = e.changedTouches[0].clientX),
    { passive: true },
  );
  carousel.addEventListener(
    "touchend",
    (e) => {
      const delta = e.changedTouches[0].clientX - touchX;
      if (Math.abs(delta) > 50) manual(index + (delta < 0 ? 1 : -1));
    },
    { passive: true },
  );
  start();
})();

// About dropdown: supports mouse, touch and keyboard.
document.querySelectorAll(".nav-dropdown-toggle").forEach((button) => {
  button.addEventListener("click", () => {
    const dropdown = button.closest(".nav-dropdown");
    const open = dropdown.classList.toggle("open");
    button.setAttribute("aria-expanded", String(open));
  });
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    document.querySelectorAll(".nav-dropdown.open").forEach((dropdown) => {
      dropdown.classList.remove("open");
      dropdown
        .querySelector(".nav-dropdown-toggle")
        ?.setAttribute("aria-expanded", "false");
    });
  }
});
