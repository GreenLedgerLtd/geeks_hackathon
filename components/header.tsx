import Link from 'next/link'
import { getTranslations, getLocale } from 'next-intl/server'
import { createClient } from '@/lib/supabase/server'
import { LocaleSwitcher } from './locale-switcher'
import { UserMenu } from './user-menu'
import type { Profile } from '@/types'

export async function Header() {
  const [t, tNav, locale] = await Promise.all([
    getTranslations('header'),
    getTranslations('nav'),
    getLocale(),
  ])

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  let profile: Pick<Profile, 'full_name' | 'email' | 'role'> | null = null

  if (user) {
    const { data } = await supabase
      .from('profiles')
      .select('full_name, email, role')
      .eq('id', user.id)
      .single()

    profile = data
  }

  return (
    <header className="sticky top-0 z-40 border-b border-gray-100 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <Link
          href={`/${locale}`}
          className="flex items-center gap-2 text-xl font-bold text-green-700 hover:text-green-800 transition-colors"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-green-600 text-white text-sm font-black">
            G
          </span>
          GreenLedger
        </Link>

        {/* Nav links */}
        <nav className="hidden md:flex items-center gap-1">
          <Link
            href={`/${locale}/projects`}
            className="rounded-md px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors"
          >
            {tNav('projects')}
          </Link>
          <Link
            href={`/${locale}/about`}
            className="rounded-md px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors"
          >
            {tNav('about')}
          </Link>
        </nav>

        {/* Right side */}
        <div className="flex items-center gap-2">
          <LocaleSwitcher />

          {profile ? (
            <UserMenu profile={profile} />
          ) : (
            <>
              <Link
                href={`/${locale}/auth/login`}
                className="rounded-lg px-3.5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
              >
                {t('signIn')}
              </Link>
              <Link
                href={`/${locale}/auth/register`}
                className="rounded-lg bg-green-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-green-700 transition-colors"
              >
                {t('getStarted')}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
