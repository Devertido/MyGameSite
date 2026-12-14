import { parseWallFolders, type WallFolder } from './wallFolders.ts'
import { isInterfaceTheme, type InterfaceTheme } from '../domain/interfaceThemes.ts'

export const wallVaultsKey = 'arena-atlas:wall:vaults:v1'
export const legacyVaultId = 'legacy'

export type WallVault = { id: string; name: string; wallIds: string[]; folders: WallFolder[]; theme?: InterfaceTheme; worldId?: string }
export type WallVaultCatalog = { active: string | null; vaults: WallVault[]; legacyTheme?: InterfaceTheme; legacyWorldId?: string }

function validTheme(value: unknown): value is InterfaceTheme | undefined {
  return value === undefined || isInterfaceTheme(value)
}

function isWallVault(value: unknown): value is WallVault {
  return !!value && typeof value === 'object'
    && 'id' in value && typeof value.id === 'string' && !!value.id && value.id !== legacyVaultId
    && 'name' in value && typeof value.name === 'string' && !!value.name.trim() && value.name.length <= 120
    && 'wallIds' in value && Array.isArray(value.wallIds) && value.wallIds.every(id => typeof id === 'string' && id !== 'default')
    && 'folders' in value && Array.isArray(value.folders)
    && (!('theme' in value) || validTheme(value.theme))
    && (!('worldId' in value) || typeof value.worldId === 'string' && !!value.worldId)
}

export function parseWallVaults(raw: string): WallVaultCatalog {
  const data: unknown = JSON.parse(raw)
  if (!data || typeof data !== 'object' || !('active' in data) || !('vaults' in data)
    || !Array.isArray(data.vaults) || !data.vaults.every(isWallVault)) throw new Error('Invalid project catalog')
  const { active, vaults } = data
  for (const vault of vaults) parseWallFolders(JSON.stringify(vault.folders))
  const ids = new Set(vaults.map(vault => vault.id))
  const walls = vaults.flatMap(vault => vault.wallIds)
  if (ids.size !== vaults.length || new Set(walls).size !== walls.length
    || !(active === null || active === legacyVaultId || typeof active === 'string' && ids.has(active))) {
    throw new Error('Invalid project membership')
  }
  const legacyTheme = 'legacyTheme' in data ? data.legacyTheme : undefined
  const legacyWorldId = 'legacyWorldId' in data ? data.legacyWorldId : undefined
  if (!validTheme(legacyTheme)) throw new Error('Invalid project theme')
  if (legacyWorldId !== undefined && (typeof legacyWorldId !== 'string' || !legacyWorldId)) throw new Error('Invalid project world')
  return { active, vaults, legacyTheme, legacyWorldId }
}

export function readWallVaults() {
  return parseWallVaults(localStorage.getItem(wallVaultsKey) ?? '{"active":null,"vaults":[]}')
}

export function saveWallVaults(update: (current: WallVaultCatalog) => WallVaultCatalog) {
  const next = update(readWallVaults())
  const raw = JSON.stringify(next)
  parseWallVaults(raw)
  localStorage.setItem(wallVaultsKey, raw)
  return next
}

export function wallsInVault(catalog: WallVaultCatalog, vaultId: string, wallIds: string[]) {
  const assigned = new Set(vaultId === legacyVaultId
    ? catalog.vaults.flatMap(vault => vault.wallIds)
    : catalog.vaults.find(vault => vault.id === vaultId)?.wallIds)
  return wallIds.filter(id => vaultId === legacyVaultId ? !assigned.has(id) : assigned.has(id))
}
