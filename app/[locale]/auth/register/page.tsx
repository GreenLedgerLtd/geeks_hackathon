'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/client'

const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  fullName: z.string().min(2),
  organization: z.string().optional(),
  role: z.enum(['developer', 'investor']),
})

type FieldErrors = Partial<Record<keyof z.infer<typeof RegisterSchema>, string[]>>

export default function RegisterPage() {
  const t = useTranslations('auth.register')
  const locale = useLocale()
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [showConfirmation, setShowConfirmation] = useState(false)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setServerError(null)
    setFieldErrors({})

    const formData = new FormData(e.currentTarget)
    const raw = {
      email: formData.get('email') as string,
      password: formData.get('password') as string,
      fullName: formData.get('fullName') as string,
      organization: (formData.get('organization') as string) || undefined,
      role: formData.get('role') as string,
    }

    const result = RegisterSchema.safeParse(raw)
    if (!result.success) {
      const flat = result.error.flatten().fieldErrors
      setFieldErrors(flat as FieldErrors)
      return
    }

    const values = result.data
    setIsLoading(true)

    try {
      const supabase = createClient()
      const { data, error } = await supabase.auth.signUp({
        email: values.email,
        password: values.password,
        options: {
          data: {
            role: values.role,
            full_name: values.fullName,
            organization: values.organization ?? null,
          },
          emailRedirectTo: `${window.location.origin}/${locale}/auth/callback`,
        },
      })

      if (error) {
        setServerError(error.message)
        return
      }

      if (data.session && data.user) {
        // Email confirmation not required — update profile and go to dashboard
        await supabase
          .from('profiles')
          .update({
            full_name: values.fullName,
            organization: values.organization ?? null,
          })
          .eq('id', data.user.id)

        router.push(`/${locale}/dashboard/${values.role}`)
        router.refresh()
      } else {
        // Email confirmation required
        setShowConfirmation(true)
      }
    } finally {
      setIsLoading(false)
    }
  }

  if (showConfirmation) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-10 shadow-sm text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-100">
            <svg
              className="h-7 w-7 text-green-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
              />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900">{t('checkEmail')}</h2>
          <p className="mt-2 text-sm text-gray-500">{t('checkEmailDesc')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="mb-8 text-center">
          <Link
            href={`/${locale}`}
            className="inline-block text-2xl font-bold text-green-700 mb-6"
          >
            GreenLedger
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">{t('title')}</h1>
          <p className="mt-1.5 text-sm text-gray-500">{t('subtitle')}</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl bg-white p-8 shadow-sm border border-gray-100"
        >
          {serverError && (
            <div className="rounded-lg bg-red-50 border border-red-100 p-3 text-sm text-red-700">
              {serverError}
            </div>
          )}

          {/* Role selection */}
          <div>
            <label className="mb-2.5 block text-sm font-medium text-gray-700">
              {t('roleLabel')}
            </label>
            <div className="grid grid-cols-2 gap-3">
              {(['developer', 'investor'] as const).map((role) => (
                <label key={role} className="relative cursor-pointer">
                  <input
                    type="radio"
                    name="role"
                    value={role}
                    className="peer sr-only"
                    required
                  />
                  <div className="rounded-xl border-2 border-gray-200 p-4 transition-all peer-checked:border-green-600 peer-checked:bg-green-50 hover:border-gray-300">
                    <div className="text-sm font-semibold text-gray-900">
                      {role === 'developer' ? t('roleDeveloper') : t('roleInvestor')}
                    </div>
                    <div className="mt-0.5 text-xs text-gray-500 leading-snug">
                      {role === 'developer'
                        ? t('roleDeveloperDesc')
                        : t('roleInvestorDesc')}
                    </div>
                  </div>
                </label>
              ))}
            </div>
            {fieldErrors.role && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.role[0]}</p>
            )}
          </div>

          {/* Full name */}
          <div>
            <label
              htmlFor="fullName"
              className="block text-sm font-medium text-gray-700"
            >
              {t('fullNameLabel')}
            </label>
            <input
              id="fullName"
              name="fullName"
              type="text"
              autoComplete="name"
              placeholder={t('fullNamePlaceholder')}
              className="mt-1.5 block w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 shadow-xs focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20"
            />
            {fieldErrors.fullName && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.fullName[0]}</p>
            )}
          </div>

          {/* Organization */}
          <div>
            <label
              htmlFor="organization"
              className="block text-sm font-medium text-gray-700"
            >
              {t('organizationLabel')}
            </label>
            <input
              id="organization"
              name="organization"
              type="text"
              autoComplete="organization"
              placeholder={t('organizationPlaceholder')}
              className="mt-1.5 block w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 shadow-xs focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20"
            />
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-gray-700"
            >
              {t('emailLabel')}
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder={t('emailPlaceholder')}
              className="mt-1.5 block w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 shadow-xs focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20"
            />
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.email[0]}</p>
            )}
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-gray-700"
            >
              {t('passwordLabel')}
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              className="mt-1.5 block w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 shadow-xs focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20"
            />
            <p className="mt-1 text-xs text-gray-400">{t('passwordHint')}</p>
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.password[0]}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-lg bg-green-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isLoading ? '...' : t('submit')}
          </button>

          <p className="text-center text-sm text-gray-500">
            {t('signinLink')}{' '}
            <Link
              href={`/${locale}/auth/login`}
              className="font-medium text-green-600 hover:text-green-700"
            >
              {t('signinLinkAction')}
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
