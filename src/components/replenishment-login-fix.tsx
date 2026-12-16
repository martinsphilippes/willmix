"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  PartnerLoginFix,
  type PartnerLoginFixTexts,
} from "./partner-login-fix";

/*
 * "Gerar o login aqui" no quadro Fornecedores da reposição (dono,
 * 11/12/2026): o mesmo formulário da Estratégia de compra. Criado o login,
 * a tela recarrega e o fornecedor ganha o botão de conversar; o formulário
 * fica aberto com o login e a senha para passar ao fornecedor.
 */
export function ReplenishmentLoginFix({
  partyId,
  partyName,
  hasLogin,
  minPassword,
  texts,
}: {
  partyId: string;
  partyName: string;
  hasLogin: boolean;
  minPassword: number;
  texts: PartnerLoginFixTexts;
}) {
  const router = useRouter();
  const [opened, setOpened] = useState(false);
  if (hasLogin && !opened) return null;
  return (
    <PartnerLoginFix
      partyId={partyId}
      partyName={partyName}
      minPassword={minPassword}
      texts={texts}
      onOpen={() => setOpened(true)}
      onCreated={() => router.refresh()}
    />
  );
}
