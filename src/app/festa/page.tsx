import type { Metadata } from "next";
import { FestaGame } from "./FestaGame";

export const metadata: Metadata = {
  title: "Festa ao vivo",
  description: "Um celular só, passando de mão em mão.",
};

export default function FestaPage() {
  return <FestaGame />;
}
