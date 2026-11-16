# Tahap 9 — Review & Approval

```
Agent Strategi ─► [G1 strategi] ─setujui─► Kalender ─► Copywriter ─► Agent Desain/Editor
                      │revisi(catatan)→ Agent Strategi        │
                      │tolak → susun ulang                     ▼
                                              [G1 feed: owner/tim] ─setujui─► [G2 klien di portal] ─setujui─► produksi & jadwal
                                                 │revisi per konten            │revisi per konten (≤ jatah paket)
                                                 │→ copy/desain/video agen     │→ agen terkait → kembali ke G1
                                                 │tolak → tulis ulang semua    │di luar jatah → tunggu konfirmasi owner
```

## Data
- `review_gates` (diperluas): `target_type` strategy|feed, status + `rejected`, `period`, `summary` (versi copy/desain/video yang direview), `extra`, `extra_confirmed`, `decided_role`.
- `review_items`: catatan per konten (`target` strategy|copy|design|video|umum), `routed_at`, `resolved_at`.
- `notifications` + `notification_reads`: audiens `team` / `client`; RLS memastikan tim hanya melihat klien yang ditugaskan dan klien hanya miliknya.

## Fungsi
| Fungsi | Siapa | Efek |
|---|---|---|
| trigger `strategy_draft_gate` | otomatis | draf strategi baru/berubah → G1 ronde berikutnya + notifikasi tim |
| `review_strategy(id, keputusan, catatan)` | owner, tim yang ditugaskan | setuju → `apply_strategy`; revisi → `strategy.revise` (Agent Strategi + catatan); tolak → `strategy.rejected` (susun ulang) |
| `feed_status(strategy)` | owner, tim | total, copy disetujui, berdesain, siap |
| `submit_feed(strategy)` | owner, tim, agen | buka G1 feed (snapshot versi) |
| `review_feed(gate, keputusan, catatan, items)` | G1: owner/tim · G2: klien/owner | lihat diagram; item → `revision.route` |
| `confirm_extra_revision(gate)` | owner | teruskan revisi di luar jatah |
| `client_rev_limit(client)` | — | override klien → max(services.rev_limit) → 2 |

## Agen yang menerima revisi (`route_revisions`)
- **copy** → `copy_status = changes` + catatan → Copywriter menulis versi baru → antrean review copy.
- **design** → Agent Desain merender versi baru dengan catatan tercatat (desainer menyempurnakan).
- **video** → Agent Editor: edit otomatis baru dengan catatan (bila ada footage), selain itu tugas editor.
- **umum** → tugas PM.

## Notifikasi
Setiap perubahan status memanggil `notify()` → baris notifikasi (lonceng) + job `deliver_notification`: email ke owner + tim yang ditugaskan, atau email + WhatsApp siap kirim ke PIC klien. Video disetujui/minta revisi juga memberi kabar.

## Uji
`supabase/tests/review_test.sql` R1–R14: gerbang terbuka otomatis, catatan wajib, ronde, kelengkapan feed, revisi per konten diteruskan, gerbang klien dengan jatah 1, revisi tambahan ditahan & dikonfirmasi owner (tim ditolak), persetujuan klien → slot approved, klien tidak melihat gerbang internal/notifikasi tim.
