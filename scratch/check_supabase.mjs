import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://kxsevjbuwqgodeiknegf.supabase.co'
const supabaseKey = 'sb_publishable_qrvqDWJXoKn34t0_DepUlA_q5qprh3P'
const supabase = createClient(supabaseUrl, supabaseKey)

const tables = [
  'todos',
  'locations',
  'tracking',
  'users',
  'profiles',
  'guide_content',
  'historical_points',
  'pilgrims',
  'groups',
  'messages',
  'checkpoints'
]

async function checkTables() {
  console.log('Checking tables...')
  for (const table of tables) {
    const { data, error } = await supabase.from(table).select('*').limit(1)
    if (!error) {
      console.log(`Table found: ${table}`)
      const { data: allData } = await supabase.from(table).select('*')
      console.log(`Data for ${table}:`, JSON.stringify(allData, null, 2))
    } else {
      if (error.code !== '42P01') { // 42P01 is "relation does not exist"
         console.log(`Error on table ${table}:`, error.message)
      }
    }
  }
}

checkTables()
