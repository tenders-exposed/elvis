import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, KeyRound, MailCheck, UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import "./Account.css";

type Session = {
  user: { id: string; name: string; email: string | null } | null;
  local: boolean;
  providers: string[];
};

async function getAccount(): Promise<Session> {
  const result = await fetch("/api/account");
  if (!result.ok) throw new Error("Unable to load account.");
  return result.json();
}

const forms = {
  login: ["Sign in", "/login", "Sign in"],
  new: ["Create an account", "", "Create account"],
  recover: ["Recover your account", "/password/forgot", "Send link"],
  confirm: ["Confirm your email", "/activate", "Activate account"],
  reset: ["Choose a new password", "/password/reset", "Reset password"],
  profile: ["Account", "/password/change", "Change password"],
  delete: ["Delete account", "", "Delete account"],
} as const;
type Mode = keyof typeof forms;

function password(label: string, current = false, name = "password") {
  return (
    <label>
      {label}
      <input
        type="password"
        name={name}
        required
        minLength={current ? 1 : 12}
        maxLength={256}
        autoComplete={current ? "current-password" : "new-password"}
      />
      {!current && <small>Use at least 12 characters.</small>}
    </label>
  );
}

export default function Account() {
  const { pathname, hash, search } = useLocation();
  const { data, isError } = useQuery({
    queryKey: ["account"],
    queryFn: getAccount,
  });
  if (!data)
    return (
      <p className="account-panel" role="status">
        {isError ? "Unable to load your account." : "Loading account…"}
      </p>
    );
  const path = pathname.replace(/^\/account\/?/, "").replace(/\/$/, "");
  const mode: Mode =
    path === "recover/password"
      ? "reset"
      : path === "confirm"
        ? "confirm"
        : data.user
          ? path === "delete"
            ? "delete"
            : "profile"
          : path === "new"
            ? "new"
            : path === "recover"
              ? "recover"
              : "login";
  return (
    <AccountForm key={pathname + hash + search} session={data} mode={mode} />
  );
}

function AccountForm({ session, mode }: { session: Session; mode: Mode }) {
  const { hash, search } = useLocation();
  const navigate = useNavigate();
  const back =
    new URLSearchParams(search).get("return") === "explore"
      ? "?return=explore"
      : "";
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(
    new URLSearchParams(search).get("error") === "oauth"
      ? "Provider sign-in failed. Please try again."
      : "",
  );
  const [message, setMessage] = useState("");
  const [title, path, button] = forms[mode];
  const signin = mode === "login" || mode === "new";
  const profile = mode === "profile";
  const deleting = mode === "delete";
  const token = new URLSearchParams(hash.slice(1)).get("token");
  const Icon =
    mode === "confirm"
      ? MailCheck
      : mode === "recover" || mode === "reset"
        ? KeyRound
        : UserRound;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    if (token) fields.token = token;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await fetch("/api/account" + path, {
        method: deleting ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });
      const body = await result.json();
      if (!result.ok)
        throw new Error(
          typeof body.detail === "string"
            ? body.detail
            : "Check your details and try again.",
        );
      form.reset();
      if (profile || deleting || mode === "reset" || (signin && body.user)) {
        await cache.invalidateQueries({ queryKey: ["account"] });
        if (deleting || (signin && body.user)) {
          navigate(deleting || back ? "/" : "/network/list", { replace: true });
          return;
        }
      }
      setMessage(
        profile
          ? "Password changed. Your other sessions have ended."
          : mode === "confirm"
            ? "Email confirmed. You can now sign in."
            : mode === "reset"
              ? "Password reset. Sign in with your new password."
              : mode === "new"
                ? "Check your email for an activation link."
                : "If your email is registered, a recovery or activation link is on its way.",
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to reach the server.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="account-panel">
      <Icon aria-hidden size={24} />
      <h1>{title}</h1>
      {profile && (
        <div className="account-identity">
          <strong>{session.user?.name}</strong>
          <p>{session.user?.email || "Signed in with a connected provider"}</p>
        </div>
      )}
      {deleting && (
        <p>
          This permanently deletes your account and all your saved networks.
          This action cannot be undone.
        </p>
      )}
      {mode === "recover" && !message && (
        <p>
          Enter your email to request a password reset or a new activation link.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {(!message || profile) && (!profile || session.local) && (
        <form onSubmit={submit}>
          {mode === "new" && (
            <label>
              Name (optional)
              <input name="name" autoComplete="name" maxLength={80} />
            </label>
          )}
          {(signin || mode === "recover") && (
            <label>
              Email
              <input type="email" name="email" autoComplete="email" required />
            </label>
          )}
          {profile && password("Current password", true, "current_password")}
          {(signin || (deleting && session.local)) &&
            password("Password", mode !== "new")}
          {(profile || mode === "reset") && password("New password")}
          {(mode === "confirm" || mode === "reset") && !token && (
            <label>
              Verification token
              <input name="token" required autoComplete="one-time-code" />
            </label>
          )}
          {mode === "login" && (
            <Link to={"/account/recover" + back}>Forgot password?</Link>
          )}
          {deleting && (
            <label className="account-check">
              <input type="checkbox" required />I understand my networks will be
              deleted.
            </label>
          )}
          <button className={deleting ? "danger" : ""} disabled={busy}>
            {busy ? "Please wait…" : button} {!busy && <ArrowRight size={16} />}
          </button>
        </form>
      )}
      {signin &&
        !message &&
        session.providers?.map((provider) => (
          <a
            className="account-provider"
            key={provider}
            href={"/api/account/login/" + provider + back}
          >
            Continue with {provider === "github" ? "GitHub" : "X (Twitter)"}
          </a>
        ))}
      <footer>
        {profile ? (
          <Link className="danger" to="/account/delete">
            Delete account
          </Link>
        ) : deleting ? (
          <Link to="/account">Cancel</Link>
        ) : mode === "login" ? (
          <>
            New to ELVIS?{" "}
            <Link to={"/account/new" + back}>Create an account</Link>
          </>
        ) : (
          <Link to={"/account/login" + back}>Back to sign in</Link>
        )}
      </footer>
    </section>
  );
}
