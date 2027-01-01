import { memo, useState, type CSSProperties } from 'react'
import { ZoomIn } from 'lucide-react'
import { DEPARTMENT_BY_ID } from '@/data/departments'
import type { FestEvent } from '@/data/types'
import { Dialog, DialogCloseButton } from './Dialog'

// Code 128 symbol values 0–106. Each digit is a module count, alternating
// bar and space. All symbols use 11 modules except the 13-module stop.
const patterns = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
]

const START_B = 104
const STOP = 106
const QUIET = 11

// One path per visible ticket. No canvas, fetch, or per-bar DOM nodes.
const Code128 = memo(function Code128({ code }: { code: string }) {
  const values = Array.from(code, (char) => char.charCodeAt(0) - 32)
  const sum = values.reduce((total, value, i) => total + value * (i + 1), START_B)
  let x = QUIET
  let path = ''
  for (const value of [START_B, ...values, sum % 103, STOP]) {
    const pattern = patterns[value]
    for (let i = 0; i < pattern.length; i++) {
      const width = Number(pattern[i])
      if (i % 2 === 0) path += `M${x} 0h${width}v1H${x}Z`
      x += width
    }
  }

  const modules = x + QUIET
  return (
    <svg
      aria-hidden
      className="event-barcode"
      style={{ '--symbol-width': `${modules}px` } as CSSProperties}
      viewBox={`0 0 ${modules} 1`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
    >
      <path d={path} fill="#000" />
    </svg>
  )
})

export const EventBarcode = memo(function EventBarcode({
  event, disabled,
}: { event: FestEvent; disabled: boolean }) {
  const [open, setOpen] = useState(false)
  const { code, name, dept } = event

  return (
    <>
      <button
        type="button"
        className="event-stub"
        aria-label={`Enlarge barcode ${code} for ${name}`}
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <Code128 code={code} />
        <span>{code}<ZoomIn size={14} aria-hidden /></span>
      </button>
      {open && (
        <Dialog
          open={open}
          onOpenChange={setOpen}
          title={name}
          description={DEPARTMENT_BY_ID[dept].fullName}
          footer={<DialogCloseButton onClick={() => setOpen(false)}>Close</DialogCloseButton>}
        >
          <div className="event-barcode-large">
            <Code128 code={code} />
            {code}
          </div>
        </Dialog>
      )}
    </>
  )
})
