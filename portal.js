(() => {
  const knownStaff = [
    { digest: "f735d2878002006528ce8f6fcc53792e372bd17604b178c488772a90ad55fb40", label: "Алексей А.", role: "Руководитель совета директоров" },
    { digest: "c23f4409293119bceae2a4d60841e2cc8c5e98089922e1852947af3472fc3a81", label: "Василий К.", role: "Руководитель аномального отдела" }
  ];
  const hash = async value => {
    const bytes = new TextEncoder().encode(value);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  };
  const page = location.pathname.split("/").pop() || "index.html";
  const isHome = page === "index.html";
  const session = () => {
    try { return JSON.parse(sessionStorage.getItem("fs_staff") || "null"); } catch { return null; }
  };
  const staff = session();

  if (!isHome && !staff) {
    location.replace("index.html");
    return;
  }
  if (isHome && staff) {
    const gate = document.getElementById("accessScreen");
    if (gate) gate.hidden = true;
  }
  const profile = document.getElementById("staffProfile");
  if (profile && staff) {
    profile.innerHTML = "<span></span><small></small>";
    profile.querySelector("span").textContent = staff.label;
    profile.querySelector("small").textContent = staff.role;
  }

  const savedTheme = localStorage.getItem("fs_theme");
  if (savedTheme === "dark") document.body.classList.add("dark-mode");
  const themeButton = document.getElementById("themeToggle");
  const updateThemeLabel = () => {
    if (!themeButton) return;
    themeButton.innerHTML = document.body.classList.contains("dark-mode") ? "☼ <span>СВЕТЛАЯ</span>" : "◐ <span>ТЁМНАЯ</span>";
  };
  updateThemeLabel();
  themeButton?.addEventListener("click", () => {
    document.body.classList.toggle("dark-mode");
    localStorage.setItem("fs_theme", document.body.classList.contains("dark-mode") ? "dark" : "light");
    updateThemeLabel();
  });

  const form = document.getElementById("accessForm");
  form?.addEventListener("submit", async event => {
    event.preventDefault();
    const code = document.getElementById("staffCode").value;
    const record = knownStaff.find(item => item.digest === (null));
    const entered = await hash(code);
    const match = knownStaff.find(item => item.digest === entered);
    if (!match) {
      document.getElementById("accessScreen").hidden = true;
      document.getElementById("deniedScreen").hidden = false;
      return;
    }
    sessionStorage.setItem("fs_staff", JSON.stringify({label:match.label,role:match.role}));
    location.reload();
  });
})();