# 📱 Android Client — Panduan Pengembang

Dokumen ini menjelaskan cara membangun aplikasi Android yang mengirim data sensor ke **Hajj Tracker Dashboard**.

---

## 🗄️ Database Schema

Dashboard membaca tabel `hajjtracker` di Supabase. Pastikan setiap POST dari Android menyertakan kolom berikut:

```sql
CREATE TABLE hajjtracker (
  id           BIGSERIAL PRIMARY KEY,
  username     TEXT NOT NULL,           -- ID unik jamaah (contoh: "jamaah_001")
  lat          DOUBLE PRECISION,        -- GPS latitude
  long         DOUBLE PRECISION,        -- GPS longitude
  battery_level INT,                    -- 0–100 (%)
  temperature  DOUBLE PRECISION,        -- suhu lingkungan (°C)
  proximity    DOUBLE PRECISION,        -- sensor proximity (cm / raw)
  acc_x        DOUBLE PRECISION,        -- accelerometer X (m/s²)
  acc_y        DOUBLE PRECISION,        -- accelerometer Y (m/s²)
  acc_z        DOUBLE PRECISION,        -- accelerometer Z (m/s²)
  gyro_x       DOUBLE PRECISION,        -- gyroscope X (rad/s)
  gyro_y       DOUBLE PRECISION,        -- gyroscope Y (rad/s)
  gyro_z       DOUBLE PRECISION,        -- gyroscope Z (rad/s)
  created_at   TIMESTAMPTZ DEFAULT NOW()
);
```

> ⚠️ Kolom `acc_x/y/z` dan `gyro_x/y/z` **wajib ada** agar fitur HAR (Human Activity Recognition) di dashboard berfungsi.

---

## 🔑 Konfigurasi Supabase

Tambahkan ke `local.properties` atau `BuildConfig` Android:

```
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_ANON_KEY=sb_publishable_xxxxxxxxxxxxxxxxxx
```

> Jangan gunakan `service_role` key di Android. Gunakan `anon`/`publishable` key saja.

---

## 📡 Cara Kirim Data (HTTP POST ke Supabase REST API)

Tidak perlu WebSocket. Gunakan **HTTP polling POST** sederhana setiap interval.

### Contoh Request (Kotlin / OkHttp)

```kotlin
val json = JSONObject().apply {
    put("username", "jamaah_001")
    put("lat", -21.4225)
    put("long", 39.8262)
    put("battery_level", 87)
    put("temperature", 42.5)
    put("proximity", 5.0)
    put("acc_x", 0.12)
    put("acc_y", -0.45)
    put("acc_z", 9.81)
    put("gyro_x", 0.003)
    put("gyro_y", -0.001)
    put("gyro_z", 0.002)
}

val request = Request.Builder()
    .url("$SUPABASE_URL/rest/v1/hajjtracker")
    .post(json.toString().toRequestBody("application/json".toMediaType()))
    .addHeader("apikey", SUPABASE_ANON_KEY)
    .addHeader("Authorization", "Bearer $SUPABASE_ANON_KEY")
    .addHeader("Content-Type", "application/json")
    .addHeader("Prefer", "return=minimal")
    .build()

OkHttpClient().newCall(request).enqueue(...)
```

### Contoh Request (Retrofit + Kotlin Coroutines)

```kotlin
interface HajjTrackerApi {
    @POST("rest/v1/hajjtracker")
    @Headers(
        "Content-Type: application/json",
        "Prefer: return=minimal"
    )
    suspend fun insertRecord(
        @Header("apikey") apiKey: String,
        @Header("Authorization") auth: String,
        @Body record: TrackerRecord
    ): Response<Unit>
}

data class TrackerRecord(
    val username: String,
    val lat: Double?,
    val long: Double?,
    val battery_level: Int?,
    val temperature: Double?,
    val proximity: Double?,
    val acc_x: Double?,
    val acc_y: Double?,
    val acc_z: Double?,
    val gyro_x: Double?,
    val gyro_y: Double?,
    val gyro_z: Double?
)
```

---

## ⏱️ Interval Pengiriman yang Dianjurkan

| Mode | Interval | Keterangan |
|---|---|---|
| **Normal** | 5 detik | Dashboard polling live setiap 5 detik |
| **Hemat baterai** | 30 detik | Masih terhitung "online" (threshold 5 menit) |
| **HAR aktif** | 100 ms | Perlu buffer 128 sample untuk prediksi aktivitas |

> Dashboard menganggap jamaah **online** jika `created_at` terakhir ≤ 5 menit yang lalu.

---

## 📲 Sensor yang Harus Diambil di Android

```kotlin
// 1. GPS
LocationManager / FusedLocationProviderClient
→ lat, long

// 2. Accelerometer (TYPE_ACCELEROMETER)
sensorManager.registerListener(..., Sensor.TYPE_ACCELEROMETER, SensorManager.SENSOR_DELAY_NORMAL)
→ acc_x, acc_y, acc_z  (satuan: m/s²)

// 3. Gyroscope (TYPE_GYROSCOPE)
sensorManager.registerListener(..., Sensor.TYPE_GYROSCOPE, SensorManager.SENSOR_DELAY_NORMAL)
→ gyro_x, gyro_y, gyro_z  (satuan: rad/s)

// 4. Battery
registerReceiver(batteryReceiver, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
→ battery_level (0–100)

// 5. Temperature (jika tersedia — TYPE_AMBIENT_TEMPERATURE)
→ temperature

// 6. Proximity (TYPE_PROXIMITY)
→ proximity
```

---

## 🐛 Masalah Umum & Solusi

### Data tidak muncul di dashboard
- Pastikan kolom `username` tidak `null`
- Pastikan `created_at` menggunakan zona waktu UTC
- Cek RLS (Row Level Security) di Supabase — tabel harus mengizinkan `INSERT` untuk `anon` role

```sql
-- Aktifkan INSERT untuk anon (jalankan di Supabase SQL Editor)
CREATE POLICY "allow anon insert" ON hajjtracker
  FOR INSERT TO anon WITH CHECK (true);
```

### HAR tidak jalan di dashboard
- Kolom `acc_x`, `acc_y`, `acc_z`, `gyro_x`, `gyro_y`, `gyro_z` harus terisi
- Pastikan satuan accelerometer = **m/s²** (bukan g)
- Minimal 128 baris data terbaru harus ada untuk user tersebut

### GPS tidak akurat / null
- Minta izin `ACCESS_FINE_LOCATION` di runtime
- Saat indoor (di Masjidil Haram), gunakan fallback koordinat terakhir yang valid

### Baterai cepat habis
- Gunakan `WorkManager` dengan interval 30 detik saat app di background
- Matikan GPS saat baterai < 20%, hanya kirim sensor IMU

---

## 🗂️ Struktur Data JSON Minimal (wajib)

```json
{
  "username": "jamaah_001",
  "lat": -21.4225,
  "long": 39.8262,
  "battery_level": 87,
  "acc_x": 0.12,
  "acc_y": -0.45,
  "acc_z": 9.81,
  "gyro_x": 0.003,
  "gyro_y": -0.001,
  "gyro_z": 0.002
}
```

---

## ✅ Checklist Sebelum Deploy

- [ ] Supabase URL & key sudah masuk `local.properties`
- [ ] Tabel `hajjtracker` sudah dibuat dengan schema di atas
- [ ] RLS policy INSERT untuk `anon` role sudah aktif
- [ ] Semua sensor (GPS, Accelerometer, Gyroscope) sudah minta izin di manifest
- [ ] Interval kirim data sudah disesuaikan (default: 5 detik)
- [ ] Uji coba: data muncul di `https://haji.vokasioner.lol`
- [ ] Kolom `acc_*` dan `gyro_*` terisi → HAR muncul di profil jamaah
