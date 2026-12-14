/*
 * The view controls (D13, D9): design / simulation mode, the layers menu and the minimap switch. They change what
 * the board shows, never the design.
 */
import { useState } from 'react'
import { LAYERS, toggleLayer, type LayerId } from '@/features/board/layers'
import { Icon } from '@/features/board/Icon'
import type { ViewMode } from './viewMode'
import { CLOUDS, type CloudId } from '@/core'

type Props = {
  mode: ViewMode
  onMode: (m: ViewMode) => void
  hidden: LayerId[]
  onHidden: (h: LayerId[]) => void
  minimap: boolean
  onMinimap: (on: boolean) => void
  /** D10: how many frames (slides) the board has, and start the presentation */
  /** D11: the names the board uses (generic, AWS, GCP, Azure) */
  cloud: CloudId
  onCloud: (c: CloudId) => void
  slides: number
  onPresent: () => void
}

export function ViewControls({ mode, onMode, hidden, onHidden, minimap, onMinimap, cloud, onCloud, slides, onPresent }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <div className="pg-view fl" data-testid="pg-view" role="toolbar" aria-label="العرض">
      <div className="pv-seg" role="group" aria-label="المود">
        <button className={mode === 'design' ? 'on' : ''} aria-pressed={mode === 'design'} data-testid="pg-mode-design" title="تصميم: البورد بس، من غير الـ simulation" onClick={() => onMode('design')}>
          تصميم
        </button>
        <button className={mode === 'sim' ? 'on' : ''} aria-pressed={mode === 'sim'} data-testid="pg-mode-sim" title="Simulation: شغّل الـ traffic وشوف النتيجة" onClick={() => onMode('sim')}>
          Simulation
        </button>
      </div>
      <span className="pv-sep" />
      <div className="pv-layers">
        <button className={'pv-btn' + (open || hidden.length ? ' on' : '')} aria-expanded={open} data-testid="pg-layers-btn" title={hidden.length ? `طبقات (${hidden.length} مخفية)` : 'طبقات: اخفي وأظهر حاجات في البورد'} aria-label="طبقات" onClick={() => setOpen(!open)}>
          <Icon name="layers" size={16} />
          {hidden.length > 0 && <b className="pv-badge latin">{hidden.length}</b>}
        </button>
        {open && (
          <div className="pv-menu" data-testid="pg-layers-menu">
            {LAYERS.map((l) => {
              const shown = !hidden.includes(l.id)
              return (
                <label key={l.id} className="pv-row" title={l.hint}>
                  <input type="checkbox" checked={shown} data-testid={'pg-layer-' + l.id} onChange={() => onHidden(toggleLayer(hidden, l.id))} />
                  <span>{l.label}</span>
                </label>
              )
            })}
          </div>
        )}
      </div>
      <button className={'pv-btn' + (minimap ? ' on' : '')} aria-pressed={minimap} data-testid="pg-minimap-toggle" title="خريطة صغيرة للبورد كلها" aria-label="خريطة" onClick={() => onMinimap(!minimap)}>
        <Icon name="center" size={16} />
      </button>
      <select className="pv-cloud" data-testid="pg-cloud" aria-label="أسماء الـ components" title="كل component باسمه على AWS أو GCP أو Azure (للبورد دي)" value={cloud} onChange={(e) => onCloud(e.target.value as CloudId)}>
        {CLOUDS.map((c) => (
          <option key={c.id} value={c.id}>{c.id === 'generic' ? 'الأسماء: عام' : c.label}</option>
        ))}
      </select>
      <button className="pv-btn" data-testid="pg-present-btn" disabled={!slides} title={slides ? `اعرض التصميم: ${slides} slide (كل frame slide)` : 'ارسم frame (من الأدوات) حوالين جزء من التصميم، وكل frame هيبقى slide'} onClick={onPresent}>
        عرض
      </button>
    </div>
  )
}
