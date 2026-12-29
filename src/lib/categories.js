// Mestieri suggeriti. Il professionista può comunque scriverne uno che non c'è.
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

// In vetrina per tutti: le emergenze vere, da cui parte LEST.
export const FEATURED = ['Idraulico', 'Elettricista', 'Fabbro']

const KEYWORDS = {
  idraulico: ['acqua', 'perdita', 'perde', 'rubinetto', 'tubo', 'tubi', 'scarico', 'lavandino', 'wc', 'water', 'doccia', 'bagno', 'sifone', 'caldaia', 'scaldabagno', 'allagamento', 'gocciola', 'rubinetteria', 'sciacquone', 'vasca', 'boiler', 'autoclave', 'tubatura', 'tubature', 'fognatura', 'scarichi otturati', 'lavatrice non scarica'],
  elettricista: ['corrente', 'luce', 'luci', 'presa', 'prese', 'interruttore', 'quadro', 'elettrico', 'scintille', 'corto', 'cortocircuito', 'lampadina', 'salvavita', 'contatore', 'cavo', 'cavi', 'impianto elettrico', 'blackout', 'fusibile', 'differenziale', 'plafoniera', 'lampadario', 'presa non funziona', 'manca la corrente'],
  imbianchino: ['pittura', 'vernice', 'muro', 'muri', 'parete', 'pareti', 'imbiancare', 'colore', 'macchia', 'umidita', 'umidità', 'crepe', 'intonaco', 'soffitto', 'tinteggiatura', 'ridipingere', 'muffa'],
  muratore: ['crepa', 'crepe', 'cemento', 'mattoni', 'muratura', 'costruzione', 'ristrutturazione', 'pavimento', 'piastrelle', 'demolizione', 'fondamenta', 'intonaco', 'massetto', 'parete crollata', 'lavori edili'],
  falegname: ['legno', 'porta', 'porte', 'finestra', 'finestre', 'mobile', 'mobili', 'armadio', 'cassetto', 'serratura', 'cerniera', 'parquet', 'infisso', 'infissi', 'anta', 'ante', 'scaffale', 'libreria in legno'],
  giardiniere: ['giardino', 'erba', 'prato', 'siepe', 'siepi', 'albero', 'alberi', 'piante', 'potatura', 'irrigazione', 'erbaccia', 'foglie', 'tosaerba', 'potare', 'taglio erba', 'giardinaggio'],
  fabbro: ['serratura', 'chiave', 'chiavi', 'porta blindata', 'cancello', 'grata', 'inferriata', 'lucchetto', 'chiuso fuori', 'porta bloccata', 'serranda', 'zanzariera in ferro', 'ringhiera'],
  'tecnico climatizzatori': ['condizionatore', 'clima', 'climatizzatore', 'aria condizionata', 'split', 'non raffredda', 'non riscalda', 'pompa di calore', 'gas refrigerante', 'filtro condizionatore'],
  'tecnico elettrodomestici': ['lavatrice', 'lavastoviglie', 'frigorifero', 'frigo', 'forno', 'asciugatrice', 'piano cottura', 'elettrodomestico', 'non si accende', 'non funziona il forno', 'congelatore'],
  antennista: ['antenna', 'tv', 'televisione', 'segnale', 'digitale terrestre', 'parabola', 'decoder', 'nessun segnale'],
  vetraio: ['vetro', 'vetri', 'finestra rotta', 'specchio', 'doppio vetro', 'vetro rotto', 'vetrata'],
  tappezziere: ['divano', 'poltrona', 'tappezzeria', 'imbottitura', 'fodera', 'materasso', 'rivestimento'],
  piastrellista: ['piastrelle', 'pavimento rotto', 'rivestimento bagno', 'mattonelle', 'fughe', 'ceramica'],
  disinfestatore: ['insetti', 'blatte', 'scarafaggi', 'topi', 'ratti', 'zanzare', 'formiche', 'tarli', 'vespe', 'calabroni', 'disinfestazione', 'derattizzazione', 'nido di vespe'],
  traslocatore: ['trasloco', 'traslochi', 'trasporto mobili', 'spostamento casa', 'imballaggio'],
  'tecnico allarmi': ['allarme', 'antifurto', 'telecamera', 'telecamere', 'videosorveglianza', 'sensore', 'sistema di sicurezza'],
  tendaggi: ['tenda', 'tende', 'tapparella', 'tapparelle', 'avvolgibile', 'zanzariera', 'zanzariere', 'veneziana', 'persiana', 'persiane'],
  spurghista: ['spurgo', 'pozzo nero', 'fossa biologica', 'tubature intasate', 'disotturazione', 'autospurgo'],
  termoidraulico: ['caldaia', 'caldaia ferma', 'termosifone', 'termosifoni', 'riscaldamento', 'calorifero', 'caloriferi', 'radiatore', 'radiatori', 'non c\'è acqua calda', 'acqua calda', 'impianto di riscaldamento', 'scaldabagno'],
  serrandista: ['serranda', 'serrande', 'saracinesca', 'basculante', 'serranda bloccata', 'saracinesca bloccata'],
  tapparellista: ['tapparella', 'tapparelle', 'tapparella bloccata', 'tapparella rotta', 'cinghia tapparella', 'avvolgibile', 'avvolgibili'],
  tuttofare: ['piccoli lavori', 'riparazione', 'montaggio', 'manutenzione', 'lavoretti', 'tuttofare'],
  'pulizia post-allagamento': ['allagamento', 'allagato', 'acqua in casa', 'acqua sul pavimento', 'asciugatura', 'danni da acqua', 'infiltrazione'],
  cartongessista: ['cartongesso', 'controsoffitto', 'parete in cartongesso', 'contropareti'],
  serramentista: ['infissi', 'serramenti', 'finestra non chiude', 'finestra bloccata', 'vetrocamera', 'porta finestra'],
  lattoniere: ['grondaia', 'grondaie', 'pluviale', 'pluviali', 'canale di gronda', 'lattoneria', 'tetto perde'],
  impermeabilizzatore: ['impermeabilizzazione', 'infiltrazioni', 'terrazza perde', 'guaina', 'umidità', 'tetto perde', 'balcone perde'],
  'tecnico caldaie': ['caldaia', 'caldaia non parte', 'caldaia in blocco', 'pressione caldaia', 'manutenzione caldaia', 'caldaia perde'],
  'tecnico cancelli automatici': ['cancello automatico', 'cancello elettrico', 'telecomando cancello', 'motore cancello', 'cancello bloccato', 'cancello scorrevole'],
  'tecnico citofoni e videocitofoni': ['citofono', 'videocitofono', 'campanello', 'portone', 'apriporta'],
  'tecnico reti e wifi': ['wifi', 'internet', 'rete', 'router', 'modem', 'connessione', 'cavo di rete', 'nessuna connessione'],
  'tecnico antincendio': ['antincendio', 'estintore', 'estintori', 'rilevatore di fumo', 'rilevatore fumo', 'idrante'],
  'montatore mobili': ['montaggio mobili', 'montare mobili', 'mobile ikea', 'montaggio cucina', 'montaggio armadio'],
  parchettista: ['parquet', 'levigatura', 'lucidatura parquet', 'parquet rovinato', 'laminato'],
  stuccatore: ['stucco', 'stuccatura', 'decorazione', 'cornici', 'rasatura'],
  decoratore: ['decorazione', 'decorazioni', 'carta da parati', 'tinteggiatura decorativa'],
  marmista: ['marmo', 'granito', 'piano cucina', 'piano in marmo', 'lapide', 'soglia'],
  spazzacamino: ['camino', 'canna fumaria', 'stufa', 'pulizia camino', 'caminetto', 'fuliggine'],
  'installatore pannelli solari': ['pannelli solari', 'fotovoltaico', 'solare termico', 'pannello', 'inverter'],
  'pulizie e sanificazione': ['pulizie', 'pulizia', 'sanificazione', 'pulizia casa', 'pulizia straordinaria', 'igienizzazione'],
  'sgombero e smaltimento': ['sgombero', 'svuotare cantina', 'svuotare casa', 'smaltimento', 'rifiuti ingombranti', 'sgomberare'],
  'tecnico sanitari e bagni': ['sanitari', 'wc rotto', 'bidet', 'lavabo', 'piatto doccia', 'box doccia', 'rubinetto bagno'],
  carpentiere: ['carpenteria', 'travi', 'tetto', 'struttura in legno', 'pergolato', 'tettoia'],
  arboricoltore: ['albero pericolante', 'albero caduto', 'taglio albero', 'potatura alberi', 'albero spezzato', 'ramo caduto'],
}

export function categoryKey(value) {
  return (value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

export function mergeCategories(...lists) {
  const out = []
  lists.flat().forEach((c) => {
    if (c && !out.some((o) => categoryKey(o) === categoryKey(c))) out.push(c.trim())
  })
  return out
}

// Se il mestiere esiste già (ignorando maiuscole, spazi e accenti) usa quello, così non nascono doppioni.
export function normalizeCategory(input, known) {
  const cleaned = (input || '').replace(/\s+/g, ' ').trim()
  const existing = known.find((c) => categoryKey(c) === categoryKey(cleaned))
  if (existing) return existing
  const lower = cleaned.toLowerCase()
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

export function searchCategories(text, list) {
  const t = categoryKey(text)
  if (!t) return list
  return list
    .map((name) => {
      const key = categoryKey(name)
      let score = key.includes(t) || t.includes(key) ? 10 : 0
      ;(KEYWORDS[key] || []).forEach((k) => {
        const kk = categoryKey(k)
        if ((' ' + t + ' ').includes(' ' + kk + ' ')) score += 5
        else if (t.length > 3 && kk.startsWith(t)) score += 2
      })
      return { name, score }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.name)
}

// Cosa fare nell'attesa, per i casi in cui un minuto conta.
export function safetyTip(category) {
  const k = categoryKey(category)
  if (/idraul|calda|bagni|spurgh/.test(k)) {
    return "Se perde acqua, chiudi il rubinetto generale. Se senti odore di gas non toccare interruttori, apri le finestre, esci e chiama il 112 da fuori."
  }
  if (/elettr/.test(k)) return "Stacca l'interruttore generale e non toccare parti bagnate o bruciate. Se c'è fumo o fuoco, esci e chiama il 112."
  if (/fabbro|serrand/.test(k)) return "Se dentro casa c'è una persona in pericolo o un fornello acceso, chiama subito il 112."
  return null
}
