import { ArrowRight, CalendarCheck, Dumbbell, Eye, EyeOff, Lock, Mail, ShieldCheck, TrendingUp } from "lucide-react";
import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { IconInput, Spinner } from "../components/ui";
import { ROLE_BASE, homePath } from "../config/modules";
import { useAuth } from "../context/AuthContext";
import { notify } from "../utils/notify";

const FEATURES = [
  [TrendingUp, "Track memberships, revenue and renewals in real time"],
  [Dumbbell, "Personalised workout & diet plans for every member"],
  [CalendarCheck, "Class booking and one-tap attendance check-in"],
  [ShieldCheck, "Role-based access for Admins, Trainers and Members"],
];

export default function Login() {
  const { login, isAuthenticated, home, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!loading && isAuthenticated) return <Navigate to={home} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      const me = await login(form.email.trim(), form.password);
      notify.success(`Welcome back, ${me.full_name.split(" ")[0]}!`);
      // Role is identified from the backend → send each user to their own interface
      const from = location.state?.from?.pathname;
      navigate(from && from.startsWith(ROLE_BASE[me.role]) ? from : homePath(me.role), { replace: true });
    } catch (err) {
      const msg = err?.response?.status === 401 ? "Incorrect email or password." : err?.response?.status === 429 ? "Too many attempts. Please wait a minute." : "Cannot sign in right now. Please try again.";
      setError(msg);
      notify.error(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-accent-500 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/10" />
        <div className="absolute -bottom-32 -left-20 h-[28rem] w-[28rem] rounded-full bg-black/10" />
        <div className="relative flex items-center gap-3 text-2xl font-extrabold"><span className="grid h-11 w-11 place-items-center rounded-xl bg-white/20 backdrop-blur"><Dumbbell className="h-6 w-6" /></span>FitZone</div>
        <div className="relative max-w-md">
          <h1 className="text-5xl font-extrabold leading-tight">Train smarter.<br />Manage better.</h1>
          <p className="mt-4 text-lg text-white/80">One platform for gym owners, trainers and members.</p>
          <ul className="mt-10 space-y-4">
            {FEATURES.map(([Icon, text]) => (
              <li key={text} className="flex items-center gap-4"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/15"><Icon className="h-5 w-5" /></span><span className="text-white/90">{text}</span></li>
            ))}
          </ul>
        </div>
        <div className="relative text-sm text-white/60">© {new Date().getFullYear()} FitZone Gym Management</div>
      </div>

      {/* Form */}
      <div className="flex items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <form onSubmit={submit} className="w-full max-w-md animate-pop">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-500 text-white"><Dumbbell className="h-6 w-6" /></span>
            <span className="text-2xl font-extrabold">FitZone</span>
          </div>
          <h2 className="text-3xl font-bold">Welcome back 👋</h2>
          <p className="mt-2 muted">Sign in with your Admin, Trainer or Member account. We’ll take you to the right place.</p>

          {error && <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300" role="alert">{error}</div>}

          <div className="mt-8 space-y-5">
            <div>
              <label className="label">Email address</label>
              <IconInput icon={Mail} type="email" required autoFocus autoComplete="username" placeholder="you@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label className="label">Password</label>
              <IconInput icon={Lock} type={show ? "text" : "password"} required autoComplete="current-password" placeholder="Enter your password" value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                right={<button type="button" className="btn-icon h-8 w-8" onClick={() => setShow((s) => !s)} aria-label="Show password">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>} />
            </div>
            <button className="btn-primary w-full !py-3" disabled={busy}>
              {busy ? <><Spinner className="h-4 w-4" /> Signing in…</> : <>Sign in <ArrowRight className="h-4 w-4" /></>}
            </button>
          </div>
          <p className="mt-6 text-center text-sm muted">Forgot your password? Ask your gym admin to reset it.</p>
        </form>
      </div>
    </div>
  );
}
