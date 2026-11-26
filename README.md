# Game Account API (Render + PostgreSQL)

Bu proje kendi oyunun için hesap oluşturma, giriş yapma ve oyuncu profilini sunar.
Yeni hesaplarda başlangıç değerleri: **0 altın, 0 elmas, seviye 1**.

> Bu API tek başına yüklediğin Free Fire APK'sını değiştirmez veya ona otomatik bağlanmaz. APK/oyun istemcisinde bu API'ye istek gönderecek istemci kodu ayrıca yazılmalıdır. Orijinal oyunun özel sunucu protokolünü taklit etmez.

## API uçları

| Method | Endpoint | Açıklama |
|---|---|---|
| GET | `/health` | Sunucu sağlık kontrolü |
| POST | `/api/auth/register` | Hesap oluştur |
| POST | `/api/auth/login` | Giriş yap |
| GET | `/api/me` | Oturum açmış oyuncunun profili |

### Kayıt örneği

`POST /api/auth/register`

```json
{
  "username": "Oyuncu123",
  "email": "oyuncu@example.com",
  "password": "GucluBirSifre123"
}
```

### Giriş örneği

`POST /api/auth/login`

```json
{
  "login": "oyuncu@example.com",
  "password": "GucluBirSifre123"
}
```

Başarılı kayıt/giriş yanıtında `token` ve `player` döner. Token'ı istemcide güvenli biçimde sakla. Profil isteğinde şu başlığı gönder:

`Authorization: Bearer TOKEN`

### Profil

`GET /api/me`

Örnek yanıt:

```json
{
  "player": {
    "id": "1",
    "username": "Oyuncu123",
    "email": "oyuncu@example.com",
    "gold": 0,
    "diamonds": 0,
    "level": 1,
    "createdAt": "..."
  }
}
```

## GitHub ve Render kurulumu

1. ZIP'i aç ve içindeki dosyaları GitHub deposunun kök dizinine yükle.
2. Render'da yeni bir **PostgreSQL** veritabanı oluştur.
3. Render'da **New + → Web Service** seçip GitHub deposunu bağla.
4. Build Command: `npm install`
5. Start Command: `npm start`
6. Web Service Environment bölümüne şunları ekle:
   - `DATABASE_URL`: Render PostgreSQL'in **Internal Database URL** değeri (aynı Render bölgesindeyse).
   - `JWT_SECRET`: En az 32 karakterlik rastgele, gizli bir değer.
   - `PGSSL`: `true` (bağlantı SSL gerektiriyorsa; bu şablon Render için true ayarlı gelir).
   - `CORS_ORIGIN`: İstemcinin web origin'i; native mobil uygulamada `*` bırakılabilir.
7. Deploy tamamlanınca `https://SENIN-SERVISIN.onrender.com/health` adresini aç. `{"ok":true,...}` görmelisin.

`render.yaml` Blueprint ile kurulumu da destekler. Veritabanını ayrıca oluşturup `DATABASE_URL` değerini bağlaman gerekir.

## Güvenlik notları

- `.env` dosyasını veya gerçek `JWT_SECRET` değerini GitHub'a yükleme.
- Şifreler bcrypt ile hash'lenir; düz metin saklanmaz.
- Altın/elmas değerlerini istemciden kabul eden bir endpoint bilerek eklenmedi. Para bakiyeleri yalnızca sunucu tarafındaki güvenilir oyun mantığıyla değiştirilmeli.
- Gerçek oyuna çıkmadan önce e-posta doğrulama, şifre sıfırlama, hesap silme, yedekleme ve daha sıkı rate limit ekle.
