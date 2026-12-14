import { useSyncExternalStore } from 'react'
import { getStorageStatus, subscribeStorageStatus } from '@/app/storageStatus'

/** D6: the two ways saving can stop, said out loud (storage full; the board changed in another tab). */
export function StorageBanner({ onAdopt, onKeepMine }: { onAdopt: () => void; onKeepMine: () => void }) {
  const { full, conflict } = useSyncExternalStore(subscribeStorageStatus, getStorageStatus)
  if (!full && !conflict) return null
  return (
    <div className="storage-banner" role="alert" data-testid="storage-banner">
      {conflict ? (
        <>
          <span data-testid="storage-conflict">البورد دي اتعدّلت في tab تانية. محدش هيمسح التاني: اختار تكمّل بأنهي نسخة.</span>
          <button type="button" onClick={onAdopt} data-testid="storage-adopt">افتح اللي اتحفظ في التاب التانية</button>
          <button type="button" onClick={onKeepMine} data-testid="storage-keep">كمّل بالنسخة اللي قدامي</button>
        </>
      ) : (
        <span data-testid="storage-full">
          مساحة التخزين في المتصفح اتملت، فآخر تعديل مااتحفظش. امسح بورد أو نسخ قديمة، أو نزّل شغلك كصورة/PDF قبل ما تقفل الصفحة.
        </span>
      )}
    </div>
  )
}
