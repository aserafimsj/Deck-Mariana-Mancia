import { Logo } from "@/components/brand/Logo";
import { ButtonLink } from "@/components/ui/Button";
import { Screen } from "@/components/ui/ScreenHeader";
import { HomeMenu } from "./HomeMenu";

export default function HomePage() {
  return (
    <Screen className="gap-6">
      <div className="mt-4 grid gap-2 text-center">
        <Logo as="h1" />
        <p className="font-bold text-texto-2">O jogo das respostas que você não devia dar.</p>
      </div>

      <HomeMenu />

      <nav className="mt-auto grid grid-cols-2 gap-2.5" aria-label="Mais opções">
        <ButtonLink href="/como-jogar" variant="ghost">
          Como jogar
        </ButtonLink>
        <ButtonLink href="/configuracoes" variant="ghost">
          Configurações
        </ButtonLink>
      </nav>
    </Screen>
  );
}
