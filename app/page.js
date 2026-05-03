'use client'
import { useState, useEffect, useCallback } from 'react'
import c from './page.module.css'

const CP_DEFAUT = ['76800', '76120', '76240']

// Appel direct depuis le navigateur (pas de proxy serveur)
// → fonctionne car le navigateur envoie de vrais headers HTTP
const API =
  'https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets' +
  '/prix-des-carburants-en-france-flux-instantane-v2/records'

async function fetchStations(codes) {
  const cpList = codes.map(c => `"${c}"`).join(',')
  const url = `${API}?where=cp%20IN%20(${encodeURIComponent(cpList)})&limit=100&order_by=e10_prix%20ASC`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status} — L'API data.economie.gouv.fr a répondu : ${res.statusText}`)
  const data = await res.json()
  return (data.results || []).map(r => ({
    id:          String(r.id ?? ''),
    adresse:     r.adresse ?? '',
    cp:          (r.cp ?? '').trim(),
    ville:       (r.ville ?? '').toUpperCase(),
    e10_prix:    r.e10_prix != null ? parseFloat(r.e10_prix) : null,
    e10_maj:     r.e10_maj ?? null,
    e10_rupture: r.e10_rupture_debut ?? null,
    sp95_prix:   r.sp95_prix != null ? parseFloat(r.sp95_prix) : null,
    sp98_prix:   r.sp98_prix != null ? parseFloat(r.sp98_prix) : null,
    gazole_prix: r.gazole_prix != null ? parseFloat(r.gazole_prix) : null,
    e85_prix:    r.e85_prix != null ? parseFloat(r.e85_prix) : null,
  })).sort((a, b) => {
    if (a.e10_prix != null && b.e10_prix != null) return a.e10_prix - b.e10_prix
    if (a.e10_prix != null) return -1
    if (b.e10_prix != null) return 1
    return 0
  })
}

const fmt = p => p != null ? p.toFixed(3).replace('.', ',') + '\u00A0€' : '—'
const fmtD = iso => {
  if (!iso) return ''
  try { return new Date(iso).toLocaleString('fr-FR', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' }) }
  catch { return iso }
}

function Card({ st, rank, isMin, isMax }) {
  const [open, setOpen] = useState(false)
  const rupt = !!(st.e10_rupture && st.e10_rupture.length > 0)
  const noE10 = st.e10_prix == null
  const cls = [c.card, isMin && c.cMin, isMax && c.cMax, (rupt || noE10) && c.cRup].filter(Boolean).join(' ')

  return (
    <div className={cls} onClick={() => setOpen(v => !v)} role="button" tabIndex={0}
      onKeyDown={e => e.key === 'Enter' && setOpen(v => !v)}>
      <div className={c.row}>
        <span className={c.rank}>#{rank}</span>
        <div className={c.info}>
          <div className={c.nameLine}>
            <span className={c.cpTag}>{st.cp}</span>
            <span className={c.ville}>{st.ville}</span>
          </div>
          <div className={c.addr}>{st.adresse}</div>
        </div>
        <div className={c.priceBox}>
          {rupt ? <span className={c.ruptTxt}>RUPTURE</span>
            : noE10 ? <span className={c.ruptTxt}>E10 N/D</span>
            : <>
                <span className={c.price} style={{ color: isMin ? 'var(--grn)' : isMax ? 'var(--red)' : 'var(--acc)' }}>
                  {fmt(st.e10_prix)}
                </span>
                <span className={c.fuelLbl}>E10 / L</span>
              </>
          }
          {isMin && <span className={c.badge} style={{ background: 'var(--grn)' }}>MIN</span>}
          {isMax && <span className={c.badge} style={{ background: 'var(--red)' }}>MAX</span>}
        </div>
        <span className={c.chev}>{open ? '▲' : '▼'}</span>
      </div>
      {open && (
        <div className={c.detail}>
          <div className={c.chips}>
            {[['SP95', st.sp95_prix], ['SP98', st.sp98_prix], ['Gazole', st.gazole_prix], ['E85', st.e85_prix]]
              .filter(([, p]) => p != null)
              .map(([lbl, p]) => (
                <div key={lbl} className={c.chip}>
                  <span className={c.chipL}>{lbl}</span>
                  <span className={c.chipV}>{fmt(p)}</span>
                </div>
              ))}
          </div>
          {st.e10_maj && <p className={c.maj}>MAJ prix E10 : {fmtD(st.e10_maj)}</p>}
        </div>
      )}
    </div>
  )
}

export default function Page() {
  const [codes, setCodes]   = useState(CP_DEFAUT)
  const [input, setInput]   = useState('')
  const [stations, setStations] = useState([])
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState(null)
  const [sort, setSort]         = useState('prix')
  const [lastFetch, setLastFetch] = useState(null)

  const load = useCallback(async cpList => {
    if (!cpList.length) return
    setLoading(true); setError(null)
    try {
      const data = await fetchStations(cpList)
      setStations(data)
      setLastFetch(new Date())
    } catch (e) {
      setError(e.message)
      setStations([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load(CP_DEFAUT) }, [load])

  function addCode(e) {
    e.preventDefault()
    const cp = input.trim()
    if (!/^\d{5}$/.test(cp) || codes.includes(cp)) { setInput(''); return }
    const next = [...codes, cp]
    setCodes(next); setInput(''); load(next)
  }

  function removeCode(cp) {
    const next = codes.filter(c => c !== cp)
    setCodes(next)
    next.length ? load(next) : setStations([])
  }

  const avecE10 = stations.filter(s => s.e10_prix != null)
  const prices  = avecE10.map(s => s.e10_prix)
  const minP    = prices.length ? Math.min(...prices) : null
  const maxP    = prices.length ? Math.max(...prices) : null
  const avg     = prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : null

  const sorted = [...stations].sort((a, b) => {
    if (sort === 'ville') return a.ville.localeCompare(b.ville)
    if (a.e10_prix != null && b.e10_prix != null) return a.e10_prix - b.e10_prix
    if (a.e10_prix != null) return -1
    if (b.e10_prix != null) return 1
    return 0
  })

  const canAdd = input.length === 5 && !codes.includes(input)

  return (
    <main className={c.main}>
      <header className={c.hdr}>
        <div className={c.hInner}>
          <div className={c.logo}>
            <span className={c.ico}>⛽</span>
            <div>
              <h1 className={c.title}>Prix E10</h1>
              <p className={c.sub}>Seine-Maritime</p>
            </div>
          </div>
          <a href="https://data.economie.gouv.fr/explore/dataset/prix-des-carburants-en-france-flux-instantane-v2/"
            target="_blank" rel="noopener noreferrer" className={c.srcLink}>
            Données : Ministère de l'Économie · Licence Ouverte 2.0
          </a>
        </div>
      </header>

      <div className={c.wrap}>
        <section className={c.search}>
          <div className={c.tags}>
            {codes.map(cp => (
              <span key={cp} className={c.tag}>
                {cp}
                <button className={c.tagX} onClick={() => removeCode(cp)} aria-label={`Retirer ${cp}`}>×</button>
              </span>
            ))}
          </div>
          <form onSubmit={addCode} className={c.form}>
            <input className={c.inp} type="text" inputMode="numeric" maxLength={5}
              value={input} onChange={e => setInput(e.target.value.replace(/\D/g, ''))}
              placeholder="Code postal (5 chiffres)" />
            <button type="submit" style={{
              background: canAdd ? 'var(--acc)' : '#2a2a2a',
              color: canAdd ? '#000' : '#555',
              border: '1px solid ' + (canAdd ? 'var(--acc)' : '#333'),
              borderRadius: 'var(--r)', fontFamily: 'var(--ff)',
              fontSize: '.875rem', fontWeight: 700,
              padding: '.6rem 1.1rem',
              cursor: canAdd ? 'pointer' : 'default',
              whiteSpace: 'nowrap',
            }} disabled={!canAdd}>+ Ajouter</button>
            <button type="button" className={c.btnRef}
              onClick={() => load(codes)} disabled={loading || !codes.length}
              title="Actualiser">↺</button>
          </form>
        </section>

        {!loading && avecE10.length > 0 && (
          <div className={c.stats}>
            {[[avecE10.length, 'stations E10', null],
              [fmt(minP), 'prix min', 'var(--grn)'],
              [fmt(avg),  'moyenne',  'var(--acc)'],
              [fmt(maxP), 'prix max', 'var(--red)']
            ].map(([v, l, col]) => (
              <div key={l} className={c.stat}>
                <span className={c.statV} style={col ? { color: col } : {}}>{v}</span>
                <span className={c.statL}>{l}</span>
              </div>
            ))}
          </div>
        )}

        {!loading && stations.length > 0 && (
          <div className={c.toolbar}>
            <span className={c.tlbl}>Trier :</span>
            {['prix', 'ville'].map(k => (
              <button key={k}
                className={[c.sortBtn, sort === k ? c.sortOn : ''].join(' ')}
                onClick={() => setSort(k)}>
                {k === 'prix' ? 'Prix E10 ↑' : 'Ville A→Z'}
              </button>
            ))}
            {lastFetch && <span className={c.ts}>{fmtD(lastFetch.toISOString())}</span>}
          </div>
        )}

        {loading && (
          <div className={c.loading}>
            <span className={c.spin} />
            Chargement depuis data.economie.gouv.fr…
          </div>
        )}

        {!loading && error && (
          <div className={c.errBox}>
            <strong>⚠️ Erreur de chargement</strong>
            <p style={{ marginTop: '.4rem' }}>{error}</p>
            <p style={{ marginTop: '.5rem', fontSize: '.8rem', opacity: .7 }}>
              Vérifiez votre connexion ou cliquez sur ↺ pour réessayer.
            </p>
          </div>
        )}

        {!loading && !error && stations.length === 0 && codes.length > 0 && (
          <div className={c.empty}>Aucune station trouvée pour ces codes postaux.</div>
        )}

        {!loading && sorted.length > 0 && (
          <div className={c.list}>
            {sorted.map((st, i) => (
              <Card key={st.id || i} st={st} rank={i + 1}
                isMin={st.e10_prix === minP} isMax={st.e10_prix === maxP} />
            ))}
          </div>
        )}

        <footer className={c.footer}>
          Source : Ministère de l'Économie · Flux instantané mis à jour toutes les 10 min · Licence Ouverte 2.0 (Etalab)
        </footer>
      </div>
    </main>
  )
}
