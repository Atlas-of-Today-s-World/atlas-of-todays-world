import { PRE_PAINT_CODE } from "@/lib/pre-paint";

/** Hide the server-rendered consent banner before first paint when a stored choice exists. */
export function PrePaintScript() {
  return <script dangerouslySetInnerHTML={{ __html: PRE_PAINT_CODE }} />;
}
