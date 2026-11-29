import { Logo } from "@/components/brand/Logo";
import { Screen } from "@/components/ui/ScreenHeader";
import { HomeMenu } from "./HomeMenu";

export default function HomePage() {
  return (
    <Screen className="gap-6 lg:justify-center lg:gap-10" wide="home">
      <div className="mt-4 grid gap-2 text-center lg:mt-0">
        <Logo as="h1" className="text-[clamp(2rem,10vw,3.25rem)] lg:text-7xl" />
        <p className="font-bold text-texto-2 lg:text-lg">O jogo das respostas que você não devia dar.</p>
      </div>
      <HomeMenu />
    </Screen>
  );
}
