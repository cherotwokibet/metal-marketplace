"use client"
/**
 * Pictures and videos a visitor picked before signing in. Only signed-in buyers may upload, so the files wait in this
 * browser and go up at checkout. Without a database (private mode) they last until the page is closed.
 */
const memory = new Map<string, File>()
const ids = new WeakMap<File, string>()

const open = () => new Promise<IDBDatabase>((resolve, reject) => {
  const req = indexedDB.open("mm_files", 1)
  req.onupgradeneeded = () => req.result.createObjectStore("files")
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => reject(req.error)
})
async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  try {
    const db = await open()
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("files", mode)
      const req = work(tx.objectStore("files"))
      tx.oncomplete = () => { db.close(); resolve(req.result) }
      tx.onabort = tx.onerror = () => { db.close(); reject(tx.error) }
    })
  } catch {
    return undefined
  }
}

/** Keeps the files that aren't kept yet, and gives back one id each, in the same order. */
export const holdFiles = (files: File[]) => Promise.all(files.map(async (file) => {
  const known = ids.get(file)
  if (known) return known
  const id = crypto.randomUUID()
  ids.set(file, id)
  memory.set(id, file)
  await run("readwrite", (s) => s.put(file, id))
  return id
}))

/** Files the browser has cleared away in the meantime are left out. */
export async function heldFiles(wanted: string[]): Promise<File[]> {
  const files = await Promise.all(wanted.map(async (id) => {
    const file = memory.get(id) ?? await run<File | undefined>("readonly", (s) => s.get(id))
    if (file) ids.set(file, id)
    return file
  }))
  return files.filter((f) => !!f)
}

export async function dropFiles(gone: string[]) {
  await Promise.all(gone.map((id) => { memory.delete(id); return run("readwrite", (s) => s.delete(id)) }))
}
