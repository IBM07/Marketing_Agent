import { ButtonLink } from "@/components/ui/Button";
import { StateScreen } from "@/components/ui/StateScreen";

export default function NotFound() {
  return (
    <StateScreen code="404" title="Nothing at this address." actions={<ButtonLink href="/">Return Home</ButtonLink>}>
      The page you are looking for doesn&apos;t exist or has been moved.
    </StateScreen>
  );
}
