import { useState } from "react";
import { api } from "../api";

export default function SendEvent({ destinations, onSent }) {
  const [destinationId, setDestinationId] = useState("");
  const [payload, setPayload] = useState(
    '{\n  "event": "order.created",\n  "orderId": 101\n}'
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);

    try {
      const parsed = JSON.parse(payload);

      if (!parsed || typeof parsed !== "object" ||
          Array.isArray(parsed)) {
        throw new Error("Payload must be a JSON object");
      }

      await api("/deliveries", {
        method: "POST",
        body: JSON.stringify({
          destinationId,
          payload: parsed
        })
      });

      setMessage("Event queued successfully");
      onSent();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <h2>Send event</h2>

      <form className="event-form" onSubmit={handleSubmit}>
        <label htmlFor="destination">Destination</label>

        <select
          id="destination"
          value={destinationId}
          onChange={e => setDestinationId(e.target.value)}
          required
        >
          <option value="">Select destination</option>

          {destinations.map(d => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        <label htmlFor="payload">JSON payload</label>

        <textarea
          id="payload"
          rows={7}
          value={payload}
          onChange={e => setPayload(e.target.value)}
          required
        />

        {error && <p className="error">{error}</p>}
        {message && <p className="delivered">{message}</p>}

        <button disabled={busy || !destinations.length}>
          {busy ? "Submitting..." : "Send event"}
        </button>
      </form>
    </section>
  );
}