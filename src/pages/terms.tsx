// ** Custom Components, Hooks, Utils, etc.
import { LegalPage } from "@/components/LegalPage";
import terms from "@/content/legal/terms";

const Terms = () => <LegalPage doc={terms} path='/terms' />;
export default Terms;
