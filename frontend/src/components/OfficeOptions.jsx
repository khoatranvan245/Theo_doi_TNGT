import { OFFICES } from "../runtime/core/constants.js";
export default function OfficeOptions() {
  return OFFICES.map((office) => <option key={office}>{office}</option>);
}
