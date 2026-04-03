import { useTranslations } from 'next-intl'

export default function HomePage() {
  const t = useTranslations('home.hero')

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-24">
      <h1 className="text-4xl font-bold text-green-700">{t('title')}</h1>
      <p className="mt-4 text-lg text-gray-600">{t('subtitle')}</p>
      <button className="mt-8 rounded-lg bg-green-600 px-6 py-3 text-white hover:bg-green-700">
        {t('cta')}
      </button>
    </main>
  )
}
