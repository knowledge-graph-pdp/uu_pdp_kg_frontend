/** Plain-language starting points for people who do not know which article to look up. */
export interface ExploreTopic {
  id: string;
  title: string;
  description: string;
  icon: string;
}

export const EXPLORE_TOPICS: ExploreTopic[] = [
  {
    id: "Pasal_46_ayat_1",
    title: "Kalau data saya bocor",
    description: "Kewajiban memberi tahu dalam 3×24 jam dan apa yang terjadi setelahnya.",
    icon: "!",
  },
  {
    id: "Bab_IV",
    title: "Hak saya atas data pribadi",
    description: "Hak mengakses, memperbaiki, menghapus, dan menarik persetujuan.",
    icon: "✓",
  },
  {
    id: "Pasal_12_ayat_1",
    title: "Ganti rugi jika dirugikan",
    description: "Hak menggugat dan menerima ganti rugi atas pelanggaran.",
    icon: "⚖",
  },
  {
    id: "Pasal_57",
    title: "Sanksi dan denda",
    description: "Peringatan, penghentian kegiatan, hingga denda administratif.",
    icon: "§",
  },
  {
    id: "Pasal_56_ayat_2",
    title: "Kirim data ke luar negeri",
    description: "Syarat sebelum data dipindahkan ke negara lain.",
    icon: "↗",
  },
  {
    id: "Pasal_25_ayat_2",
    title: "Data anak",
    description: "Persetujuan orang tua atau wali untuk data anak.",
    icon: "☺",
  },
];
