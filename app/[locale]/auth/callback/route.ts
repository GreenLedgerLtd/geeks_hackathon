import { createClient } from '@/lib/supabase/server'
import { type NextRequest, NextResponse } from 'next/server'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ locale: string }> }
) {
  const { locale } = await params
  const { searchParams } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next')

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      // Fetch the user's role to redirect to the right dashboard
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .single()

        const role = profile?.role ?? 'investor'
        const destination = next ?? `/${locale}/dashboard/${role}`
        return NextResponse.redirect(new URL(destination, request.url))
      }
    }
  }

  // Something went wrong — send back to login with error
  return NextResponse.redirect(
    new URL(`/${locale}/auth/login?error=confirmation_failed`, request.url)
  )
}
