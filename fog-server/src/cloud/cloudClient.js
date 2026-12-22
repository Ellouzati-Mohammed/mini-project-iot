import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const MAX_QUEUE = 5000;

/**
 * Sends records to the Cloud API. Records wait in a small file until the Cloud
 * accepts them, so a Cloud outage or a Fog restart does not lose them.
 */
export function createCloudClient({ url, timeoutMs = 3000, retryMs = 5000, outboxFile }) {
  let queue = load();
  let flushing = null;
  let retryTimer = null;
  let reachable = true;

  function load() {
    let text;
    try {
      text = readFileSync(outboxFile, "utf8");
    } catch (error) {
      if (error.code === "ENOENT") return [];
      throw error;
    }

    return text.split("\n").flatMap((line) => {
      try {
        return line ? [JSON.parse(line)] : [];
      } catch {
        return [];
      }
    });
  }

  function save() {
    try {
      mkdirSync(dirname(outboxFile), { recursive: true });
      writeFileSync(`${outboxFile}.tmp`, queue.map((item) => `${JSON.stringify(item)}\n`).join(""));
      renameSync(`${outboxFile}.tmp`, outboxFile);
    } catch (error) {
      console.error("Could not write the cloud outbox:", error.message);
    }
  }

  function request(path, options) {
    return fetch(`${url}${path}`, { ...options, signal: AbortSignal.timeout(timeoutMs) });
  }

  async function drain() {
    while (queue.length > 0) {
      const item = queue[0];
      try {
        const response = await request(item.path, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(item.body),
        });

        if (response.status === 400 || response.status === 413) {
          console.error(`Cloud rejected a record (${response.status}), dropping it:`, item.body);
        } else if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
      } catch (error) {
        if (reachable) console.warn(`Cloud unavailable (${error.message}), keeping records for retry.`);
        reachable = false;
        retryTimer = setTimeout(() => {
          retryTimer = null;
          void flush();
        }, retryMs);
        retryTimer.unref?.();
        return;
      }

      if (!reachable) console.log("Cloud is reachable again.");
      reachable = true;
      if (queue[0] === item) queue.shift();
      save();
    }
  }

  function flush() {
    if (!flushing && !retryTimer) {
      flushing = drain().finally(() => {
        flushing = null;
      });
    }
    return flushing ?? Promise.resolve();
  }

  return {
    send(path, body) {
      queue.push({ path, body });
      if (queue.length > MAX_QUEUE) queue.shift();
      save();
      void flush();
    },

    async get(path, query) {
      const response = await request(`${path}?${new URLSearchParams(query)}`);
      if (!response.ok) throw new Error(`Cloud answered HTTP ${response.status}`);
      return response.json();
    },

    flush,
    pending: () => queue.length,
    close() {
      clearTimeout(retryTimer);
    },
  };
}
