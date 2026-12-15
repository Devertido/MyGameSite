import { useEffect, useState } from 'react'
import type { Banner } from '../domain/banner'
import { bannerUrl } from '../domain/bannerArt'
import { symbolPng } from '../domain/bannerBitmap'
import { t } from '../i18n'

export function BannerImage({ banner, alt, className }: { banner: Banner; alt: string; className?: string }) {
  const [src, setSrc] = useState<string>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    symbolPng(banner).then(png => {
      if (!active) return
      setSrc(bannerUrl(banner, png))
      setFailed(false)
    }).catch(() => {
      if (active) setFailed(true)
    })
    return () => { active = false }
  }, [banner])

  if (failed) return <span role="alert">{t('Не удалось загрузить символ. Выберите другой или обновите страницу.')}</span>
  return <img className={className} src={src} alt={alt} draggable={false} />
}
