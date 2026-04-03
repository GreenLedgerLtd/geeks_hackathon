export type UserRole = 'developer' | 'investor' | 'admin'

export type Profile = {
  id: string
  email: string
  full_name: string | null
  role: UserRole
  organization: string | null
  country: string | null
  preferred_locale: 'en' | 'fr'
  avatar_url: string | null
  created_at: string
  updated_at: string
}
