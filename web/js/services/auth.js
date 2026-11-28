/* Optional Google sign-in. Off when config.googleClientId is "". */

export function createAuth(clientId, onChange = () => {}) {
  let token = null, email = "";
  try { token = sessionStorage.getItem("speak.tok"); email = sessionStorage.getItem("speak.email") || ""; } catch (e) {}

  function set(t) {
    token = t;
    try {
      email = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).email || "";
      sessionStorage.setItem("speak.tok", t);
      sessionStorage.setItem("speak.email", email);
    } catch (e) {}
    onChange();
  }

  if (clientId) {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => {
      google.accounts.id.initialize({client_id: clientId, callback: r => set(r.credential), auto_select: true, itp_support: true});
      if (!token) google.accounts.id.prompt();
    };
    document.head.appendChild(s);
  }

  return {
    enabled: !!clientId,
    token: () => token,
    email: () => email,
    signIn: () => window.google && google.accounts.id.prompt(),
    signOut() { token = null; try { sessionStorage.removeItem("speak.tok"); } catch (e) {} onChange(); },
  };
}
