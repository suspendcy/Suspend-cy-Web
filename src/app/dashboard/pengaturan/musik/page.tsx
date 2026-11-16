import { requireRole } from "@/lib/auth";
import { MusicLibrary } from "@/components/video/MusicLibrary";
/** Pustaka musik berlisensi untuk Agent Editor (owner). */
export default async function Musik() {
  await requireRole(["owner"], "/dashboard/pengaturan/musik");
  return <><h1>Musik berlisensi</h1>
    <p className="mute">Agent Editor memilih lagu dari sini berdasarkan mood brand dan energi tempo. Simpan hanya musik yang boleh dipakai komersial (mis. YouTube Audio Library, lisensi Artlist/Epidemic milik agensi) dan tulis sumber lisensinya. Audio tren TikTok/IG ditambahkan langsung di aplikasi saat posting, bukan di sini.</p>
    <MusicLibrary /></>;
}
