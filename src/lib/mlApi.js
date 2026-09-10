/**
 * ML API Service — communicates with the FastAPI ML backend.
 *
 * All functions gracefully handle the case where the ML backend is offline,
 * returning safe fallback values so the rest of the Supabase-powered app
 * keeps working normally.
 */

const ML_API_BASE = (
  import.meta.env.VITE_ML_API_URL || 'http://localhost:8000'
).replace(/\/+$/, '');

// ── Helpers ──────────────────────────────────────────────────────────

async function mlFetch(path, options = {}) {
  const url = `${ML_API_BASE}${path}`;
  try {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`ML API ${res.status}: ${errBody}`);
    }
    return await res.json();
  } catch (err) {
    console.warn(`[mlApi] ${options.method || 'GET'} ${url} failed:`, err.message);
    return null; // caller checks for null → "ML Offline"
  }
}

// ── Public API ───────────────────────────────────────────────────────

/**
 * Check if the ML backend is alive and models are loaded.
 * @returns {{ status, models_loaded, model1, model2, version } | null}
 */
export async function checkHealth() {
  return mlFetch('/api/v1/health');
}

/**
 * Send a single sensor reading for ML prediction.
 * Accepts the frontend's field names: ph, tds, turbidity, flow_rate, temperature.
 * @param {Object} reading - { ph, tds, turbidity, flow_rate, temperature, device_id?, device_name? }
 * @returns {{ anomaly_status, anomaly_score, risk_7d, risk_14d, risk_30d, risk_level, timestamp } | null}
 */
export async function predictReading(reading) {
  return mlFetch('/api/v1/predict', {
    method: 'POST',
    body: JSON.stringify(reading),
  });
}

/**
 * Batch prediction — send multiple readings at once.
 * @param {Array} readings
 * @returns {{ predictions: Array } | null}
 */
export async function predictBatch(readings) {
  return mlFetch('/api/v1/predict/batch', {
    method: 'POST',
    body: JSON.stringify({ readings }),
  });
}

/**
 * Get ML-powered dashboard summary (one row per station with latest anomaly + risk).
 * @returns {Array | null}
 */
export async function getDashboard() {
  return mlFetch('/api/v1/dashboard');
}

/**
 * Get recent anomaly alerts from the ML backend.
 * @param {number} limit
 * @returns {Array | null}
 */
export async function getAlerts(limit = 50) {
  return mlFetch(`/api/v1/alerts?limit=${limit}`);
}

/**
 * Get historical readings for a specific station from the ML backend.
 * @param {string} station
 * @param {number} limit
 * @returns {Array | null}
 */
export async function getStationHistory(station, limit = 100) {
  return mlFetch(`/api/v1/readings/${encodeURIComponent(station)}?limit=${limit}`);
}

/**
 * Get list of all known stations in the ML database.
 * @returns {Array<string> | null}
 */
export async function getStations() {
  return mlFetch('/api/v1/stations');
}

export { ML_API_BASE };
