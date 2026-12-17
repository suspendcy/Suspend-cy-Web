# Sync engine

Setiap catatan dari luar Studio masuk sebagai **event sinkron**.

```json
{
  "eventId": "cc:SEMUA-ADA:2026-12-17T16:20:00Z:brief-januari",
  "source": "claude_code | claude_chat | github | studio | manual",
  "destination": "pc_tasks | pc_kb | pc_convos | pc_deliverables | pc_decisions | pc_refs | pc_activity",
  "projectId": "SEMUA-ADA",
  "type": "task.create | kb.add | convo.import | deliverable.add | decision.add | ref.add | activity.add",
  "at": "ISO-8601",
  "status": "pending | synced | failed | needs_review",
  "error": null,
  "payload": {}
}
```

Aturan:
1. `projectId` harus ada di `pc_projects`. Kalau tidak: status `needs_review`, tidak ditulis ke koleksi tujuan.
2. `eventId` = sumber + ID asli (mis. `gh:Suspend-cy-Web:pr:20`). Event dengan `eventId` yang sudah `synced` diabaikan (anti-duplikat).
3. Gagal tulis → `failed` + pesan error, bisa dicoba ulang dari Studio. Error tidak pernah dibuang.
4. `synced` hanya ditulis sesudah data benar-benar tersimpan.
