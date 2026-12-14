import { useState } from 'react'
import { Share2 } from 'lucide-react'
import ShareDialog from './ShareDialog'

export default function ShareButton() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        title="Share page (view-only link)"
        onClick={() => setOpen(true)}
        className="w-10 h-10 flex items-center justify-center rounded-lg text-[#1b1b1f] dark:text-[#e5e5e5] hover:bg-[#f1f0ff] dark:hover:bg-[#2a2a2a] transition-colors"
      >
        <Share2 size={16} strokeWidth={1.8} />
      </button>
      {open && <ShareDialog onClose={() => setOpen(false)} />}
    </>
  )
}
