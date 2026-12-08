interface EntityRef {
  label: string;
  type: string;
}

const PROVISION = /Pasal\s+\d+(?:\s+ayat\s*\(\d+\))?(?:\s+huruf\s+[a-z])?/i;
const DEFINABLE = new Set(["Actor", "Concept", "DataCategory"]);

/** Keyword for the Search tab: the exact provision reference when there is one. */
export function searchQueryFor(entity: EntityRef): string {
  return PROVISION.exec(entity.label)?.[0] ?? entity.label;
}

/** A question the Ask engine can answer about this entity, or null when there is none. */
export function askQuestionFor(entity: EntityRef): string | null {
  const provision = PROVISION.exec(entity.label)?.[0];
  if (provision !== undefined) {
    return `Apa isi ${provision}?`;
  }
  if (DEFINABLE.has(entity.type)) {
    return `Apa itu ${entity.label}?`;
  }
  if (entity.type === "Bab") {
    const title = entity.label.replace(/^Bab\s+[IVXLC]+\s*/i, "").trim();
    return title ? `Apa saja ketentuan tentang ${title.toLocaleLowerCase("id-ID")}?` : null;
  }
  return null;
}
