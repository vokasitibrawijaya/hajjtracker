#!/usr/bin/env node
/**
 * scripts/download-datasets.mjs
 *
 * Downloads public HAR datasets and extracts the necessary files
 * into public/datasets/ so HARTrainer can auto-load them.
 *
 * Usage:
 *   node scripts/download-datasets.mjs
 *   node scripts/download-datasets.mjs --only uci
 *   node scripts/download-datasets.mjs --only motionsense
 *
 * Datasets:
 *   uci         – UCI HAR (X_train.txt, y_train.txt, X_test.txt, y_test.txt)
 *   motionsense – MotionSense (CSV files per activity per subject)
 */

import { createWriteStream, mkdirSync, existsSync, statSync, readdirSync, unlinkSync, renameSync, writeFileSync } from 'fs'
import { readFile, mkdir, rm } from 'fs/promises'
import { join, dirname } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import https from 'https'
import http from 'http'
import { createGunzip } from 'zlib'
import { pipeline } from 'stream/promises'
import { createReadStream } from 'fs'
import { createRequire } from 'module'

const require = createRequire(import.meta.url)

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const DEST = join(ROOT, 'public', 'datasets')

// ── ANSI colors ───────────────────────────────────────────────────────────────
const c = {
  green: s => `\x1b[32m${s}\x1b[0m`,
  yellow: s => `\x1b[33m${s}\x1b[0m`,
  red: s => `\x1b[31m${s}\x1b[0m`,
  cyan: s => `\x1b[36m${s}\x1b[0m`,
  bold: s => `\x1b[1m${s}\x1b[0m`,
}

// ── Parse CLI args ────────────────────────────────────────────────────────────
const args = process.argv.slice(2)
const onlyIdx = args.indexOf('--only')
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : null

// ── Helpers ───────────────────────────────────────────────────────────────────
function ensureDir(p) {
  mkdirSync(p, { recursive: true })
}

function fetchFollow(url, dest) {
  return new Promise((resolve, reject) => {
    const file = createWriteStream(dest)
    let downloaded = 0
    let total = 0
    let lastPct = -1

    const doGet = (url) => {
      const mod = url.startsWith('https') ? https : http
      mod.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, res => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          doGet(res.headers.location)
          return
        }
        if (res.statusCode !== 200) {
          reject(new Error(`HTTP ${res.statusCode} for ${url}`))
          return
        }
        total = parseInt(res.headers['content-length'] || '0', 10)
        res.on('data', chunk => {
          downloaded += chunk.length
          if (total > 0) {
            const pct = Math.floor((downloaded / total) * 100)
            if (pct !== lastPct && pct % 10 === 0) {
              process.stdout.write(`\r  ${c.cyan('↓')} ${pct}% (${(downloaded / 1024 / 1024).toFixed(1)} MB)`)
              lastPct = pct
            }
          }
        })
        res.pipe(file)
        file.on('finish', () => {
          file.close()
          process.stdout.write('\n')
          resolve()
        })
      }).on('error', reject)
    }
    doGet(url)
  })
}

// Dynamic import of unzipper (install if missing)
async function getUnzipper() {
  try {
    return require('unzipper')
  } catch {
    console.log(c.yellow('  Installing unzipper…'))
    const { execSync } = await import('child_process')
    execSync('npm install --no-save unzipper', { stdio: 'inherit', cwd: ROOT })
    return require('unzipper')
  }
}

async function unzip(zipPath, targetDir, filterFn) {
  const unzipper = await getUnzipper()
  ensureDir(targetDir)
  return new Promise((resolve, reject) => {
    createReadStream(zipPath)
      .pipe(unzipper.Parse())
      .on('entry', entry => {
        const name = entry.path
        if (filterFn(name)) {
          const parts = name.split('/')
          const filename = parts[parts.length - 1]
          const outPath = join(targetDir, filename)
          console.log(`  ${c.green('✓')} Extracted: ${filename}`)
          entry.pipe(createWriteStream(outPath))
        } else {
          entry.autodrain()
        }
      })
      .on('close', resolve)
      .on('error', reject)
  })
}

// ── Dataset definitions ───────────────────────────────────────────────────────
const DATASETS = {

  uci: {
    name: 'UCI HAR Dataset',
    url: 'https://archive.ics.uci.edu/static/public/240/human+activity+recognition+using+smartphones.zip',
    dest: join(DEST, 'uci-har'),
    zipName: 'uci-har.zip',
    note: 'X_train.txt (561 features × 7352 samples), y_train.txt, X_test.txt, y_test.txt',
    async extract(zipPath, dest) {
      // UCI zip contains a nested zip: UCI HAR Dataset.zip
      const unzipper = await getUnzipper()
      ensureDir(dest)

      // First extract inner zip from outer
      const innerZipPath = join(dest, '_inner.zip')
      await new Promise((resolve, reject) => {
        createReadStream(zipPath)
          .pipe(unzipper.Parse())
          .on('entry', entry => {
            const name = entry.path
            if (name.endsWith('.zip')) {
              console.log(`  ${c.cyan('→')} Found inner zip: ${name}`)
              entry.pipe(createWriteStream(innerZipPath)).on('finish', resolve)
            } else {
              entry.autodrain()
            }
          })
          .on('close', resolve)
          .on('error', reject)
      })

      // Extract the needed txt files from inner zip
      const needed = ['X_train.txt', 'y_train.txt', 'X_test.txt', 'y_test.txt', 'activity_labels.txt', 'features.txt']
      await unzip(innerZipPath, dest, name => needed.some(n => name.endsWith('/' + n) || name === n))

      // Cleanup inner zip
      unlinkSync(innerZipPath)

      // Write manifest
      writeFileSync(join(dest, 'manifest.json'), JSON.stringify({
        dataset: 'UCI HAR',
        format: 'uci',
        files: { x_train: 'X_train.txt', y_train: 'y_train.txt', x_test: 'X_test.txt', y_test: 'y_test.txt' },
        num_classes: 6,
        num_features: 561,
        labels: ['WALKING','WALKING_UPSTAIRS','WALKING_DOWNSTAIRS','SITTING','STANDING','LAYING'],
      }, null, 2))
    },
  },

  motionsense: {
    name: 'MotionSense Dataset',
    url: 'https://github.com/mmalekzadeh/motion-sense/raw/master/data/A_DeviceMotion_data.zip',
    dest: join(DEST, 'motionsense'),
    zipName: 'motionsense.zip',
    note: 'Accelerometer + Gyroscope CSV files per activity per subject',
    async extract(zipPath, dest) {
      const unzipper = await getUnzipper()
      ensureDir(dest)

      // Extract all CSV files, reorganize into flat merged CSV
      const allRows = ['acc_x,acc_y,acc_z,gyro_x,gyro_y,gyro_z,label']
      const activityMap = {
        'dws': 'WALKING_DOWNSTAIRS',
        'ups': 'WALKING_UPSTAIRS',
        'wlk': 'WALKING',
        'jog': 'WALKING',  // map jogging → walking for 6-class compatibility
        'sit': 'SITTING',
        'std': 'STANDING',
      }
      let fileCount = 0

      await new Promise((resolve, reject) => {
        createReadStream(zipPath)
          .pipe(unzipper.Parse())
          .on('entry', entry => {
            const name = entry.path
            const match = name.match(/([a-z]+)_\d+\/sub_\d+\.csv$/)
            if (match) {
              const actCode = match[1]
              const activity = activityMap[actCode]
              if (!activity) { entry.autodrain(); return }
              fileCount++

              const chunks = []
              entry.on('data', d => chunks.push(d))
              entry.on('end', () => {
                const txt = Buffer.concat(chunks).toString()
                const lines = txt.trim().split('\n')
                const header = lines[0].toLowerCase().split(',').map(s => s.trim())
                // MotionSense columns: attitude.roll,attitude.pitch,attitude.yaw,
                //   gravity.x,gravity.y,gravity.z,rotationRate.x,rotationRate.y,rotationRate.z,
                //   userAcceleration.x,userAcceleration.y,userAcceleration.z
                const gi = { gx: header.indexOf('rotationrate.x'), gy: header.indexOf('rotationrate.y'), gz: header.indexOf('rotationrate.z'),
                             ax: header.indexOf('useracceleration.x'), ay: header.indexOf('useracceleration.y'), az: header.indexOf('useracceleration.z') }
                for (let i = 1; i < lines.length; i++) {
                  const cols = lines[i].split(',')
                  if (cols.length < 6) continue
                  const row = [
                    cols[gi.ax] ?? '0', cols[gi.ay] ?? '0', cols[gi.az] ?? '0',
                    cols[gi.gx] ?? '0', cols[gi.gy] ?? '0', cols[gi.gz] ?? '0',
                    activity,
                  ].map(v => v.trim()).join(',')
                  allRows.push(row)
                }
              })
            } else {
              entry.autodrain()
            }
          })
          .on('close', resolve)
          .on('error', reject)
      })

      const outCsv = join(dest, 'motionsense_merged.csv')
      writeFileSync(outCsv, allRows.join('\n'))
      console.log(`  ${c.green('✓')} Merged ${fileCount} files → motionsense_merged.csv (${allRows.length - 1} rows)`)

      writeFileSync(join(dest, 'manifest.json'), JSON.stringify({
        dataset: 'MotionSense',
        format: 'csv',
        files: { csv: 'motionsense_merged.csv' },
        num_classes: 6,
        labels: ['WALKING','WALKING_UPSTAIRS','WALKING_DOWNSTAIRS','SITTING','STANDING','LAYING'],
      }, null, 2))
    },
  },
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function downloadOne(key, ds) {
  console.log(c.bold(`\n📦 ${ds.name}`))
  console.log(`  ${c.cyan('Note:')} ${ds.note}`)

  ensureDir(ds.dest)
  const manifestPath = join(ds.dest, 'manifest.json')

  if (existsSync(manifestPath)) {
    console.log(c.green('  ✓ Already downloaded, skipping. Delete folder to re-download.'))
    return
  }

  const zipPath = join(DEST, ds.zipName)

  // Download
  console.log(`  ${c.cyan('↓')} Downloading…`)
  try {
    await fetchFollow(ds.url, zipPath)
  } catch (e) {
    console.log(c.red(`  ✗ Download failed: ${e.message}`))
    return
  }

  const zipSize = statSync(zipPath).size
  console.log(`  ${c.green('✓')} Downloaded ${(zipSize / 1024 / 1024).toFixed(1)} MB`)

  // Extract
  console.log(`  ${c.cyan('→')} Extracting…`)
  try {
    await ds.extract(zipPath, ds.dest)
  } catch (e) {
    console.log(c.red(`  ✗ Extract failed: ${e.message}`))
    return
  }

  // Cleanup zip
  unlinkSync(zipPath)
  console.log(c.green(`  ✓ Done → public/datasets/${key === 'uci' ? 'uci-har' : key}/`))
}

async function main() {
  console.log(c.bold('\n🤖 HAR Dataset Downloader'))
  console.log('─'.repeat(40))
  ensureDir(DEST)

  const toDownload = only ? { [only]: DATASETS[only] } : DATASETS
  if (only && !DATASETS[only]) {
    console.log(c.red(`Unknown dataset: ${only}. Options: ${Object.keys(DATASETS).join(', ')}`))
    process.exit(1)
  }

  for (const [key, ds] of Object.entries(toDownload)) {
    await downloadOne(key, ds)
  }

  console.log(c.bold('\n✅ All done!'))
  console.log(`Files saved to: ${c.cyan('public/datasets/')}`)
  console.log('Buka halaman /har di browser untuk melatih model dengan dataset ini.\n')
}

main().catch(e => { console.error(c.red(e.message)); process.exit(1) })
