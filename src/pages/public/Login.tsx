import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { useAppDispatch } from "../../stores/hooks";
import { setUser } from "../../stores/auth/authSlice";
import { login } from "../../stores/auth/authServices";
import { PATHS } from "../../router/paths";

type Role = "admin" | "partner" | "business";

export default function Login() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [email, setEmail] = useState(() => {
    try { return localStorage.getItem("rb-login-email") ?? ""; } catch { return ""; }
  });
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(() => {
    try { return !!localStorage.getItem("rb-login-email"); } catch { return false; }
  });
  const [role, setRole] = useState<Role | "">("");
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState<"forgot" | "help" | null>(null);
  const [resetEmail, setResetEmail] = useState("");
  const [modalStatus, setModalStatus] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (remember) localStorage.setItem("rb-login-email", email);
      else localStorage.removeItem("rb-login-email");
    } catch {}
    setLoading(true);
    try {
      const user = await login(email, password);
      if (user) dispatch(setUser(user));
      navigate(PATHS.DASHBOARD);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Error al iniciar sesión");
    } finally {
      setLoading(false);
    }
  }

  function openModal(type: "forgot" | "help") {
    setShowModal(type);
    setResetEmail(email);
    setModalStatus("");
    dialogRef.current?.showModal();
  }

  function closeModal() {
    setShowModal(null);
    dialogRef.current?.close();
  }

  const ROLES: { value: Role; label: string }[] = [
    { value: "admin", label: "Administrador" },
    { value: "partner", label: "Partners" },
    { value: "business", label: "Negocios" },
  ];

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&family=Poppins:wght@500;600;700&display=swap');
        .rb-login{margin:0;min-height:100svh;font:14px Montserrat,Arial,sans-serif;color:#15392f}
        .rb-main{display:grid;grid-template-columns:45% 55%;min-height:100svh}
        @media(max-width:768px){.rb-main{grid-template-columns:1fr}.rb-brand{display:none}}
        .rb-brand{position:relative;isolation:isolate;background:#064e3b;color:#fff;padding:48px clamp(28px,5vw,80px);display:flex;flex-direction:column;justify-content:space-between;overflow:hidden}
        .rb-brand::before{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,#064e3b 0%,#064e3be8 34%,#064e3b55 75%,#064e3be8 100%),url('/login-bg.jpg') center/cover no-repeat}
        .rb-brand .mark{height:56px;width:auto}
        .rb-brand .word{font-family:Poppins,sans-serif;font-size:clamp(22px,3vw,32px);font-weight:700;margin-top:16px;letter-spacing:-0.5px}
        .rb-brand .word span{color:#ffc928}
        .rb-brand h1{font-family:Poppins,sans-serif;font-size:clamp(24px,3.5vw,38px);font-weight:700;line-height:1.2;margin:16px 0 12px}
        .rb-brand h1 span{color:#ffc928}
        .rb-brand p{opacity:.8;line-height:1.6;max-width:360px;margin:0}
        .rb-brand small{opacity:.5;font-size:12px}
        .rb-eyebrow{font-size:11px;letter-spacing:.1em;text-transform:uppercase;opacity:.7;margin-bottom:8px}
        .rb-access{display:flex;flex-direction:column;background:#fcfaf5}
        .rb-top{display:flex;justify-content:space-between;align-items:center;padding:20px 40px;border-bottom:1px solid #e8f0ea}
        .rb-top a{color:#064e3b;text-decoration:none;font-size:13px;font-weight:500}
        .rb-top a:hover{text-decoration:underline}
        .rb-top span{font-size:12px;color:#52675f}
        .rb-panel{flex:1;display:flex;align-items:center;justify-content:center;padding:48px 40px}
        .rb-inner{width:100%;max-width:420px}
        .rb-inner .eyebrow{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#009d91;font-weight:600;margin-bottom:8px}
        .rb-inner h2{font-family:Poppins,sans-serif;font-size:28px;font-weight:700;color:#064e3b;margin:0 0 6px}
        .rb-inner .muted{color:#52675f;margin:0 0 24px}
        .rb-roles{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:20px}
        .rb-role{border:1.5px solid #d7dfd9;border-radius:8px;padding:10px 8px;cursor:pointer;background:white;font-size:12px;font-weight:500;color:#52675f;transition:all .15s;font-family:inherit}
        .rb-role:hover{border-color:#009d91;color:#009d91}
        .rb-role.on{border-color:#064e3b;background:#eaf5ef;color:#064e3b;font-weight:600}
        .rb-label{display:block;font-size:13px;font-weight:600;color:#064e3b;margin-bottom:6px}
        .rb-fw{margin-bottom:16px}
        .rb-ctrl{width:100%;padding:11px 14px;border:1.5px solid #d7dfd9;border-radius:8px;font-size:14px;color:#15392f;background:white;transition:border-color .15s;box-sizing:border-box;font-family:inherit}
        .rb-ctrl:focus{border-color:#009d91;outline:none}
        .rb-pw{position:relative}
        .rb-pw .rb-ctrl{padding-right:72px}
        .rb-toggle{position:absolute;right:12px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;font-size:12px;font-weight:600;color:#009d91;padding:4px;font-family:inherit}
        .rb-opts{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;font-size:13px}
        .rb-opts label{display:flex;align-items:center;gap:6px;cursor:pointer;color:#52675f}
        .rb-opts a{color:#009d91;text-decoration:none;font-weight:500}
        .rb-opts a:hover{text-decoration:underline}
        .rb-submit{width:100%;padding:13px;background:#ffc928;color:#064e3b;border:none;border-radius:8px;font-size:15px;font-weight:700;cursor:pointer;transition:background .15s;font-family:inherit}
        .rb-submit:hover:not(:disabled){background:#f5bc1a}
        .rb-submit:disabled{opacity:.6;cursor:not-allowed}
        .rb-help{margin-top:20px;text-align:center;font-size:13px;color:#52675f}
        .rb-help a{color:#009d91;font-weight:500}
        .rb-footer{padding:20px 40px;text-align:center;font-size:12px;color:#52675f;border-top:1px solid #e8f0ea}
        dialog{border-radius:12px;border:none;padding:32px;max-width:400px;width:90%;box-shadow:0 8px 40px rgba(0,0,0,.15);font-family:Montserrat,Arial,sans-serif}
        dialog::backdrop{background:rgba(0,0,0,.4)}
        .dlg-close{position:absolute;top:16px;right:16px;background:none;border:none;cursor:pointer;font-size:20px;color:#52675f}
        dialog h2{font-family:Poppins,sans-serif;font-size:20px;color:#064e3b;margin:0 0 8px}
        dialog .muted{color:#52675f;margin-bottom:20px}
        dialog p[role=status]{color:#009d91;font-size:13px;margin-top:12px}
        dialog{position:relative}
      `}</style>

      <div className="rb-login">
        <main className="rb-main">
          {/* Brand panel */}
          <aside className="rb-brand">
            <div>
              <img className="mark" src="/logo-horizontal.png" alt="RutaBrasil" />
              <div className="word">rutabrasil<span>.co</span></div>
            </div>
            <div>
              <div className="rb-eyebrow">Portal de gestión</div>
              <h1>Conectamos Brasil.<br /><span>Creamos oportunidades.</span></h1>
              <p>Un espacio para gestionar, colaborar y hacer crecer nuestra comunidad de viajes y negocios.</p>
            </div>
            <small>Maragogi, Alagoas · Brasil</small>
          </aside>

          {/* Access panel */}
          <section className="rb-access">
            <header className="rb-top">
              <a href="https://rutabrasil.co/">← Volver al sitio</a>
              <span>Portal privado</span>
            </header>

            <div className="rb-panel">
              <div className="rb-inner">
                <div className="eyebrow">Bienvenido a tu espacio</div>
                <h2>Inicia sesión</h2>
                <p className="muted">Accede a tu cuenta para continuar.</p>

                <form onSubmit={handleSubmit}>
                  <fieldset style={{ border: 0, padding: 0, margin: "0 0 20px", minWidth: 0 }}>
                    <legend className="rb-label">Selecciona tu perfil</legend>
                    <div className="rb-roles">
                      {ROLES.map(r => (
                        <button
                          key={r.value}
                          type="button"
                          className={`rb-role${role === r.value ? " on" : ""}`}
                          onClick={() => setRole(r.value)}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <div className="rb-fw">
                    <label className="rb-label" htmlFor="email">Correo electrónico</label>
                    <input
                      className="rb-ctrl"
                      id="email"
                      type="email"
                      autoComplete="username"
                      placeholder="nombre@empresa.com"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div className="rb-fw">
                    <label className="rb-label" htmlFor="password">Contraseña</label>
                    <div className="rb-pw">
                      <input
                        className="rb-ctrl"
                        id="password"
                        type={showPw ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Introduce tu contraseña"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className="rb-toggle"
                        onClick={() => setShowPw(v => !v)}
                        aria-pressed={showPw}
                      >
                        {showPw ? "Ocultar" : "Mostrar"}
                      </button>
                    </div>
                  </div>

                  <div className="rb-opts">
                    <label>
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={e => setRemember(e.target.checked)}
                      />
                      Recordar correo
                    </label>
                    <a href="#" onClick={e => { e.preventDefault(); openModal("forgot"); }}>
                      ¿Olvidaste tu contraseña?
                    </a>
                  </div>

                  <button className="rb-submit" type="submit" disabled={loading}>
                    {loading ? "Iniciando sesión..." : "Iniciar sesión →"}
                  </button>
                </form>

                <div className="rb-help">
                  ¿Problemas para acceder?{" "}
                  <a href="#" onClick={e => { e.preventDefault(); openModal("help"); }}>
                    Solicitar ayuda
                  </a>
                </div>
              </div>
            </div>

            <footer className="rb-footer">
              © 2026 rutabrasil.co · Viaja. Explora. Vive.
            </footer>
          </section>
        </main>

        <dialog ref={dialogRef}>
          <button className="dlg-close" onClick={closeModal} aria-label="Cerrar">×</button>
          <h2>{showModal === "help" ? "Ayuda de acceso" : "Recupera tu contraseña"}</h2>
          <p className="muted">
            {showModal === "help"
              ? "Contacta al responsable de tu cuenta."
              : "Introduce el correo asociado a tu cuenta."}
          </p>
          {showModal !== "help" && (
            <form onSubmit={e => { e.preventDefault(); setModalStatus("El servicio de recuperación está en desarrollo."); }}>
              <label className="rb-label" htmlFor="resetEmail">Correo electrónico</label>
              <input
                className="rb-ctrl"
                id="resetEmail"
                type="email"
                value={resetEmail}
                onChange={e => setResetEmail(e.target.value)}
                required
                style={{ marginBottom: 16 }}
              />
              <button className="rb-submit" type="submit">Continuar</button>
            </form>
          )}
          {modalStatus && <p role="status">{modalStatus}</p>}
        </dialog>
      </div>
    </>
  );
}
