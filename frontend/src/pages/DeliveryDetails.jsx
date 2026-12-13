import { useEffect, useState } from "react";
import { api } from "../api";

export default function DeliveryDetails({
  id,
  onClose,
  onReplay
}) {
  const [delivery, setDelivery] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadDetails() {
    setError("");
    setBusy(true);

    try {
      setDelivery(await api(`/deliveries/${id}`));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    loadDetails();
  }, [id]);

  async function replay() {
    setBusy(true);
    setError("");

    try {
      const result = await api(`/deliveries/${id}/replay`, {
        method: "POST"
      });

      onReplay(result.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <div className="section-heading">
        <h2>Delivery details</h2>
        <button onClick={onClose}>Close</button>
      </div>

      {error && <p className="error">{error}</p>}
      {busy && <p>Loading...</p>}

      {delivery && (
        <>
          <p>ID: {delivery.id}</p>
          <p>Destination: {delivery.destination_name}</p>

          <p>
            Status:{" "}
            <span className={`status ${delivery.status}`}>
              {delivery.status}
            </span>
          </p>

          {delivery.replay_of && (
            <p>Replay of: {delivery.replay_of}</p>
          )}

          <div className="action-row">
            <button onClick={loadDetails} disabled={busy}>
              Refresh
            </button>

            {delivery.status === "failed" && (
              <button onClick={replay} disabled={busy}>
                Replay delivery
              </button>
            )}
          </div>

          <h3>Request payload</h3>
          <pre>{JSON.stringify(delivery.payload, null, 2)}</pre>

          <h3>Delivery attempts</h3>

          {delivery.attempts.length === 0 && (
            <p>No attempts recorded yet.</p>
          )}

          {delivery.attempts.map(attempt => (
            <div className="attempt" key={attempt.id}>
              <strong>Attempt #{attempt.attempt_number}</strong>

              <p>HTTP status: {attempt.http_status ?? "N/A"}</p>
              <p>Duration: {attempt.duration_ms} ms</p>
              <p>
                {new Date(attempt.created_at).toLocaleString()}
              </p>

              {attempt.error && (
                <p className="error">{attempt.error}</p>
              )}

              {attempt.response_body && (
                <details>
                  <summary>Response body</summary>
                  <pre>{attempt.response_body}</pre>
                </details>
              )}
            </div>
          ))}
        </>
      )}
    </section>
  );
}