export const ownerDocumentLabels = {
  license: "Driver’s license",
  id: "Valid ID",
  registration: "Vehicle registration (OR/CR)",
};

export type OwnerDocument = keyof typeof ownerDocumentLabels;
export const ownerDocumentKinds = Object.keys(ownerDocumentLabels) as OwnerDocument[];
export const missingOwnerDocumentsMessage = "Documents are missing. Confirm that you checked this owner another way.";

export function ownerDocumentFlags(row: { license_path?: string | null; id_path?: string | null; orcr_path?: string | null }) {
  return {
    license: Boolean(row.license_path?.trim()),
    id: Boolean(row.id_path?.trim()),
    registration: Boolean(row.orcr_path?.trim()),
  };
}

export function missingOwnerDocuments(flags: Record<OwnerDocument, boolean>) {
  return ownerDocumentKinds.filter(kind => !flags[kind]);
}
