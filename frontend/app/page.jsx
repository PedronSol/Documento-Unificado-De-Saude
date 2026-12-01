import LandingPage from "@/components/landing/landing-page";

export const metadata = {
  title: "DUS | Documento Unificado de Saúde",
  description:
    "Centralize seus exames, laudos, vacinas e histórico clínico em um único lugar. Compartilhe seu resumo com médicos em segundos via QR Code.",
  icons: {
    icon: "/landing/assets/icone.png",
  },
};

export default function HomePage() {
  return <LandingPage />;
}
