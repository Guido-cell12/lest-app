// Lista di partenza delle categorie professionali di LEST.
// Serve solo come suggerimento: il professionista può anche scrivere un mestiere
// che non c'è in lista. normalizeCategory evita i doppioni (maiuscole, spazi, accenti).
export const CATEGORIES = [
  'Idraulico',
  'Elettricista',
  'Imbianchino',
  'Muratore',
  'Falegname',
  'Giardiniere',
  'Fabbro',
  'Tecnico climatizzatori',
  'Tecnico elettrodomestici',
  'Antennista',
  'Vetraio',
  'Tappezziere',
  'Piastrellista',
  'Disinfestatore',
  'Traslocatore',
  'Tecnico allarmi',
  'Tendaggi',
  'Spurghista',
  'Termoidraulico',
  'Serrandista',
  'Tapparellista',
  'Tuttofare',
  'Pulizia post-allagamento',
  'Cartongessista',
  'Serramentista',
  'Lattoniere',
  'Impermeabilizzatore',
  'Tecnico caldaie',
  'Tecnico cancelli automatici',
  'Tecnico citofoni e videocitofoni',
  'Tecnico reti e wifi',
  'Tecnico antincendio',
  'Montatore mobili',
  'Parchettista',
  'Stuccatore',
  'Decoratore',
  'Marmista',
  'Spazzacamino',
  'Installatore pannelli solari',
  'Pulizie e sanificazione',
  'Sgombero e smaltimento',
  'Tecnico sanitari e bagni',
  'Carpentiere',
  'Arboricoltore',
]

export function categoryKey(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

// Se esiste già una categoria uguale (ignorando maiuscole, spazi e accenti) usa quella,
// altrimenti crea la nuova con la prima lettera maiuscola.
export function normalizeCategory(input, knownCategories = CATEGORIES) {
  const cleaned = (input || '').replace(/\s+/g, ' ').trim()
  if (!cleaned) return ''
  const key = categoryKey(cleaned)
  const existing = knownCategories.find((c) => categoryKey(c) === key)
  if (existing) return existing
  const lower = cleaned.toLowerCase()
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

// Lista suggerimenti = lista di partenza + categorie già usate dai professionisti iscritti.
export async function fetchKnownCategories(supabase) {
  try {
    const { data } = await supabase.from('users').select('category').eq('type', 'pro').not('category', 'is', null)
    const fromDb = (data || []).map((r) => (r.category || '').trim()).filter(Boolean)
    const merged = [...CATEGORIES]
    fromDb.forEach((c) => {
      if (!merged.some((m) => categoryKey(m) === categoryKey(c))) merged.push(c)
    })
    return merged
  } catch {
    return CATEGORIES
  }
}
