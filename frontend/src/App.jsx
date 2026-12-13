import { useEffect, useState } from "react";
import Auth from "./pages/Auth.jsx";
import Dashboard from "./pages/Dashboard";
import { api } from "./api";


export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      setLoading(false);
      return;
    }

    api("/auth/me")
      .then(setUser)
      .catch(() => {
        localStorage.removeItem("token");
      })
      .finally(() => setLoading(false));
  }, []);

  function logout() {
    localStorage.removeItem("token");
    setUser(null);
  }

  if (loading) {
    return <p className="loading">Loading HookRelay...</p>;
  }

  if (!user) {
    return <Auth onLogin={setUser} />;
  }

  return (
    <>
      <header className="navbar">
        <h2>HookRelay</h2>
        <button onClick={logout}>Logout</button>
      </header>

      <Dashboard />
    </>
  );
}