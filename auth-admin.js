(() => {
  const firebaseConfig = {
    apiKey: "AIzaSyCC3LKplppOu2Ceig6oNzeGPgYbYQk1uzg",
    authDomain: "torneo-fifa-27.firebaseapp.com",
    databaseURL: "https://torneo-fifa-27-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "torneo-fifa-27",
    storageBucket: "torneo-fifa-27.firebasestorage.app",
    messagingSenderId: "325810974810",
    appId: "1:325810974810:web:6e2cc03779eb609c276863"
  };

  const ALLOWED_ADMIN_EMAILS = [
    "flavio.university7@gmail.com",
    "xmizuma@gmail.com"
  ].map((e) => e.trim().toLowerCase());

  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }
  const auth = firebase.auth();

  // Forza il salvataggio permanente della sessione sul dispositivo (telefono e PC)
  auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});

  function openLoginModal() {
    if (window.__isTorneoAdmin) return; // Già autenticato: non chiede di nuovo la password
    injectSecretLoginModal();
    const modal = document.getElementById("secret-admin-modal");
    if (modal) {
      modal.style.display = "flex";
      const emailInput = document.getElementById("secret-email");
      if (emailInput) emailInput.focus();
    }
  }

  function injectSecretLoginModal() {
    if (document.getElementById("secret-admin-modal")) return;
    const modal = document.createElement("div");
    modal.id = "secret-admin-modal";
    modal.style.cssText =
      "display:none;position:fixed;inset:0;z-index:9999999;background:rgba(5,13,28,0.92);align-items:center;justify-content:center;padding:16px;";
    modal.innerHTML = `
      <div style="width:100%;max-width:380px;background:#0f172a;border:1px solid #38bdf8;border-radius:12px;padding:20px;color:#fff;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <strong style="color:#38bdf8;font-size:15px;">Accesso Riservato Staff</strong>
          <button type="button" id="secret-modal-close" style="background:none;border:none;color:#94a3b8;font-size:18px;cursor:pointer;">✕</button>
        </div>
        <form id="secret-login-form" style="display:flex;flex-direction:column;gap:10px;">
          <input type="email" id="secret-email" name="email" required placeholder="Email Admin" autocomplete="username"
            style="padding:10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#fff;font-size:14px;" />
          <input type="password" id="secret-pass" name="password" required placeholder="Password" autocomplete="current-password"
            style="padding:10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#fff;font-size:14px;" />
          <button type="submit" id="secret-submit"
            style="padding:10px;border-radius:8px;border:none;background:#0284c7;color:#fff;font-weight:700;cursor:pointer;">
            Entra
          </button>
        </form>
        <div id="secret-login-msg" style="margin-top:8px;font-size:13px;color:#f87171;"></div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById("secret-modal-close").addEventListener("click", () => {
      modal.style.display = "none";
    });

    document.getElementById("secret-login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("secret-email").value.trim();
      const pass = document.getElementById("secret-pass").value;
      const msgEl = document.getElementById("secret-login-msg");
      const btn = document.getElementById("secret-submit");

      msgEl.textContent = "";
      btn.disabled = true;
      try {
        await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
        const cred = await auth.signInWithEmailAndPassword(email, pass);
        const userEmail = (cred.user.email || "").trim().toLowerCase();
        if (!ALLOWED_ADMIN_EMAILS.includes(userEmail)) {
          await auth.signOut();
          msgEl.textContent = "Account non autorizzato.";
        } else {
          document.getElementById("secret-pass").value = "";
          modal.style.display = "none";
        }
      } catch (err) {
        msgEl.textContent = "Credenziali non valide o errore di rete.";
      } finally {
        btn.disabled = false;
      }
    });
  }

  // 1. Trigger Touch/Click: 7 tap/clic rapidi sul logo entro 2,5 secondi totali
  function setupLogoTrigger() {
    const logo = document.getElementById("channel-logo") || document.querySelector(".channel-brand");
    if (!logo) return;

    const REQUIRED_TAPS = 7;
    const WINDOW_MS = 2500;
    let tapCount = 0;
    let firstTapTime = 0;
    let tapTimer = null;

    logo.addEventListener("click", () => {
      if (window.__isTorneoAdmin) return;
      const now = Date.now();

      // Al primo tap (o se sono già passati più di 2,5s dal primo tap) avvia la finestra fissa
      if (tapCount === 0 || now - firstTapTime > WINDOW_MS) {
        tapCount = 1;
        firstTapTime = now;
        clearTimeout(tapTimer);
        tapTimer = setTimeout(() => {
          tapCount = 0;
          firstTapTime = 0;
        }, WINDOW_MS);
        return;
      }

      tapCount++;
      if (tapCount >= REQUIRED_TAPS) {
        tapCount = 0;
        firstTapTime = 0;
        clearTimeout(tapTimer);
        openLoginModal();
      }
    });
  }

  // 2. Trigger PC Tastiera: Ctrl + Shift + A (oppure Cmd + Shift + A su Mac)
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "a") {
      e.preventDefault();
      openLoginModal();
    }
  });

  function applyAdminState(user) {
    const email = user && user.email ? user.email.trim().toLowerCase() : "";
    const isAdmin = Boolean(user && ALLOWED_ADMIN_EMAILS.includes(email));

    document.body.classList.toggle("is-admin-authenticated", isAdmin);
    window.__isTorneoAdmin = isAdmin;
    window.__isAdminAuthenticated = isAdmin;

    window.getAdminAuthToken = async () => {
      if (!auth.currentUser) return "";
      return await auth.currentUser.getIdToken();
    };

    window.dispatchEvent(
      new CustomEvent("torneo-admin-auth-change", {
        detail: { isAdmin, email: isAdmin ? email : "" }
      })
    );
  }

  document.addEventListener("DOMContentLoaded", setupLogoTrigger);
  auth.onAuthStateChanged(async (user) => {
    const email = user && user.email ? user.email.trim().toLowerCase() : "";
    if (user && !ALLOWED_ADMIN_EMAILS.includes(email)) {
      await auth.signOut();
      applyAdminState(null);
      return;
    }
    applyAdminState(user);
  });
})();