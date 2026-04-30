import { createClient } from '@/utils/supabase/server'
import { cookies } from 'next/headers'
import UserDetailView from '@/components/UserDetailView'
import { notFound } from 'next/navigation'

export default async function UserPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params
  const cookieStore = await cookies()
  const supabase = createClient(cookieStore)

  // Fetch initial data for this user
  const { data, error } = await supabase
    .from('hajjtracker')
    .select('*')
    .eq('username', username)
    .order('created_at', { ascending: false })
    .limit(100)

  if (error || !data || data.length === 0) {
    // If no data found for this username, we can still show the page but it might be empty
    // Or we can redirect/show error.
  }

  return <UserDetailView username={username} initialData={data || []} />
}
