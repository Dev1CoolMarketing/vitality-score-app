# Test Push Curl

Use this when the installed app is a `development` build using the staging backend:

- Backend: `https://rayhawk-backend-staging.up.railway.app/v1`
- Route: `POST /notifications/test-push/me`

Replace `YOUR_EMAIL` and `YOUR_PASSWORD` before running:

```bash
EMAIL='YOUR_EMAIL'; PASSWORD='YOUR_PASSWORD'; TOKEN=$(curl -s 'https://utxzvtklzakanvrgdhmh.supabase.co/auth/v1/token?grant_type=password' \
  -H 'apikey: sb_publishable_cWzo8qGaidRENoTdwA-9sA_G_f04V2R' \
  -H 'Authorization: Bearer sb_publishable_cWzo8qGaidRENoTdwA-9sA_G_f04V2R' \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" | ruby -rjson -e 'print JSON.parse(STDIN.read).fetch("access_token")'); \
curl -X POST 'https://rayhawk-backend-staging.up.railway.app/v1/notifications/test-push/me' \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"title":"Test push","body":"If you see this on the phone, push is working."}'
```

Expected results:

- `401` means auth/token is wrong
- `404` means you hit the wrong backend or an old deployment
- JSON notification output means the backend accepted the request and attempted push delivery
