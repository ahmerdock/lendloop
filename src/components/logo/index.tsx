import Link from "next/link";
import { ROUTES } from "@/constants";

const Logo = () => {
  return (
    <Link
      href={ROUTES.HOME}
      className="flex items-center gap-2 font-semibold tracking-tight"
    >
      <span
        aria-hidden
        className="grid h-8 w-8 place-items-center rounded-full border-2 border-brand text-sm text-brand"
      >
        LL
      </span>
      <span className="text-lg">LendLoop</span>
    </Link>
  );
};

export default Logo;
