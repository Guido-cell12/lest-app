// Ricerca indirizzi con OpenStreetMap (Nominatim). Gratuita ma pensata per pochi usi:
// una ricerca solo quando si preme il pulsante, mai mentre si scrive.
const BASE = 'https://nominatim.openstreetmap.org'

function toPlace(r, typedNumber) {
  const a = r.address || {}
  const road = a.road || a.pedestrian || a.square || a.footway || r.name
  const city = a.city || a.town || a.village || a.municipality || ''
  const number = a.house_number || typedNumber
  const area = a.suburb || a.quarter || a.neighbourhood || a.city_district
  return {
    address: [[road, number].filter(Boolean).join(' '), city].filter(Boolean).join(', '),
    zone: [...new Set([area, city].filter(Boolean))].join(', '),
    lat: Number(r.lat),
    lng: Number(r.lon),
    exact: !!a.house_number,
  }
}

async function get(path) {
  let res
  try {
    res = await fetch(BASE + path, { headers: { 'Accept-Language': 'it' } })
  } catch {
    throw new Error('La ricerca degli indirizzi non risponde. Riprova tra poco.')
  }
  if (!res.ok) throw new Error('La ricerca degli indirizzi non risponde. Riprova tra poco.')
  return res.json()
}

export async function searchAddress(text) {
  const number = (text.match(/\b\d{1,4}[a-zA-Z]?\b(?!\d)/) || [])[0]
  const rows = await get(`/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=it&q=${encodeURIComponent(text)}`)
  const places = rows.filter((r) => r.address?.road || r.address?.pedestrian || r.address?.square).map((r) => toPlace(r, number))
  return places.filter((p, i) => places.findIndex((o) => o.address === p.address) === i).slice(0, 4)
}

export function currentPlace() {
  return new Promise((ok, no) => {
    const fail = () => no(new Error("Non riesco a leggere la posizione. Scrivi l'indirizzo a mano."))
    if (!navigator.geolocation) return fail()
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const r = await get(`/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${coords.latitude}&lon=${coords.longitude}`)
          ok({ ...toPlace(r), lat: coords.latitude, lng: coords.longitude })
        } catch (e) {
          no(e)
        }
      },
      fail,
      { enableHighAccuracy: true, timeout: 12000 }
    )
  })
}
