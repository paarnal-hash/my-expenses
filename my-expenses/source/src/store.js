// Local storage on the phone (IndexedDB). Nothing leaves the device.
const DB_NAME = "misgastos", VER = 1;
let dbp = null;
function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains("items")) d.createObjectStore("items", { keyPath: "id" });
      if (!d.objectStoreNames.contains("receipts")) d.createObjectStore("receipts", { keyPath: "id" });
      if (!d.objectStoreNames.contains("meta")) d.createObjectStore("meta", { keyPath: "key" });
    };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
const tx = async (store, mode, fn) => { const d = await open(); return new Promise((res, rej) => { const t = d.transaction(store, mode); const s = t.objectStore(store); const out = fn(s); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error) }) };

export const store = {
  async allItems() { return tx("items", "readonly", s => s.getAll()) },
  async putItem(it) { return tx("items", "readwrite", s => { s.put(it) }) },
  async putItems(list) { return tx("items", "readwrite", s => { for (const it of list) s.put(it) }) },
  async getReceipt(id) { const r = await tx("receipts", "readonly", s => s.get(id)); return r ? r.data : null },
  async putReceipt(id, data) { return tx("receipts", "readwrite", s => { s.put({ id, data }) }) },
  async allReceipts() { return tx("receipts", "readonly", s => s.getAll()) },
  async receiptIds() { return tx("receipts", "readonly", s => s.getAllKeys()) },
  async putReceipts(list) { return tx("receipts", "readwrite", s => { for (const r of list) s.put(r) }) },
  async getMeta(key) { const r = await tx("meta", "readonly", s => s.get(key)); return r ? r.value : null },
  async setMeta(key, value) { return tx("meta", "readwrite", s => { s.put({ key, value }) }) },
  async persist() { try { return await navigator.storage?.persist?.() } catch { return false } }
};
