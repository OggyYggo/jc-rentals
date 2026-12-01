import { renderOwnerShareImage } from "@/lib/site/owner-share-image";

export function GET() {
  return renderOwnerShareImage("/for-owners");
}
