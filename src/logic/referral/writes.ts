import type { AppComponents } from '../../types/system'

export async function referralWritesEnabled(config: AppComponents['config']): Promise<boolean> {
  const value = await config.getString('REFERRAL_WRITES_ENABLED')
  if (value === undefined || value === 'true') return true
  if (value === 'false') return false
  throw new Error('REFERRAL_WRITES_ENABLED must be true or false')
}
