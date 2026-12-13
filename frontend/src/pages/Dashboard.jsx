
import { useEffect, useState } from "react";
import { api } from "../api";
import SendEvent from "./SendEvent";
import DeliveryDetails from "./DeliveryDetails";

export default function Dashboard() {
  const [destinations, setDestinations] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  // Fetch destinations and delivery history
  async function loadData() {
    setError("");
    setLoading(true);

    try {
      const [destinationData, deliveryData] =
        await Promise.all([
          api("/destinations"),
          api("/deliveries")
        ]);

      setDestinations(destinationData);
      setDeliveries(deliveryData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  // Create destination
  async function addDestination(e) {
    e.preventDefault();
    setBusy(true);
    setError("");

    try {
      const destination = await api("/destinations", {
        method: "POST",
        body: JSON.stringify({ name, url })
      });

      setDestinations(prev => [destination, ...prev]);
      setName("");
      setUrl("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // Delete destination
  async function deleteDestination(id) {
    if (!window.confirm("Delete this destination?")) return;

    setBusy(true);
    setError("");

    try {
      await api(`/destinations/${id}`, {
        method: "DELETE"
      });

      setDestinations(prev =>
        prev.filter(destination => destination.id !== id)
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // Calculate recent delivery statistics
  const delivered = deliveries.filter(
    d => d.status === "delivered"
  ).length;

  const failed = deliveries.filter(
    d => d.status === "failed"
  ).length;

  return (
    <main className="container">

      {/* Dashboard heading */}
      <div className="section-heading">
        <h1>Overview</h1>

        <button
          onClick={loadData}
          disabled={loading || busy}
        >
          Refresh
        </button>
      </div>

      {error && <p className="error">{error}</p>}
      {loading && <p>Loading dashboard...</p>}

      {/* Statistics */}
      <div className="stats-grid">
        <div className="panel">
          <p>Recent deliveries</p>
          <h2>{deliveries.length}</h2>
        </div>

        <div className="panel">
          <p>Delivered</p>
          <h2 className="delivered">{delivered}</h2>
        </div>

        <div className="panel">
          <p>Failed</p>
          <h2 className="failed">{failed}</h2>
        </div>
      </div>

      {/* Destination management */}
      <section className="panel">
        <h2>Destinations</h2>

        <form
          className="destination-form"
          onSubmit={addDestination}
        >
          <input
            placeholder="Destination name"
            aria-label="Destination name"
            value={name}
            onChange={e => setName(e.target.value)}
            required
          />

          <input
            type="url"
            placeholder="https://example.com/webhook"
            aria-label="Destination URL"
            value={url}
            onChange={e => setUrl(e.target.value)}
            required
          />

          <button disabled={busy || loading}>
            Add destination
          </button>
        </form>

        {!loading && destinations.length === 0 && (
          <p>No destinations yet.</p>
        )}

        {destinations.map(destination => (
          <div
            className="destination-row"
            key={destination.id}
          >
            <div>
              <strong>{destination.name}</strong>
              <p>{destination.url}</p>
            </div>

            <button
              className="danger-button"
              disabled={busy || loading}
              onClick={() =>
                deleteDestination(destination.id)
              }
            >
              Delete
            </button>
          </div>
        ))}
      </section>

      {/* Event submission */}
      <SendEvent
        destinations={destinations}
        onSent={loadData}
      />

      {/* Delivery history */}
      <section className="panel">
        <h2>Recent deliveries</h2>

        {!loading && deliveries.length === 0 && (
          <p>No deliveries yet.</p>
        )}

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Destination</th>
                <th>Status</th>
                <th>Created at</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {deliveries.map(delivery => (
                <tr key={delivery.id}>
                  <td>{delivery.destination_name}</td>

                  <td>
                    <span
                      className={`status ${delivery.status}`}
                    >
                      {delivery.status}
                    </span>
                  </td>

                  <td>
                    {new Date(
                      delivery.created_at
                    ).toLocaleString()}
                  </td>

                  <td>
                    <button
                      onClick={() =>
                        setSelectedId(delivery.id)
                      }
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Selected delivery details */}
      {selectedId && (
        <DeliveryDetails
          key={selectedId}
          id={selectedId}
          onClose={() => setSelectedId(null)}
          onReplay={newId => {
            setSelectedId(newId);
            loadData();
          }}
        />
      )}
    </main>
  );
}
