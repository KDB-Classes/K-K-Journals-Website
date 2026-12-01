let allData = [];
let filteredData = [];

const loginSection = document.getElementById("loginSection");
const dashboardSection = document.getElementById("dashboardSection");
const loginError = document.getElementById("loginError");

async function fetchEnquiries() {
  try {
    const res = await fetch("/api/admin/enquiries", { credentials: "same-origin" });
    if (!res.ok) {
      loginSection.classList.remove("hidden");
      dashboardSection.classList.add("hidden");
      return;
    }
    const data = await res.json();
    allData = data.enquiries || [];
    loginSection.classList.add("hidden");
    dashboardSection.classList.remove("hidden");
    applyFilters();
  } catch {
    loginSection.classList.remove("hidden");
  }
}

fetchEnquiries();

// Login Form Submit
document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.textContent = "";
  const btn = document.getElementById("loginBtn");
  btn.disabled = true;
  btn.textContent = "Verifying...";

  try {
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        username: document.getElementById("adminUserInput").value.trim(),
        password: document.getElementById("adminPassInput").value,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Login failed.");
    document.getElementById("adminPassInput").value = "";
    await fetchEnquiries();
  } catch (err) {
    loginError.textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = "Secure Login";
  }
});

// Toggle Forgot Password View
const loginView = document.getElementById("loginView");
const forgotView = document.getElementById("forgotView");
const forgotMsg = document.getElementById("forgotMsg");

document.getElementById("showForgotBtn").addEventListener("click", () => {
  loginView.classList.add("hidden");
  forgotView.classList.remove("hidden");
  forgotMsg.textContent = "";
});

document.getElementById("backToLoginBtn").addEventListener("click", () => {
  forgotView.classList.add("hidden");
  loginView.classList.remove("hidden");
  loginError.textContent = "";
});

// Send OTP
document.getElementById("sendOtpBtn").addEventListener("click", async () => {
  const btn = document.getElementById("sendOtpBtn");
  btn.disabled = true;
  btn.textContent = "Sending OTP...";
  forgotMsg.textContent = "";
  try {
    const res = await fetch("/api/admin/forgot-otp", { method: "POST" });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to send OTP.");
    forgotMsg.style.color = "#059669";
    forgotMsg.textContent = data.message;
  } catch (err) {
    forgotMsg.style.color = "#dc2626";
    forgotMsg.textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = "Resend OTP to Admin Gmail";
  }
});

// Reset Password with OTP
document.getElementById("resetOtpForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("resetPassSubmitBtn");
  btn.disabled = true;
  forgotMsg.textContent = "";
  try {
    const res = await fetch("/api/admin/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        otp: document.getElementById("otpInput").value.trim(),
        newPassword: document.getElementById("resetNewPassInput").value,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Reset failed.");
    forgotMsg.style.color = "#059669";
    forgotMsg.textContent = data.message;
    document.getElementById("resetOtpForm").reset();
    setTimeout(() => {
      forgotView.classList.add("hidden");
      loginView.classList.remove("hidden");
    }, 1800);
  } catch (err) {
    forgotMsg.style.color = "#dc2626";
    forgotMsg.textContent = err.message;
  } finally {
    btn.disabled = false;
  }
});

// Change Password Modal (Inside Dashboard)
const changePassModal = document.getElementById("changePassModal");
const changePassMsg = document.getElementById("changePassMsg");

document.getElementById("openChangePassBtn").addEventListener("click", () => {
  changePassMsg.textContent = "";
  document.getElementById("changePassForm").reset();
  changePassModal.classList.remove("hidden");
});

document.getElementById("closeChangePassBtn").addEventListener("click", () => {
  changePassModal.classList.add("hidden");
});

document.getElementById("changePassForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  changePassMsg.textContent = "";
  try {
    const res = await fetch("/api/admin/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        oldPassword: document.getElementById("oldPassInput").value,
        newPassword: document.getElementById("newPassInput").value,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to update password.");
    changePassMsg.style.color = "#059669";
    changePassMsg.textContent = data.message;
    setTimeout(() => location.reload(), 1500);
  } catch (err) {
    changePassMsg.style.color = "#dc2626";
    changePassMsg.textContent = err.message;
  }
});

// Logout
document.getElementById("logoutBtn").addEventListener("click", async () => {
  await fetch("/api/admin/logout", { method: "POST", credentials: "same-origin" });
  location.reload();
});

// Filters & Sorting
document.getElementById("monthFilter").addEventListener("change", () => {
  if (document.getElementById("monthFilter").value) document.getElementById("dayFilter").value = "";
  applyFilters();
});
document.getElementById("dayFilter").addEventListener("change", () => {
  if (document.getElementById("dayFilter").value) document.getElementById("monthFilter").value = "";
  applyFilters();
});

["searchInput", "typeFilter", "sortOrder"].forEach((id) => {
  document.getElementById(id).addEventListener("input", applyFilters);
});

document.getElementById("resetFiltersBtn").addEventListener("click", () => {
  document.getElementById("searchInput").value = "";
  document.getElementById("monthFilter").value = "";
  document.getElementById("dayFilter").value = "";
  document.getElementById("typeFilter").value = "";
  document.getElementById("sortOrder").value = "newest";
  applyFilters();
});

function toLocalYMD(isoStr) {
  const d = new Date(isoStr);
  if (isNaN(d)) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function applyFilters() {
  const q = document.getElementById("searchInput").value.toLowerCase().trim();
  const monthVal = document.getElementById("monthFilter").value;
  const dayVal = document.getElementById("dayFilter").value;
  const typeVal = document.getElementById("typeFilter").value;
  const sortVal = document.getElementById("sortOrder").value;

  filteredData = allData.filter((item) => {
    const localDate = toLocalYMD(item.submittedAt);
    if (monthVal && !localDate.startsWith(monthVal)) return false;
    if (dayVal && localDate !== dayVal) return false;
    if (typeVal && item.formType !== typeVal) return false;
    if (q) {
      const blob = `${item.name} ${item.email} ${item.phone} ${item.alternatePhone} ${item.city} ${item.state} ${item.service}`.toLowerCase();
      if (!blob.includes(q)) return false;
    }
    return true;
  });

  filteredData.sort((a, b) => {
    const tA = new Date(a.submittedAt).getTime() || 0;
    const tB = new Date(b.submittedAt).getTime() || 0;
    return sortVal === "newest" ? tB - tA : tA - tB;
  });

  renderTable();
}

function escapeHtml(str) {
  return String(str || "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[m]));
}

function renderTable() {
  document.getElementById("statTotal").textContent = filteredData.length;
  document.getElementById("statContact").textContent = filteredData.filter((x) => x.formType === "Contact").length;
  document.getElementById("statAdmission").textContent = filteredData.filter((x) => x.formType === "Admission").length;

  const tbody = document.getElementById("tableBody");
  if (filteredData.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding: 2rem; color: #6b7280;">No enquiries found for the selected filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = filteredData
    .map((item) => {
      const dateObj = new Date(item.submittedAt);
      const formattedDate = isNaN(dateObj)
        ? item.submittedAt
        : dateObj.toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          });
      const badgeClass = item.formType === "Admission" ? "badge-admission" : "badge-contact";

      return `
      <tr>
        <td style="white-space:nowrap;">${escapeHtml(formattedDate)}</td>
        <td><span class="badge ${badgeClass}">${escapeHtml(item.formType)}</span></td>
        <td>
          <strong>${escapeHtml(item.name)}</strong><br/>
          <small style="color:#6b7280;">${escapeHtml(item.qualification)}</small>
        </td>
        <td>
          <div>📞 ${escapeHtml(item.phone)}</div>
          ${item.alternatePhone ? `<div style="font-size:0.8rem; color:#059669;">💬 ${escapeHtml(item.alternatePhone)}</div>` : ""}
          <div style="font-size:0.82rem;"><a href="mailto:${escapeHtml(item.email)}">${escapeHtml(item.email)}</a></div>
        </td>
        <td>${escapeHtml(item.city)}${item.state ? ", " + escapeHtml(item.state) : ""}</td>
        <td><strong>${escapeHtml(item.service)}</strong></td>
        <td><div class="req-text">${escapeHtml(item.requirements)}</div></td>
        <td>
          <button class="btn btn-danger" onclick="deleteEnquiry('${escapeHtml(item.submittedAt)}')">Delete</button>
        </td>
      </tr>
    `;
    })
    .join("");
}

async function deleteEnquiry(submittedAt) {
  if (!confirm("Do you want to permanently delete this inquiry??")) return;
  try {
    const res = await fetch("/api/admin/enquiries", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ submittedAt }),
    });
    if (!res.ok) throw new Error("Delete failed");
    allData = allData.filter((item) => item.submittedAt !== submittedAt);
    applyFilters();
  } catch (err) {
    alert("Could not delete enquiry: " + err.message);
  }
}

document.getElementById("exportBtn").addEventListener("click", () => {
  if (filteredData.length === 0) return alert("There is no data to download.");
  const headers = ["Submitted At", "Form Type", "Name", "Email", "Phone", "Alternate Phone", "City", "State", "Qualification", "Service", "Requirements"];
  const csvRows = [headers.join(",")];
  filteredData.forEach((r) => {
    const row = [r.submittedAt, r.formType, r.name, r.email, r.phone, r.alternatePhone, r.city, r.state, r.qualification, r.service, r.requirements].map(
      (v) => `"${String(v || "").replace(/"/g, '""')}"`
    );
    csvRows.push(row.join(","));
  });
  const blob = new Blob([csvRows.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `KK_Journals_Enquiries_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});
