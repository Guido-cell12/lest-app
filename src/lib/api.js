import { supabase } from './supabaseClient.js'

// Tutte le azioni passano da qui. Il database controlla chi può fare cosa
// e risponde con un messaggio già scritto per l'utente.
export async function call(name, args) {
  const { data, error } = await supabase.rpc(name, args)
  if (error) {
    console.error(name, error)
    throw new Error(error.code === 'P0001' ? error.message : 'Qualcosa non ha funzionato. Controlla la connessione e riprova.')
  }
  return data
}

export async function signedUrls(bucket, paths) {
  if (!paths?.length) return []
  const { data } = await supabase.storage.from(bucket).createSignedUrls(paths, 3600)
  return (data || []).map((d) => d.signedUrl).filter(Boolean)
}

// Rimpicciolisce le foto e, ridisegnandole, toglie i dati nascosti come la posizione GPS.
async function shrink(file) {
  const bitmap = await createImageBitmap(file)
  const k = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * k)
  canvas.height = Math.round(bitmap.height * k)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('foto'))), 'image/jpeg', 0.82))
}

export async function uploadPhoto(userId, file) {
  let blob
  try {
    blob = await shrink(file)
  } catch {
    throw new Error('Non riesco a leggere questa foto. Prova con un altro formato (JPG o PNG).')
  }
  const path = `${userId}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage.from('request-photos').upload(path, blob, { contentType: 'image/jpeg' })
  if (error) throw new Error('Non sono riuscito a caricare la foto. Riprova.')
  return path
}

export async function uploadDocument(userId, file) {
  if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Carica un PDF o una foto (JPG, PNG).')
  if (file.size > 10 * 1024 * 1024) throw new Error('Il file supera i 10 MB.')
  const ext = file.type === 'application/pdf' ? 'pdf' : file.type.split('/')[1]
  const path = `${userId}/documento-${Date.now()}.${ext}`
  const { error } = await supabase.storage.from('verification-docs').upload(path, file, { contentType: file.type })
  if (error) throw new Error('Non sono riuscito a caricare il documento. Riprova.')
  return path
}

export async function deleteAccount(userId) {
  // Prima il controllo del database: se ci sono lavori aperti si ferma e non tocca nessun file.
  const files = []
  for (const bucket of ['request-photos', 'verification-docs']) {
    const { data } = await supabase.storage.from(bucket).list(userId, { limit: 1000 })
    files.push([bucket, (data || []).map((f) => `${userId}/${f.name}`)])
  }
  await call('delete_my_account')
  for (const [bucket, paths] of files) if (paths.length) await supabase.storage.from(bucket).remove(paths)
}
