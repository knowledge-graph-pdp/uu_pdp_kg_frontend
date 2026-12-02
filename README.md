# UU PDP KG Frontend

Frontend React + Vite untuk PDP-Graph. Empat halaman, dengan routing berbasis hash:

| Halaman | URL | Isi |
| :- | :- | :- |
| Ask | `#/ask` | Tanya jawab kepatuhan dengan sitasi pasal (GraphRAG). Chip dasar hukum membuka Explore. |
| Search | `#/search` | Pencarian pasal dengan filter jenis norma, aktor, dan bab; SPARQL filter bisa dilihat dan dibuka di Query. |
| Explore | `#/explore`, `#/explore/Pasal_46` | Indeks bab dan entity view satu pasal/ayat: hierarki, ayat, rujukan masuk/keluar, norma, sanksi, pengecualian, konsep, dan graf interaktif. |
| Query | `#/query` | Editor SPARQL (Ctrl/⌘ + Enter), contoh competency question, tabel hasil, unduh CSV. |

## Pengembangan

```bash
npm ci
npm run dev        # http://localhost:5173, /api diproksikan ke http://localhost:8000
npm run build      # typecheck + build produksi ke dist/
```

Jalankan backend (`uu_pdp_kg_backend`) di port 8000 terlebih dahulu.

## Deploy satu URL

Frontend disajikan nginx dan meneruskan `/api/` ke backend. Alamat backend diatur lewat
variabel `BACKEND_URL` (default `http://host.docker.internal:8000`).

Untuk menjalankan frontend dan backend sekaligus (repo backend harus ada di `../uu_pdp_kg_backend`):

```bash
docker compose -f docker-compose.full.yml up --build -d
# buka http://<host>:3000  (ubah dengan PORT=80 docker compose ...)
```

Kunci LLM opsional dibaca dari `../uu_pdp_kg_backend/.env` (`LLM_API_KEY`). Tanpa kunci, Ask
tetap berjalan dengan mesin ekstraktif.

Hanya frontend (backend sudah berjalan di host): `docker compose up --build -d`.
