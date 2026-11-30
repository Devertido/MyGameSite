import { studyStorageKey, type Study } from '../domain/study.ts'
import { t } from '../i18n.ts'

export class StudyChangedError extends Error {
  constructor() {
    super(t('Кабинет изменился в другой вкладке. Обновите страницу перед сохранением.'))
    this.name = 'StudyChangedError'
  }
}

export function writeStudySnapshot(
  next: Study,
  expectedRaw: string | null,
  storage: Pick<Storage, 'getItem' | 'setItem'> = globalThis.localStorage,
): string {
  if (storage.getItem(studyStorageKey) !== expectedRaw) throw new StudyChangedError()
  const raw = JSON.stringify(next)
  storage.setItem(studyStorageKey, raw)
  return raw
}
