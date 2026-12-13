import { useState } from "react";
import { api } from "../api";

export default function Auth({ onLogin }) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const body = JSON.stringify({ email, password });

      if (!isLogin) {
        await api("/auth/register", {
          method: "POST",
          body
        });
      }

      const data = await api("/auth/login", {
        method: "POST",
        body
      });

      localStorage.setItem("token", data.token);
      onLogin(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-container">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1>HookRelay</h1>
        <p>Deliver, monitor and debug webhooks.</p>

        <h2>{isLogin ? "Sign in" : "Create account"}</h2>

        {error && <p className="error">{error}</p>}

        <label>Email</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label>Password</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <button disabled={loading}>
          {loading
            ? "Please wait..."
            : isLogin
              ? "Sign in"
              : "Create account"}
        </button>

        <button
          type="button"
          className="text-button"
          onClick={() => {
            setIsLogin(!isLogin);
            setError("");
          }}
        >
          {isLogin
            ? "New here? Create an account"
            : "Already registered? Sign in"}
        </button>
      </form>
    </main>
  );
}